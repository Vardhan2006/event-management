# Chapter 2: Backend Implementation

## 2.1 Authentication and Authorization

The authentication and authorization module manages secure user registration, credential verification, JSON Web Token (JWT) issuance, and role-based route protection across the application. It ensures that user credentials are encrypted before persistence, client identity is validated statelessly on incoming requests, and privileged endpoints are restricted to specific roles (`user` or `owner`).

During registration, user passwords are encrypted using `bcryptjs` with a cost factor of 12. Upon successful authentication, the system signs a JWT containing the user's primary identifier and role (`{ id: user._id, role: user.role }`). The token lifespan is configured via the `JWT_EXPIRES_IN` environment variable, defaulting to seven days (`7d`). The identity token is transmitted in the standard `Authorization: Bearer <token>` HTTP header rather than an HTTP-only cookie. This header-based mechanism was selected to maintain a stateless REST architecture and avoid cross-origin cookie configuration complexities between separate deployment domains. Storing tokens in cookies was rejected due to cross-site cookie restrictions across decoupled frontend and backend hosting environments.

The `protect` middleware extracts the Bearer token, verifies its signature using `verifyToken`, and retrieves the user document from the database using `User.findById(decoded.id)`. The retrieved user object is attached to `req.user` for downstream handlers. The `authorize` higher-order middleware inspects `req.user.role` against allowed roles, passing execution forward if authorized or returning a `403 FORBIDDEN` error if unprivileged.

```javascript
const protect = asyncHandler(async (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    throw new ApiError(401, "UNAUTHORIZED", "Authentication required");
  }

  const token = authHeader.split(" ")[1];
  if (!token) {
    throw new ApiError(401, "UNAUTHORIZED", "Authentication required");
  }

  let decoded;
  try {
    decoded = verifyToken(token);
  } catch (err) {
    throw new ApiError(401, "UNAUTHORIZED", "Invalid or expired token");
  }

  const user = await User.findById(decoded.id);
  if (!user) {
    throw new ApiError(401, "UNAUTHORIZED", "User no longer exists");
  }

  req.user = user;
  next();
});

const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(
        new ApiError(
          403,
          "FORBIDDEN",
          "You do not have permission to perform this action"
        )
      );
    }
    next();
  };
};
```
*Listing 2.1: Authentication and authorization middleware (backend/middleware/auth.js)*

Listing 2.1 demonstrates the token verification and role checking logic. Lines 7–16 inspect the `Authorization` header and isolate the Bearer token string. Lines 18–23 verify the token against the application secret, while lines 25–31 query the database to ensure the associated user account remains active before setting `req.user`. Lines 34–47 define the role guard factory, which checks whether `req.user.role` matches the required permission set.

---

## 2.2 Ownership Enforcement

Ownership enforcement ensures that operations on specific resources—such as updating a venue listing, deleting a venue, or updating a booking status—are performed exclusively by the verified resource owner. The system guarantees resource isolation by verifying identity strictly from the authenticated user context rather than relying on payload parameters.

The design decision dictates that identity must always be derived from `req.user._id`, which is populated by the `protect` middleware after verifying the JWT. Client-supplied identifier fields such as `userId` or `ownerId` within request bodies or query parameters are ignored. Deriving identity from the verified JWT prevents horizontal privilege escalation where an attacker attempts to modify another user's resource by manipulating request payloads. Accepting client-supplied owner identifiers was rejected because request payload values can be easily forged by malicious clients.

When a venue update or deletion is requested, the controller fetches the target document from the database and compares `venue.ownerId` with `req.user._id`. If the identifiers do not match, execution halts immediately with a `403 FORBIDDEN` error. The identical ownership pattern is enforced when venue owners review booking status requests (`booking.ownerId === req.user._id`) and when customers cancel their booking requests (`booking.userId === req.user._id`).

```javascript
  // Ownership check
  if (String(venue.ownerId) !== String(req.user._id || req.user.id)) {
    throw new ApiError(
      403,
      "FORBIDDEN",
      "You do not have permission to modify this venue"
    );
  }
```
*Listing 2.2: Ownership verification on venue modification (backend/controllers/venueController.js)*

Listing 2.2 illustrates the strict equality check executed prior to modifying or deleting a venue document. Line 2 compares the string representation of the venue's `ownerId` against the authenticated caller's identifier from `req.user`. If the match fails, lines 3–7 raise an `ApiError` with HTTP status code 403 and error code `FORBIDDEN`.

| Action | Who May Perform It | Failure Response |
| :--- | :--- | :--- |
| Update or Delete Venue | Venue Owner (`venue.ownerId === req.user.id`) | `403 FORBIDDEN` |
| Review Booking Status | Venue Owner (`booking.ownerId === req.user.id`) | `403 FORBIDDEN` |
| Cancel Booking Request | Booking Customer (`booking.userId === req.user.id`) | `403 FORBIDDEN` |

---

## 2.3 Booking System

The booking module manages event space reservations, state transitions, and concurrency control. It processes reservation inquiries, normalizes event dates, tracks approval lifecycles, and guarantees that no venue can be double-booked for the same calendar date.

Event dates are normalized to UTC midnight (`YYYY-MM-DD` at `00:00:00.000Z`) upon input parsing. Normalization to UTC midnight eliminates timezone ambiguities across different geographic client locations. Bookings transition through four states: `pending`, `approved`, `rejected`, and `cancelled`. Only bookings in the `approved` state occupy a venue date and block availability. Pending requests represent unconfirmed inquiries, while rejected and cancelled requests represent non-occupying historical records.

```mermaid
stateDiagram-v2
    [*] --> pending : Customer creates request (POST /api/bookings)
    pending --> approved : Owner approves request (PATCH /api/bookings/:id/status)
    pending --> rejected : Owner rejects request
    pending --> rejected : System auto-rejects (Competing request approved)
    pending --> cancelled : Customer cancels request (PATCH /api/bookings/:id/cancel)
    pending --> cancelled : System auto-cancels (Venue deleted by owner)
    approved --> cancelled : Customer cancels request (Frees date)
    approved --> [*] : Terminal State
    rejected --> [*] : Terminal State
    cancelled --> [*] : Terminal State
```

To prevent race conditions where two venue owners or concurrent requests attempt to approve different requests for the same venue and date simultaneously, the system relies on a Mongoose partial unique index. The index is defined on `{ venueId: 1, eventDate: 1 }` with a partial filter expression `{ status: "approved" }`. If a race condition occurs, MongoDB enforces uniqueness at the database level and throws a duplicate key error (`E11000`). The approve controller catches error code `11000` and converts it into an HTTP `409 DATE_ALREADY_BOOKED` response. Upon successful approval, the system executes an automated `updateMany` query that transitions all remaining pending requests for that venue and date to `rejected`.

```javascript
// Partial unique index ensuring a venue can only have ONE approved booking per date
BookingSchema.index(
  { venueId: 1, eventDate: 1 },
  { unique: true, partialFilterExpression: { status: "approved" } }
);
```
*Listing 2.3a: Partial unique index for approved bookings (backend/models/Booking.js)*

```javascript
  if (newStatus === "approved") {
    booking.status = "approved";
    try {
      await booking.save();
    } catch (err) {
      if (err.code === 11000 || (err.message && err.message.includes("E11000"))) {
        throw new ApiError(
          409,
          "DATE_ALREADY_BOOKED",
          "This date has already been booked by another request"
        );
      }
      throw err;
    }

    // Auto-reject all other pending requests for the same venue + date
    await Booking.updateMany(
      {
        venueId: booking.venueId,
        eventDate: booking.eventDate,
        status: "pending",
        _id: { $ne: booking._id },
      },
      { status: "rejected" }
    );
  }
```
*Listing 2.3b: Concurrency protection and duplicate-key handling during approval (backend/controllers/bookingController.js)*

Listing 2.3a shows the partial index declaration in the Mongoose schema. Listing 2.3b demonstrates the approval flow: line 2 sets the status to `approved`, lines 4–14 attempt persistence while translating database constraint violations (`11000`) into a 409 status code, and lines 17–25 automatically reject competing pending requests for the same date. The automated test suite `tests/bookings.test.js` verifies this concurrency behavior, confirming that simultaneous approval attempts result in one success and one clean 409 conflict error.

---

## 2.4 Search, Filter and Pagination

The search, filter, and pagination module provides a flexible query interface for the public venue catalog. It enables clients to discover venues using text keyword matching, location filtering, minimum capacity thresholds, price ranges, custom sorting, and page-based pagination.

The controller accepts query parameters (`q`, `location`, `minCapacity`, `minPrice`, `maxPrice`, `sort`, `page`, `limit`). Input values are parsed and validated using Zod, which coerces numeric strings to numbers. To prevent regular expression injection attacks, user-supplied search strings (`q` and `location`) are processed through the `escapeRegex` utility function before being passed to MongoDB `$regex` queries. Operator injection inputs, such as `location[$ne]`, are rejected by Zod schema validation.

The design decision mandates returning a bare JSON array of venue documents in the response body while transmitting pagination metadata via custom HTTP response headers (`X-Total-Count`, `X-Page`, `X-Limit`, `X-Total-Pages`). Returning a bare array maintains compatibility with front-end array mapping methods. Wrapping the array inside a metadata envelope object was rejected to separate pagination headers cleanly from data payloads. The headers are exposed to browser clients using the `Access-Control-Expose-Headers` CORS header.

```javascript
  if (q) {
    const escapedQ = escapeRegex(q);
    filter.$or = [
      { name: new RegExp(escapedQ, "i") },
      { location: new RegExp(escapedQ, "i") },
    ];
  }

  if (location) {
    const escapedLoc = escapeRegex(location);
    filter.location = new RegExp(escapedLoc, "i");
  }

  if (minCapacity !== undefined) {
    filter.capacity = { $gte: minCapacity };
  }

  if (minPrice !== undefined || maxPrice !== undefined) {
    filter.pricePerDay = {};
    if (minPrice !== undefined) filter.pricePerDay.$gte = minPrice;
    if (maxPrice !== undefined) filter.pricePerDay.$lte = maxPrice;
  }
```
*Listing 2.4: Query filter construction (backend/controllers/venueController.js)*

Listing 2.4 illustrates the query construction logic. Lines 1–7 apply sanitized case-insensitive regex matching across venue names and locations when a search query `q` is provided. Lines 9–12 build location filters, while lines 14–22 construct numeric comparison objects (`$gte` and `$lte`) for capacity and price constraints.

---

## 2.5 Validation and Error Handling

The validation and error handling architecture enforces strict data integrity constraints across incoming HTTP requests and standardizes application exception responses. It prevents invalid or malformed data from reaching core database operations.

Request validation is implemented via a reusable middleware factory function (`validate.js`). The middleware accepts Zod schemas for `body`, `query`, and `params`. It executes validation asynchronously using `safeParseAsync` and attaches sanitized parsed output to `req.validated`. If validation fails, execution terminates immediately, returning an HTTP `400 Bad Request` status containing an array of field-level error messages. Validating requests via middleware before controller invocation was chosen to keep controller code focused on business logic. Performing validation imperatively inside individual controller bodies was rejected due to code duplication.

Unhandled errors and thrown `ApiError` instances propagate to the central error handling middleware (`errorHandler.js`). The error handler categorizes exceptions into specific error responses. For unexpected `500 Internal Server Error` exceptions, the system logs the detailed stack trace to server logs using `console.error(err)`, but returns a sanitised response payload with HTTP status 500, error code `INTERNAL_ERROR`, and message `"Something went wrong"`. This guarantees that internal implementation details, database connection strings, and stack traces are never leaked to clients.

```javascript
const validate = (schemas) => async (req, res, next) => {
  try {
    const validated = {};

    if (schemas.body) {
      const result = await schemas.body.safeParseAsync(req.body);
      if (!result.success) {
        const fieldErrors = result.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        }));
        return res.status(400).json({
          error: {
            code: "VALIDATION_ERROR",
            message: "Validation failed",
            details: fieldErrors,
          },
        });
      }
      validated.body = result.data;
    }
```
*Listing 2.5a: Request validation middleware factory (backend/middleware/validate.js)*

```javascript
  // 9. Generic Internal Server Error (never leak stack trace or internal message)
  console.error(err);
  return res.status(500).json({
    error: {
      code: "INTERNAL_ERROR",
      message: "Something went wrong",
    },
  });
```
*Listing 2.5b: Centralized internal error handling (backend/middleware/errorHandler.js)*

Listing 2.5a demonstrates Zod payload validation in `validate.js`. Lines 8–20 execute schema parsing, format field-level validation errors, and return a 400 status code upon failure. Listing 2.5b shows internal error handling in `errorHandler.js`. Line 2 logs the error server-side, while lines 3–8 return a safe, generic 500 payload containing no internal details.

| Error Type | HTTP Status | Error Code |
| :--- | :--- | :--- |
| `ApiError` Instance | Custom (401, 403, 404, 409) | Custom (`UNAUTHORIZED`, `FORBIDDEN`, `NOT_FOUND`, `DATE_ALREADY_BOOKED`) |
| Zod / Mongoose Validation Error | `400 Bad Request` | `VALIDATION_ERROR` |
| Mongoose CastError (Invalid ID) | `400 Bad Request` | `INVALID_ID` |
| MongoDB Duplicate Key (`11000`) | `409 Conflict` | `EMAIL_TAKEN` / `DATE_ALREADY_BOOKED` / `DUPLICATE_KEY` |
| JWT Expiry / Invalid Error | `401 Unauthorized` | `UNAUTHORIZED` |
| Multer Limit / File Error | `400 Bad Request` | `LIMIT_FILE_SIZE` / `LIMIT_FILE_COUNT` / `FILE_UPLOAD_ERROR` |
| Malformed JSON Body Parsing | `400 Bad Request` | `MALFORMED_JSON` |
| Unhandled Server Exception | `500 Internal Server Error` | `INTERNAL_ERROR` |

---

## 2.6 Image Upload

The image upload module manages media file processing and integration with Cloudinary CDN storage for venue creation and editing. It enforces strict MIME type filtering, file size constraints, and file count limits before streaming files to cloud storage.

The upload middleware (`upload.js`) configures `multer` with `multer-storage-cloudinary`, targeting the `"venues"` folder. Allowed image formats are restricted to `image/jpeg`, `image/png`, `image/webp`, and `image/jpg`. The middleware sets a maximum file size limit of 5MB (`5 * 1024 * 1024` bytes) and limits uploads to 5 files per request (`upload.array("images", 5)`).

On routes handling multipart form-data (`POST /api/venues` and `PATCH /api/venues/:id`), the `upload` middleware is intentionally positioned before the `validate` middleware. Placing Multer first is a design decision required because standard Express body parsers cannot process `multipart/form-data` streams; Multer must parse the incoming stream first to populate text fields on `req.body` before Zod schema validation can execute. Uploaded file URLs are extracted via `getImageUrlsFromFiles` and persisted as string arrays within the venue's `images` field.

```javascript
const storage = new CloudinaryStorage({
  cloudinary,
  params: {
    folder: "venues",
    allowed_formats: ["jpg", "png", "jpeg", "webp"],
  },
});

const fileFilter = (req, file, cb) => {
  const allowedMimeTypes = ["image/jpeg", "image/png", "image/webp", "image/jpg"];
  if (allowedMimeTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(
      new ApiError(
        400,
        "INVALID_FILE_TYPE",
        "Only image files (jpeg, png, webp) are allowed"
      ),
      false
    );
  }
};
```
*Listing 2.6: Multer and Cloudinary storage configuration (backend/middleware/upload.js)*

Listing 2.6 shows the upload configuration. Lines 1–6 configure Cloudinary storage parameters, while lines 8–24 implement MIME type verification, rejecting unsupported file formats with an HTTP 400 `INVALID_FILE_TYPE` error.

---

## Summary

| Feature | Key Files | Technique | Test File Proving It |
| :--- | :--- | :--- | :--- |
| Authentication & Token Issuance | `backend/controllers/authController.js`, `backend/utils/token.js` | Password hashing with bcrypt (cost 12), JWT Bearer token generation | `tests/auth.test.js` |
| Access Control & Authorization | `backend/middleware/auth.js` | Header token extraction, `protect` user loading, `authorize` role verification | `tests/auth.test.js`, `tests/hardening.test.js` |
| Ownership Enforcement | `backend/controllers/venueController.js`, `backend/controllers/bookingController.js` | JWT-derived `req.user.id` validation against resource `ownerId` / `userId` | `tests/venues.test.js`, `tests/bookings.test.js` |
| Booking Concurrency & UTC Normalization | `backend/models/Booking.js`, `backend/controllers/bookingController.js` | Partial unique Mongoose index on `{ venueId, eventDate }` for approved status, UTC midnight parsing | `tests/bookings.test.js`, `tests/availability.test.js` |
| Catalog Search & Pagination | `backend/controllers/venueController.js`, `backend/utils/escapeRegex.js` | Regex sanitization, price/capacity filter queries, pagination metadata response headers | `tests/search.test.js`, `tests/contractAdditions.test.js` |
| Request Validation & Error Handling | `backend/middleware/validate.js`, `backend/middleware/errorHandler.js` | Zod schema validation middleware, central error handling mapping with zero 500 leaks | `tests/hardening.test.js` |
| Media Upload Processing | `backend/middleware/upload.js` | Multer multipart parsing, Cloudinary CDN storage streaming, 5MB/5-file limit filter | `tests/hardening.test.js` |

*Real backend test execution count: 11 test suites total, 77 total tests.*
