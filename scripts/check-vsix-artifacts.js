const { readdirSync } = require("node:fs");
const { join } = require("node:path");

const repoRoot = join(__dirname, "..");
const packageJson = require(join(repoRoot, "package.json"));
const expectedFileName = `${packageJson.name}-${packageJson.version}.vsix`;
const vsixFiles = readdirSync(repoRoot).filter((fileName) => fileName.endsWith(".vsix"));
const unexpectedFiles = vsixFiles.filter((fileName) => fileName !== expectedFileName);

if (unexpectedFiles.length > 0) {
  console.error("Unexpected VSIX artifacts found:");
  console.error(unexpectedFiles.map((fileName) => `- ${fileName}`).join("\n"));
  console.error(`Expected only ${expectedFileName} or no VSIX files in the repository root.`);
  process.exit(1);
}

console.log(`VSIX artifact check passed (${vsixFiles.length} root VSIX file${vsixFiles.length === 1 ? "" : "s"}).`);
