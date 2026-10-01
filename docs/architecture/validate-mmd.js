const fs = require("fs");
const path = require("path");

const archDir = __dirname;
const files = fs.readdirSync(archDir).filter((f) => f.endsWith(".mmd"));

let hasError = false;

files.forEach((file) => {
  const content = fs.readFileSync(path.join(archDir, file), "utf8");
  const lines = content.split("\n").map((l) => l.trim()).filter((l) => l.length > 0);

  // Filter out frontmatter YAML block delimited by ---
  let codeLines = [];
  let inFrontmatter = false;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i] === "---") {
      inFrontmatter = !inFrontmatter;
      continue;
    }
    if (!inFrontmatter) {
      codeLines.push(lines[i]);
    }
  }

  const firstLine = codeLines[0];
  const validTypes = ["flowchart", "erDiagram", "sequenceDiagram", "stateDiagram-v2"];
  const isValid = validTypes.some((t) => firstLine && firstLine.startsWith(t));

  if (!isValid) {
    console.error(`[INVALID] ${file}: Header '${firstLine}' does not match expected diagram type`);
    hasError = true;
  } else {
    console.log(`[VALID SYNTAX] ${file} -> Diagram Type: '${firstLine}'`);
  }
});

if (hasError) {
  process.exit(1);
} else {
  console.log(`\nAll ${files.length} Mermaid diagrams validated successfully!`);
}
