# EventFlow Architecture Documentation & Technical Blueprint

> **Verified Against**: `b80f381`  
> **Date**: October 1, 2026  
> **Environment**: MERN (MongoDB Atlas, Express 5, React 19, Node.js 20)

---

## 1. Executive Overview & Tech Stack

EventFlow is a full-stack MERN venue discovery and date-reservation platform built with Express 5, MongoDB Atlas, Mongoose 9, Cloudinary, and a React 19 single-page application (SPA). It provides dual-role access control for **Event Customers** (searching, checking date availability, requesting bookings) and **Venue Owners** (listing spaces, uploading photos, reviewing booking requests, and inspecting dashboard statistics).

### Core Technology Stack Table

| Component | Framework / Library | Version | Role / Purpose |
| :--- | :--- | :--- | :--- |
| **Frontend Core** | React | `^19.2.4` | UI component tree, state management, and DOM rendering |
| **Frontend DOM** | React DOM | `^19.2.4` | Virtual DOM rendering for browser target |
| **Routing** | React Router DOM | `^7.13.1` | Client-side routing, protected route guards, navigation |
| **HTTP Client** | Axios | `^1.13.6` | HTTP requests, Bearer token interceptor, 401 response handling |
| **Build Tooling** | React Scripts (CRA) | `5.0.1` | Webpack bundler, development server, production build scripts |
| **Backend Core** | Express | `^5.2.1` | REST API routing, async error propagation, request handling |
| **Runtime** | Node.js | `>=20.0.0` | Server-side JavaScript runtime engine |
| **Database ODM** | Mongoose | `^9.3.0` | Schema definitions, validation, partial unique indexing, population |
| **Database Driver**| MongoDB Native Driver | `^7.1.0` | Low-level MongoDB Atlas connection management |
| **Authentication** | JSON Web Tokens (`jsonwebtoken`) | `^9.0.3` | Signed JWT authorization token creation and verification |
| **Password Hashing**| `bcryptjs` | `^3.0.3` | Cost-factor 12 salted password hashing |
| **Schema Validation**| Zod | `^4.6.5` | Strict schema validation for request bodies, queries, and params |
| **Security Headers**| Helmet | `^8.3.0` | HTTP response header hardening (CSP, HSTS, X-Frame-Options) |
| **CORS** | CORS | `^2.8.6` | Domain origin restriction & exposed header configuration |
| **Rate Limiting** | `express-rate-limit` | `^8.7.0` | IP-based request throttling on authentication endpoints |
| **File Uploads** | Multer | `^2.1.1` | Multipart form-data processing and file size/type limits |
| **Cloud Storage** | `multer-storage-cloudinary` / `cloudinary` | `^4.0.0` / `^1.41.3` | Direct streaming of uploaded venue photos to Cloudinary CDN |
| **Testing Setup** | Jest / Supertest / MongoDB Memory Server | `^30.5.2` / `^7.3.0` / `^11.3.0` | Isolated in-memory integration testing (77/77 tests passing) |

---

## 2. Repository Directory Tree

```
event-management/
├── .github/
│   └── workflows/
│       └── ci.yml                 # Full-Stack GitHub Actions CI workflow
├── backend/
│   ├── config/
│   │   ├── cloudinary.js          # Cloudinary CDN SDK configuration
│   │   └── db.js                  # Mongoose MongoDB Atlas connection setup
│   ├── controllers/
│   │   ├── authController.js      # User registration, login, and token validation (/api/auth)
│   │   ├── bookingController.js   # Booking lifecycle, status review, and cancellation logic
│   │   ├── ownerController.js     # Owner dashboard aggregation metrics (/api/owner/stats)
│   │   └── venueController.js     # Venue CRUD, search filters, and date availability queries
│   ├── middleware/
│   │   ├── auth.js                # JWT protect middleware and role-based authorize guard
│   │   ├── errorHandler.js        # Centralized Express error handler (ApiError, Zod, E11000)
│   │   ├── upload.js              # Multer file filter (JPEG/PNG/WEBP) & Cloudinary storage
│   │   └── validate.js            # Generic Zod validation factory for body/query/params
│   ├── models/
│   │   ├── Booking.js             # Booking schema with partial unique index on approved dates
│   │   ├── User.js                # User schema (email unique, passwordHash select: false)
│   │   └── Venue.js               # Venue schema (location, pricePerDay, capacity, ownerId)
│   ├── routes/
│   │   ├── authRoutes.js          # Authentication endpoint routes & rate-limiting middleware
│   │   ├── bookingRoutes.js       # Customer and owner booking operation routes
│   │   ├── ownerRoutes.js         # Owner statistics aggregation routes
│   │   └── venueRoutes.js         # Public venue search & owner property management routes
│   ├── scripts/
│   │   └── seed.js                # Database seed script for test/demo environments
│   ├── services/
│   │   └── availability.js        # Date availability service helper & month booked dates aggregator
│   ├── utils/
│   │   ├── ApiError.js            # Custom error class holding HTTP status & application code
│   │   ├── asyncHandler.js        # Higher-order wrapper passing async errors to next()
│   │   ├── dates.js               # UTC midnight parsing and past date verification helpers
│   │   ├── escapeRegex.js         # Regular expression sanitization for substring searches
│   │   └── token.js               # JWT sign and verify wrapper functions
│   └── validators/
│       ├── authValidators.js      # Zod validation schemas for login and registration
│       ├── bookingValidators.js   # Zod validation schemas for booking creation & status updates
│       ├── commonValidators.js    # Zod schema for MongoDB ObjectId parameters
│       └── venueValidators.js    # Zod schemas for venue search, create, update & availability
├── docs/
│   ├── ARCHITECTURE.md            # Comprehensive architecture documentation (this document)
│   └── architecture/              # Source Mermaid diagram files (.mmd) and validation scripts
│       ├── 01-system-context.mmd
│       ├── 02-frontend-architecture.mmd
│       ├── 03-backend-architecture.mmd
│       ├── 04-data-model-erd.mmd
│       ├── 05-auth-sequence.mmd
│       ├── 06-booking-sequence.mmd
│       ├── 07-booking-state.mmd
│       ├── 08-api-map.mmd
│       ├── 09-deployment.mmd
│       └── validate-mmd.js
├── public/
│   ├── index.html                 # HTML template loading Google Fonts Archivo & Inter
│   └── manifest.json
├── src/
│   ├── assets/                    # Static brand logos and SVGs
│   ├── components/
│   │   ├── bookings/
│   │   │   └── BookingCard.jsx    # Status badge & booking card component
│   │   ├── common/
│   │   │   ├── Footer.jsx         # Global footer shell component
│   │   │   ├── Loader.jsx         # Spinner loader component
│   │   │   └── Navbar.jsx         # Navigation header & mobile menu drawer
│   │   └── venues/
│   │       ├── VenueCard.jsx      # Fixed 4/3 image ratio venue card component
│   │       └── VenueForm.jsx      # Modal overlay venue creation and editing form
│   ├── context/
│   │   └── AuthContext.jsx        # Authentication state context provider & token storage
│   ├── pages/
│   │   ├── Home.jsx               # Hero frame, pastel feature cards, & CTA section
│   │   ├── Login.jsx              # Centered split-layout authentication page
│   │   ├── MyBookings.jsx         # Customer booking list & status filter tabs page
│   │   ├── OwnerDashboard.jsx     # Owner stats cards, venue list, & booking request approval page
│   │   ├── Register.jsx           # Split-layout signup page with segmented role selector
│   │   ├── VenueDetails.jsx       # 2-column details, image gallery, & sticky reservation card
│   │   └── Venues.jsx             # Public catalog, filter bar card, & pagination
│   ├── routes/
│   │   └── AppRoutes.jsx          # Router configuration and ProtectedRoute guards
│   ├── services/
│   │   ├── api.js                 # Axios instance with request/response authorization interceptors
│   │   ├── authService.js         # Frontend service for authentication API endpoints
│   │   ├── bookingService.js      # Frontend service for booking operations & owner stats
│   │   └── venueService.js        # Frontend service for venue catalog, search, & availability
│   └── styles/
│       ├── base.css               # Modern CSS reset, typography, & focus rings
│       ├── components.css         # Buttons, inputs, badges, modals, & card tokens
│       ├── index.css              # Style bundle entry point
│       ├── layout.css             # Container bounds, grid utilities, & responsive shell
│       ├── pages.css              # Page layout rules, split grids, & navbar/footer styles
│       └── tokens.css             # CSS custom properties (colors, gradients, radii)
├── package.json                   # React app dependencies and build scripts
└── README.md                      # Repository README
```

---

## 3. Architecture Diagrams

### 3.1 System Context Diagram
The System Context diagram outlines the external interactions between actors (Visitors, Customers, Venue Owners), the single-page React frontend hosted on Vercel, the Express REST API hosted on Render, and external managed services (MongoDB Atlas and Cloudinary).

```mermaid
---
title: System Context Diagram - EventFlow Platform
---
flowchart TB
    subgraph Users [" Users & Actors "]
        visitor["Unauthenticated Visitor\n(Browse venues & availability)"]
        customer["Event Customer\n(Role: user - Book venues)"]
        owner["Venue Owner\n(Role: owner - Manage venues)"]
    end

    subgraph FrontendApp [" Frontend Layer "]
        spa["React SPA\n(React 19, React Router v7)\n[Hosted on Vercel]"]
    end

    subgraph BackendApp [" Backend Layer "]
        api["Node.js / Express 5 API\n(REST API, JWT Auth, Zod Validation)\n[Hosted on Render]"]
    end

    subgraph ExternalServices [" Storage & External Services "]
        db[("MongoDB Atlas\n(Users, Venues, Bookings)")]
        cloud["Cloudinary\n(Image Asset Storage)"]
    end

    visitor -->|"HTTP GET /venues"| spa
    customer -->|"Auth & Booking Requests"| spa
    owner -->|"Venue Management & Reviews"| spa

    spa -->|"HTTPS REST API /api/*\n(Bearer JWT Header)"| api

    api -->|"Mongoose ODM\n(Queries & Transactions)"| db
    api -->|"Multer Cloudinary Storage\n(Multipart Image Uploads)"| cloud

    classDef user fill:#F9DCE8,stroke:#0A0A0B,stroke-width:2px,color:#0A0A0B
    classDef frontend fill:#D6ECFB,stroke:#0A0A0B,stroke-width:2px,color:#0A0A0B
    classDef backend fill:#EBDCF7,stroke:#0A0A0B,stroke-width:2px,color:#0A0A0B
    classDef external fill:#CDF2BE,stroke:#0A0A0B,stroke-width:2px,color:#0A0A0B

    class visitor,customer,owner user
    class spa frontend
    class api backend
    class db,cloud external
```

---

### 3.2 Frontend Architecture
This diagram illustrates the internal component layout of the React SPA. It highlights page components, route definitions, the `ProtectedRoute` role guard, global state management via `AuthContext`, and the central Axios client (`api.js`) featuring automatic Bearer header attachment and 401 unauthorized token cleanup.

```mermaid
---
title: Frontend Architecture - React SPA
---
flowchart TB
    subgraph UI_Layer [" Pages & Routes (React Router v7) "]
        app["App.jsx (Root Shell Layout)"]
        nav["Navbar & Footer Shell"]
        routes["AppRoutes.jsx"]
        
        subgraph ProtectedRoutes [" Guarded Routes (ProtectedRoute) "]
            ownerDash["OwnerDashboard.jsx\n(/owner-dashboard)"]
            userBookings["MyBookings.jsx\n(/my-bookings)"]
        end

        subgraph PublicPages [" Public Pages "]
            home["Home.jsx (/)"]
            venuesPage["Venues.jsx (/venues)"]
            detailsPage["VenueDetails.jsx (/venues/:id)"]
            loginPage["Login.jsx (/login)"]
            regPage["Register.jsx (/register)"]
        end
    end

    subgraph Components [" Shared UI Components "]
        venueCard["VenueCard.jsx"]
        venueFormModal["VenueForm.jsx (Modal Overlay)"]
        bookingCard["BookingCard.jsx"]
        loader["Loader.jsx"]
    end

    subgraph State_Layer [" Global State & Context "]
        authCtx["AuthContext.jsx\n(user, token, loading, login, register, logout)"]
        localStorage[("Browser localStorage\n('token')")]
    end

    subgraph Service_Layer [" API Service Layer "]
        apiClient["api.js (Axios Instance)\n- Request Interceptor: Attach Bearer Token\n- Response Interceptor: Auto-remove token on 401"]
        authSvc["authService.js\n(/auth/login, /auth/register, /auth/me)"]
        venueSvc["venueService.js\n(/venues, /venues/meta, /venues/mine, /venues/:id, /venues/:id/availability)"]
        bookingSvc["bookingService.js\n(/bookings, /bookings/mine, /bookings/owner, /bookings/:id/status, /owner/stats)"]
    end

    app --> nav
    app --> routes
    routes --> PublicPages
    routes --> ProtectedRoutes

    loginPage & regPage & ownerDash & userBookings & detailsPage --> authCtx
    authCtx <--> localStorage

    venuesPage & home --> venueCard
    ownerDash --> venueCard & venueFormModal & bookingCard
    userBookings --> bookingCard

    PublicPages & ProtectedRoutes --> venueSvc & bookingSvc & authSvc
    authSvc & venueSvc & bookingSvc --> apiClient

    classDef page fill:#D6ECFB,stroke:#0A0A0B,stroke-width:2px,color:#0A0A0B
    classDef component fill:#EBDCF7,stroke:#0A0A0B,stroke-width:2px,color:#0A0A0B
    classDef state fill:#CDF2BE,stroke:#0A0A0B,stroke-width:2px,color:#0A0A0B
    classDef service fill:#FCE6CE,stroke:#0A0A0B,stroke-width:2px,color:#0A0A0B

    class home,venuesPage,detailsPage,loginPage,regPage,ownerDash,userBookings page
    class venueCard,venueFormModal,bookingCard,loader component
    class authCtx,localStorage state
    class apiClient,authSvc,venueSvc,bookingSvc service
```

---

### 3.3 Backend Architecture & Request Pipeline
The backend pipeline diagram maps the strict execution flow of an incoming HTTP request through Express middleware (Helmet, CORS, body-parser, rate limiters, authentication, Zod validators, controllers) to Mongoose models, terminating in the central error handling middleware (`errorHandler.js`).

```mermaid
---
title: Backend Architecture & Request Pipeline
---
flowchart TB
    entry["server.js (HTTP Server & DB Connect)"] --> app["app.js (Express 5 App)"]

    subgraph Pipeline [" Express Middleware Pipeline (Strict Order) "]
        m1["1. helmet() Security Headers"]
        m2["2. cors() Origin Filter & Exposed Headers"]
        m3["3. express.json() Body Parser"]
        m4["4. Express Routers (/api/auth, /api/venues, /api/bookings, /api/owner)"]
        m5["5. Catch-all 404 Handler (ApiError 404)"]
        m6["6. Central Error Handler (errorHandler.js)"]
    end

    app --> m1 --> m2 --> m3 --> m4 --> m5 --> m6

    subgraph Routers [" Router Middleware Chains "]
        authR["authRoutes.js\n- rateLimit (10 req / 15m)\n- validate({ body })"]
        venueR["venueRoutes.js\n- protect & authorize('owner')\n- upload.array('images', 5)\n- validate({ query/body })"]
        bookingR["bookingRoutes.js\n- protect & authorize('user'|'owner')\n- validate({ query/body })"]
        ownerR["ownerRoutes.js\n- protect & authorize('owner')"]
    end

    m4 --> authR & venueR & bookingR & ownerR

    subgraph Controllers [" Controllers "]
        authC["authController.js\n(register, login, me)"]
        venueC["venueController.js\n(getVenues, getVenueById, createVenue, updateVenue, deleteVenue)"]
        bookingC["bookingController.js\n(createBooking, getUserBookings, getOwnerBookings, reviewBookingStatus, cancelBooking)"]
        ownerC["ownerController.js\n(getOwnerStats)"]
    end

    authR --> authC
    venueR --> venueC
    bookingR --> bookingC
    ownerR --> ownerC

    subgraph Services_Utils [" Services & Helpers "]
        availSvc["availability.js\n(getBookedDates, isDateAvailable)"]
        datesUtil["dates.js\n(parseDateOnly, isPast)"]
        tokenUtil["token.js\n(signToken, verifyToken)"]
        escapeUtil["escapeRegex.js"]
    end

    venueC --> availSvc & escapeUtil
    bookingC --> availSvc & datesUtil
    authC & authR --> tokenUtil

    subgraph Models [" Mongoose Models & MongoDB Atlas "]
        userM[("User Model\n(name, email, passwordHash, role)")]
        venueM[("Venue Model\n(name, location, pricePerDay, capacity, ownerId)")]
        bookingM[("Booking Model\n(userId, venueId, ownerId, status, eventDate)\n[Partial Unique Index]")]
    end

    authC --> userM
    venueC --> venueM & bookingM
    bookingC --> bookingM & venueM & userM
    ownerC --> venueM & bookingM

    classDef core fill:#EBDCF7,stroke:#0A0A0B,stroke-width:2px,color:#0A0A0B
    classDef router fill:#D6ECFB,stroke:#0A0A0B,stroke-width:2px,color:#0A0A0B
    classDef ctrl fill:#FCE6CE,stroke:#0A0A0B,stroke-width:2px,color:#0A0A0B
    classDef model fill:#CDF2BE,stroke:#0A0A0B,stroke-width:2px,color:#0A0A0B

    class entry,app,m1,m2,m3,m4,m5,m6 core
    class authR,venueR,bookingR,ownerR router
    class authC,venueC,bookingC,ownerC ctrl
    class userM,venueM,bookingM model
```

---

### 3.4 Data Model ERD
This entity-relationship diagram details the three Mongoose schemas (`User`, `Venue`, `Booking`), their field types, index definitions, and relational links (including denormalized venue snapshots and owner references).

```mermaid
---
title: Data Model ERD - Mongoose Schemas & Relationships
---
erDiagram
    User ||--o{ Venue : "owns (1:N ownerId)"
    User ||--o{ Booking : "books (1:N userId)"
    User ||--o{ Booking : "manages (1:N ownerId)"
    Venue ||--o{ Booking : "has (1:N venueId)"

    User {
        ObjectId _id PK
        String name "required, trim"
        String email "required, unique, lowercase, trim"
        String passwordHash "required, select: false"
        String role "enum: ['user', 'owner'], default: 'user'"
        Date createdAt "default: Date.now"
    }

    Venue {
        ObjectId _id PK
        String name "required, trim"
        String location "required, trim, indexed"
        Number capacity "required, min: 0"
        Number pricePerDay "required, min: 0, indexed"
        String description "required"
        StringArray services "default: []"
        ObjectId ownerId FK "ref: User, required, indexed"
        StringArray images "Cloudinary URLs"
        Date createdAt "default: Date.now"
    }

    Booking {
        ObjectId _id PK
        ObjectId userId FK "ref: User, required, indexed"
        ObjectId venueId FK "ref: Venue, required, indexed"
        ObjectId ownerId FK "ref: User, denormalized, indexed"
        String title "required, trim"
        String notes "optional, trim, default: ''"
        Date eventDate "required, UTC midnight"
        Number totalPrice "required, snapshot of pricePerDay"
        String status "enum: ['pending', 'approved', 'rejected', 'cancelled'], default: 'pending', indexed"
        Object venueSnapshot "embedded: { name, location }"
        Date createdAt "default: Date.now"
    }
```

---

### 3.5 Authentication Sequence
This sequence diagram details the registration, login, token storage, Bearer header authorization, 401 token expiration handling, and client-side logout workflows.

```mermaid
---
title: Authentication Sequence Diagram
---
sequenceDiagram
    autonumber
    actor Client as User / Browser
    participant Context as AuthContext / React SPA
    participant API as Express API (/api/auth)
    participant AuthMW as protect Middleware
    participant UserDB as MongoDB (Users Collection)

    %% 1. REGISTER
    rect rgb(246, 230, 252)
        note over Client, UserDB: Registration Flow
        Client->>Context: register({ name, email, password, role })
        Context->>API: POST /api/auth/register (JSON body)
        API->>UserDB: User.findOne({ email })
        alt Email already taken
            API-->>Client: 409 Conflict { error: { code: "EMAIL_TAKEN" } }
        else Email available
            API->>API: bcrypt.hash(password, 12)
            API->>UserDB: User.create({ name, email, passwordHash, role })
            API->>API: jwt.sign({ id, role }, JWT_SECRET, { expiresIn: '7d' })
            API-->>Context: 201 Created { token, user }
            Context->>Context: localStorage.setItem('token', token) & setUser(user)
            Context-->>Client: Navigate to role dashboard
        end
    end

    %% 2. LOGIN
    rect rgb(214, 236, 251)
        note over Client, UserDB: Login Flow
        Client->>Context: login(email, password)
        Context->>API: POST /api/auth/login
        API->>UserDB: User.findOne({ email }).select('+passwordHash')
        API->>API: bcrypt.compare(password, user.passwordHash)
        alt Invalid credentials
            API-->>Client: 401 Unauthorized { error: { code: "INVALID_CREDENTIALS" } }
        else Valid credentials
            API->>API: jwt.sign({ id, role }, JWT_SECRET)
            API-->>Context: 200 OK { token, user }
            Context->>Context: localStorage.setItem('token', token) & setUser(user)
            Context-->>Client: Navigate to dashboard
        end
    end

    %% 3. AUTHENTICATED REQUEST & 401 EXPIRY HANDLER
    rect rgb(205, 242, 190)
        note over Client, UserDB: Authenticated Request & 401 Expiry Flow
        Client->>API: GET /api/auth/me (Header: Authorization: Bearer <token>)
        API->>AuthMW: protect middleware validates header & token
        AuthMW->>API: jwt.verify(token, JWT_SECRET)
        alt Token invalid or expired
            API-->>Client: 401 Unauthorized { error: { code: "UNAUTHORIZED" } }
            Client->>Context: api.js interceptor removes token from localStorage
            Context-->>Client: Redirect to /login
        else Token valid & user exists
            AuthMW->>UserDB: User.findById(decoded.id)
            API-->>Client: 200 OK { user }
        end
    end

    %% 4. LOGOUT
    rect rgb(249, 220, 232)
        note over Client, Context: Client Logout Flow
        Client->>Context: logout()
        Context->>Context: localStorage.removeItem('token'), setUser(null), setToken(null)
        Context-->>Client: Redirect to Home / Login
    end
```

---

### 3.6 Booking Sequence
This diagram walks through checking venue date availability, submitting a reservation request, owner approval (highlighting race condition protection via MongoDB partial unique index E11000 and automatic rejection of competing requests), and user cancellation freeing up dates.

```mermaid
---
title: Booking Lifecycle & Concurrency Sequence Diagram
---
sequenceDiagram
    autonumber
    actor Customer as User (Customer)
    actor Owner as Venue Owner
    participant API as Express API
    participant Avail as Availability Service
    participant BookDB as MongoDB (Bookings Collection)

    %% 1. CHECK AVAILABILITY
    rect rgb(214, 236, 251)
        note over Customer, BookDB: 1. Check Availability
        Customer->>API: GET /api/venues/:id/availability?month=2026-10
        API->>Avail: getBookedDates(venueId, 2026, 10)
        Avail->>BookDB: Booking.find({ venueId, status: "approved", eventDate in month })
        BookDB-->>API: Array of approved dates
        API-->>Customer: 200 OK { venueId, month, bookedDates: ["2026-10-15"] }
    end

    %% 2. CREATE BOOKING REQUEST
    rect rgb(246, 230, 252)
        note over Customer, BookDB: 2. Request Booking
        Customer->>API: POST /api/bookings (title, eventDate, venueId, notes)
        API->>BookDB: Check if date is approved or user has pending request
        alt Date already approved or user has pending request
            API-->>Customer: 409 Conflict (DATE_UNAVAILABLE / DUPLICATE_REQUEST)
        else Date free
            API->>BookDB: Booking.create({ status: "pending", venueSnapshot... })
            BookDB-->>API: New Booking Document
            API-->>Customer: 201 Created (Booking JSON)
        end
    end

    %% 3. OWNER APPROVAL & CONCURRENCY / AUTO-REJECT
    rect rgb(205, 242, 190)
        note over Owner, BookDB: 3. Owner Review & Approval (Concurrency Safe)
        Owner->>API: PATCH /api/bookings/:id/status (body: { status: "approved" })
        API->>BookDB: Booking.findById(id) & verify ownerId
        API->>BookDB: booking.save() [Triggers Partial Unique Index check]
        alt Competing request was approved first (Mongo Index 11000)
            BookDB-->>API: Duplicate Key Error (E11000)
            API-->>Owner: 409 Conflict { error: { code: "DATE_ALREADY_BOOKED" } }
        else Approval Successful
            API->>BookDB: Booking.updateMany({ venueId, eventDate, status: "pending", _id != id }, { status: "rejected" })
            note over API, BookDB: Auto-rejects all competing pending requests for date
            API-->>Owner: 200 OK (Approved Booking)
        end
    end

    %% 4. USER CANCELLATION
    rect rgb(249, 220, 232)
        note over Customer, BookDB: 4. User Cancellation (Frees Date)
        Customer->>API: PATCH /api/bookings/:id/cancel
        API->>BookDB: Booking.findById(id) & verify userId
        API->>BookDB: booking.status = "cancelled" -> save()
        note over BookDB: Date is now free for new approvals
        API-->>Customer: 200 OK (Cancelled Booking)
    end
```

---

### 3.7 Booking State Machine
This state diagram models the allowed status transitions for a reservation (`pending`, `approved`, `rejected`, `cancelled`) and specifies which actor or system trigger initiates each transition.

```mermaid
---
title: Booking State Machine & Allowed Transitions
---
stateDiagram-v2
    [*] --> pending : User creates request\n(POST /api/bookings)

    pending --> approved : Owner approves\n(PATCH /api/bookings/:id/status)\n[Enforces partial unique index]
    pending --> rejected : Owner rejects\n(PATCH /api/bookings/:id/status)
    pending --> rejected : System auto-rejects\n(When competing request is approved)
    pending --> cancelled : User cancels\n(PATCH /api/bookings/:id/cancel)
    pending --> cancelled : System auto-cancels\n(When venue is deleted by owner)

    approved --> cancelled : User cancels\n(PATCH /api/bookings/:id/cancel)\n[Frees date for future requests]

    approved --> [*] : Terminal State\n(Active / Historical)
    rejected --> [*] : Terminal State
    cancelled --> [*] : Terminal State

    note right of pending
        Pending state allows:
        - Owner: approve or reject
        - User: cancel
    end note

    note right of approved
        Approved state allows:
        - User: cancel
        - Blocks date in availability service
    end note
```

---

### 3.8 API Endpoint Map
This flowchart maps all Express API endpoints categorized by resource type and explicit access control level (Public, Logged-in User, Customer Only, and Owner Only).

```mermaid
---
title: API Endpoint Map & Access Levels
---
flowchart LR
    subgraph Public_API [" Public Access (No Token) "]
        p1["GET /"]
        p2["POST /api/auth/register"]
        p3["POST /api/auth/login"]
        p4["GET /api/venues"]
        p5["GET /api/venues/meta"]
        p6["GET /api/venues/:id"]
        p7["GET /api/venues/:id/availability"]
    end

    subgraph Auth_User_API [" Authenticated Access (Any Logged-in User) "]
        u1["GET /api/auth/me"]
        u2["GET /api/bookings/mine"]
        u3["GET /api/bookings/:id"]
        u4["PATCH /api/bookings/:id/cancel"]
    end

    subgraph Customer_Only_API [" Customer Only (protect + authorize('user')) "]
        c1["POST /api/bookings"]
    end

    subgraph Owner_Only_API [" Owner Only (protect + authorize('owner')) "]
        o1["GET /api/venues/mine"]
        o2["POST /api/venues (Multipart Upload)"]
        o3["PATCH /api/venues/:id (Multipart Upload)"]
        o4["DELETE /api/venues/:id"]
        o5["GET /api/bookings/owner"]
        o6["PATCH /api/bookings/:id/status"]
        o7["GET /api/owner/stats"]
    end

    classDef public fill:#D6ECFB,stroke:#0A0A0B,stroke-width:2px,color:#0A0A0B
    classDef auth fill:#EBDCF7,stroke:#0A0A0B,stroke-width:2px,color:#0A0A0B
    classDef customer fill:#CDF2BE,stroke:#0A0A0B,stroke-width:2px,color:#0A0A0B
    classDef owner fill:#FCE6CE,stroke:#0A0A0B,stroke-width:2px,color:#0A0A0B

    class p1,p2,p3,p4,p5,p6,p7 public
    class u1,u2,u3,u4 auth
    class c1 customer
    class o1,o2,o3,o4,o5,o6,o7 owner
```

---

### 3.9 Deployment Infrastructure & Environment Variables
This diagram displays the target production topology spanning GitHub CI, Vercel frontend hosting, Render backend API hosting, MongoDB Atlas database cluster, and Cloudinary media CDN, explicitly listing all environment variable names attached to each component.

```mermaid
---
title: Deployment Infrastructure & Environment Variables
---
flowchart TB
    subgraph VCS [" Version Control & CI/CD "]
        github["GitHub Repository\n(Vardhan2006/event-management)\n[Branch: event-ui]"]
        ci["GitHub Actions CI Workflow\n(.github/workflows/ci.yml)\n- Frontend Build Test\n- Backend Start Test"]
    end

    subgraph FrontendHost [" Vercel Deployment "]
        vercel["Vercel Production Edge Platform\n(React SPA Static Build)\nhttps://event-management-chi-beige.vercel.app"]
        f_env["Frontend Environment Variables:\n- REACT_APP_API_URL"]
    end

    subgraph BackendHost [" Render Deployment "]
        render["Render Web Service\n(Node.js App Server / Express)\nCommand: npm start"]
        b_env["Backend Environment Variables:\n- PORT\n- NODE_ENV\n- CLIENT_ORIGIN\n- MONGO_URI\n- JWT_SECRET\n- JWT_EXPIRES_IN\n- CLOUD_NAME\n- CLOUD_API_KEY\n- CLOUD_API_SECRET"]
    end

    subgraph CloudServices [" Database & Storage Managed Services "]
        atlas[("MongoDB Atlas\nManaged Database Cluster\n(replica set / TLS encryption)")]
        cloudinary["Cloudinary Media Storage\nImage Optimization & CDN Delivery"]
    end

    github -->|"Push / PR Trigger"| ci
    github -->|"Auto-deploy Webhook"| vercel
    github -->|"Auto-deploy Webhook"| render

    vercel --- f_env
    render --- b_env

    vercel -->|"HTTPS Requests"| render
    render -->|"Mongoose TLS Connection\n(MONGO_URI)"| atlas
    render -->|"Cloudinary API Uploads\n(CLOUD_NAME, CLOUD_API_KEY, CLOUD_API_SECRET)"| cloudinary

    classDef githubStyle fill:#D6ECFB,stroke:#0A0A0B,stroke-width:2px,color:#0A0A0B
    classDef hostStyle fill:#EBDCF7,stroke:#0A0A0B,stroke-width:2px,color:#0A0A0B
    classDef cloudStyle fill:#CDF2BE,stroke:#0A0A0B,stroke-width:2px,color:#0A0A0B

    class github,ci githubStyle
    class vercel,render hostStyle
    class atlas,cloudinary cloudStyle
```

---

## 4. End-to-End Request Lifecycle & Security Architecture

### 4.1 Request Lifecycle Walkthrough
1. **Client Dispatch**: A user submits a form (e.g., creating a booking request on `VenueDetails.jsx`). The frontend service (`bookingService.js`) sends an HTTP request using Axios (`api.js`).
2. **Axios Interceptor**: If a token exists in `localStorage.getItem("token")`, `api.js` automatically injects the `Authorization: Bearer <token>` header.
3. **Network & CORS**: Express processes incoming headers through `helmet()` and `cors()`. If the request origin matches allowed domains specified in `process.env.CLIENT_ORIGIN`, CORS headers (`Access-Control-Expose-Headers: X-Total-Count, X-Page...`) are added to the response.
4. **Router & Protection**: `bookingRoutes.js` intercepts `POST /api/bookings`. It executes `protect` (verifying the JWT secret and verifying user existence in MongoDB) followed by `authorize("user")` (verifying `req.user.role === "user"`).
5. **Schema Validation**: The `validate({ body: createBookingSchema })` middleware executes Zod schema validation on `req.body`, storing parsed and typed output on `req.validated.body`.
6. **Controller & Business Logic**: `bookingController.createBooking` checks calendar date validity via `parseDateOnly` and `isPast`, checks for existing approved bookings on that date via `isDateAvailable`, checks for duplicate pending requests from the same user, snapshots venue name and price, and calls `Booking.create()`.
7. **Database & Error Handling**: MongoDB inserts the document. Any validation failure, CastError, or E11000 duplicate key error is passed to `next(err)` and caught by `errorHandler.js`, returning structured JSON `{ error: { code, message, details } }`.

### 4.2 Security Measures Matrix

| Security Layer | Implementation Detail / Strategy | Source Code Location |
| :--- | :--- | :--- |
| **Authentication Identity** | Identity is derived strictly from verified JWT token (`req.user.id`). User ID is never accepted from body or query. | [backend/middleware/auth.js](file:///c:/Codes/event-management/backend/middleware/auth.js#L6-L32) |
| **Password Storage** | Passwords hashed using `bcryptjs` with cost factor 12. `passwordHash` has `select: false` on Mongoose schema. | [backend/models/User.js](file:///c:/Codes/event-management/backend/models/User.js#L17-L21), [authController.js](file:///c:/Codes/event-management/backend/controllers/authController.js#L17-L18) |
| **Role Authorization** | Role-based authorization middleware (`authorize("owner")`, `authorize("user")`) blocks unauthorized access with 403 Forbidden. | [backend/middleware/auth.js](file:///c:/Codes/event-management/backend/middleware/auth.js#L34-L47) |
| **Input Validation** | All inputs validated with Zod schemas. Invalid payloads fail early with structured 400 `VALIDATION_ERROR`. | [backend/middleware/validate.js](file:///c:/Codes/event-management/backend/middleware/validate.js#L3-L72), [backend/validators/](file:///c:/Codes/event-management/backend/validators/) |
| **Concurrency Safeguard**| Partial unique Mongoose index on `{ venueId: 1, eventDate: 1 }` where `status: "approved"` prevents double bookings. | [backend/models/Booking.js](file:///c:/Codes/event-management/backend/models/Booking.js#L64-L67) |
| **Rate Limiting** | `express-rate-limit` throttles auth attempts to 10 requests per 15 minutes per IP. | [backend/routes/authRoutes.js](file:///c:/Codes/event-management/backend/routes/authRoutes.js#L11-L25) |
| **HTTP Security Headers**| `helmet()` headers enabled (HSTS, CSP, X-Frame-Options, X-Content-Type-Options). | [backend/app.js](file:///c:/Codes/event-management/backend/app.js#L14) |
| **CORS Policy** | Origin restricted to explicit whitelist (`CLIENT_ORIGIN`), blocking unauthorized cross-site requests. | [backend/app.js](file:///c:/Codes/event-management/backend/app.js#L21-L32) |
| **File Upload Hardening**| Multer file filter enforces MIME types (JPEG, PNG, WEBP) and caps size to 5MB and count to 5 files. | [backend/middleware/upload.js](file:///c:/Codes/event-management/backend/middleware/upload.js#L14-L36) |
| **Regex Sanitization** | `escapeRegex` utility escapes special regex characters before performing MongoDB `$regex` substring searches. | [backend/utils/escapeRegex.js](file:///c:/Codes/event-management/backend/utils/escapeRegex.js#L1-L7) |
| **Information Leak Control**| Central error handler catches unexpected 500 errors and returns generic messages, keeping stack traces server-side only. | [backend/middleware/errorHandler.js](file:///c:/Codes/event-management/backend/middleware/errorHandler.js#L142-L149) |

---

## 5. Environment Variables Matrix

| Environment Variable Name | Service | Purpose / Description | Default / Example Value |
| :--- | :--- | :--- | :--- |
| `REACT_APP_API_URL` | Frontend (Vercel) | Base URL for Axios HTTP API calls | `http://localhost:5000/api` |
| `PORT` | Backend (Render) | HTTP server listener port | `5000` |
| `NODE_ENV` | Backend (Render) | Runtime environment mode (`development`, `production`, `test`) | `development` |
| `CLIENT_ORIGIN` | Backend (Render) | Comma-separated list of allowed CORS client domain origins | `http://localhost:3000` |
| `MONGO_URI` | Backend (Render) | MongoDB Atlas connection connection string | `mongodb+srv://<user>:<pass>@cluster...` |
| `JWT_SECRET` | Backend (Render) | Private secret key used to sign and verify JWT authorization tokens | `[SECRET_STRING]` |
| `JWT_EXPIRES_IN` | Backend (Render) | Expiration timeframe for issued JWT tokens | `7d` |
| `CLOUD_NAME` | Backend (Render) | Cloudinary cloud account identifier | `[CLOUD_NAME]` |
| `CLOUD_API_KEY` | Backend (Render) | Cloudinary API key | `[API_KEY]` |
| `CLOUD_API_SECRET` | Backend (Render) | Cloudinary API secret key | `[API_SECRET]` |
| `SEED_CONFIRM` | Backend Tooling | Confirmation flag required to run database seeding script | `yes` |

---

## 6. Key Design Decisions

| Decision | Rationale & Architectural Trade-off |
| :--- | :--- |
| **Database-Level Partial Unique Indexing** | Creating a partial unique index on `{ venueId: 1, eventDate: 1 }` where `status === "approved"` delegates race-condition protection to MongoDB. This guarantees zero double-bookings under concurrent approval requests without complex application locks. |
| **Denormalized Snapshots on Bookings** | Storing `venueSnapshot: { name, location }` on `Booking` documents preserves historical accuracy. Even if a venue owner updates a venue's name or location later, existing booking receipts retain their original venue details. |
| **Decoupled App (`app.js`) and Server (`server.js`)** | Separating Express middleware configuration (`app.js`) from HTTP server binding (`server.js`) allows integration test suites (Supertest) to instantiate the application in memory without occupying network ports. |
| **Custom Plain CSS Design System** | Building a modular design tokens system (`tokens.css`, `components.css`, `layout.css`, `pages.css`) with standard CSS variables and utility classes avoids bulky UI framework overhead while ensuring modern, cohesive styling. |
| **Zod Schema Pre-Validation Factory** | Using a generic `validate({ body, query, params })` middleware factory standardizes validation logic, strips unknown fields, and converts Zod validation issues into uniform 400 response formats across all routes. |

---

## 7. Known Limitations & Future Work

1. **Payment Gateway Integration**: Booking requests currently follow a manual approval flow without online payment processing (e.g., Stripe / PayPal).
2. **Review & Rating System**: Customers cannot currently post star ratings or text reviews for venues they have booked.
3. **Advanced Calendar View**: Availability is presented via monthly date chips and date selectors rather than an interactive full-page calendar component.
4. **Real-time Notifications**: WebSockets or SSE could be added to provide instant push notifications to owners when a new booking request is submitted.
