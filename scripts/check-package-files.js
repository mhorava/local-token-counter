const { execFileSync } = require("node:child_process");

const listing = execFileSync("vsce", ["ls"], {
  encoding: "utf8",
  stdio: ["ignore", "pipe", "inherit"]
})
  .trim()
  .split(/\n+/)
  .filter((line) => /^[A-Za-z0-9_@./-]+$/.test(line))
  .filter((line) => line.includes(".") || line.includes("/"))
  .filter(Boolean);

const forbiddenPatterns = [
  /^plans\//,
  /^PUBLISH_PLAN\.md$/,
  /^SECURITY\.md$/,
  /^\.env/,
  /\.vsix$/,
  /^\.git\//,
  /^\.cursor\//,
  /^test\//,
  /^src\//,
  /\.map$/,
  /^\.vscode/,
  /^package-lock\.json$/,
  /^tsconfig\.json$/,
  /^scripts\//
];

const violations = listing.filter((filePath) => forbiddenPatterns.some((pattern) => pattern.test(filePath)));

if (violations.length > 0) {
  console.error("Forbidden package files found:");
  console.error(violations.map((violation) => `- ${violation}`).join("\n"));
  process.exit(1);
}

console.log(`Package file check passed (${listing.length} files).`);
