const { readFileSync, readdirSync, statSync } = require("node:fs");
const { join, relative } = require("node:path");

const repoRoot = join(__dirname, "..");
const sourceRoot = join(repoRoot, "src");

const forbiddenPatterns = [
  { label: "fetch", pattern: /\bfetch\s*\(/ },
  { label: "XMLHttpRequest", pattern: /\bXMLHttpRequest\b/ },
  { label: "WebSocket", pattern: /\bWebSocket\b/ },
  { label: "sendBeacon", pattern: /\bsendBeacon\s*\(/ },
  { label: "process.env", pattern: /\bprocess\.env\b/ },
  { label: "console logging", pattern: /\bconsole\.(log|debug|info|warn|error)\s*\(/ },
  { label: "VS Code output channel", pattern: /\bcreateOutputChannel\s*\(/ },
  { label: "eval", pattern: /\beval\s*\(/ },
  { label: "new Function", pattern: /\bnew\s+Function\s*\(/ },
  { label: "tiktoken/load", pattern: /["']tiktoken\/load["']/ },
  { label: "node:http", pattern: /["']node:http["']|["']http["']/ },
  { label: "node:https", pattern: /["']node:https["']|["']https["']/ },
  { label: "node:net", pattern: /["']node:net["']|["']net["']/ },
  { label: "node:tls", pattern: /["']node:tls["']|["']tls["']/ },
  { label: "node:child_process", pattern: /["']node:child_process["']|["']child_process["']/ }
];

const violations = [];

for (const filePath of walk(sourceRoot)) {
  if (!filePath.endsWith(".ts")) {
    continue;
  }

  const contents = readFileSync(filePath, "utf8");

  for (const forbiddenPattern of forbiddenPatterns) {
    if (forbiddenPattern.pattern.test(contents)) {
      violations.push(`${relative(repoRoot, filePath)}: ${forbiddenPattern.label}`);
    }
  }
}

if (violations.length > 0) {
  console.error("Forbidden source patterns found:");
  console.error(violations.map((violation) => `- ${violation}`).join("\n"));
  process.exit(1);
}

console.log("Source policy check passed.");

function walk(directory) {
  const entries = readdirSync(directory);
  const files = [];

  for (const entry of entries) {
    const entryPath = join(directory, entry);
    const stats = statSync(entryPath);

    if (stats.isDirectory()) {
      files.push(...walk(entryPath));
    } else {
      files.push(entryPath);
    }
  }

  return files;
}
