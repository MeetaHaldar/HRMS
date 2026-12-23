// Runs Jest and prints a compact summary (useful in narrow terminals / CI logs).
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const out = path.join(__dirname, "..", "jest-results.json");
const args = ["node_modules/jest/bin/jest.js", "--runInBand", "--json", `--outputFile=${out}`, ...process.argv.slice(2)];
spawnSync(process.execPath, args, { stdio: ["ignore", "ignore", "pipe"], cwd: path.join(__dirname, "..") });
const r = JSON.parse(fs.readFileSync(out, "utf8"));
fs.unlinkSync(out);
for (const suite of r.testResults) {
  const name = path.relative(process.cwd(), suite.name);
  const failed = suite.assertionResults.filter((a) => a.status === "failed");
  console.log(`${suite.status === "passed" ? "PASS" : "FAIL"} ${name} (${suite.assertionResults.length} tests)`);
  if (suite.status !== "passed" && !failed.length) console.log(suite.message.slice(0, 3000));
  for (const f of failed) console.log(`  x ${f.fullName}\n    ${f.failureMessages.join("\n").split("\n").slice(0, 12).join("\n    ")}`);
}
console.log(`Suites ${r.numPassedTestSuites}/${r.numTotalTestSuites}, tests ${r.numPassedTests}/${r.numTotalTests}`);
process.exit(r.success ? 0 : 1);
