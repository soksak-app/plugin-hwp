// The real-input rule of core (docs/operations/examples.md#test-kinds): a test judges code only with real inputs, so it holds no
// replacement of a module, a timer or a global method, no program written inside the test and no name of a stand-in. This test
// runs the detector of scripts/check-stand-ins.mjs over the fixtures of test/fixtures/stand-ins and over every tracked test source
// and record of the repository.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { auditStandIns, findStandIns } from "../scripts/check-stand-ins.mjs";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const fixture = (name) => readFileSync(`${ROOT}test/fixtures/stand-ins/${name}.txt`, "utf8");
// The findings of a text as `<line> <kind>`, in the order the detector reports them.
const found = (file, text) => findStandIns(file, text).map(({ line, kind }) => `${line} ${kind}`);

test("a module replacement is found at the line that calls it", () => {
  assert.deepEqual(found("test/x.test.mjs", fixture("module-replacement")),
    ["1 stand-in-name", "2 stand-in-name", "2 module-replacement"]);
});

test("a timer replacement is found at the line that calls it", () => {
  assert.deepEqual(found("test/x.test.mjs", fixture("timer-replacement")), ["3 stand-in-name", "3 timer-replacement"]);
});

test("a replacement of a global method is found at the line that calls it", () => {
  assert.deepEqual(found("test/x.test.mjs", fixture("global-replacement")), ["3 stand-in-name", "3 global-replacement"]);
});

test("a name that starts with a stand-in word is found, and a name of a recording is not", () => {
  assert.deepEqual(found("test/x.test.mjs", fixture("stand-in-name")), ["2 stand-in-name", "3 stand-in-name"]);
  assert.deepEqual(found("test/x.test.mjs", fixture("clean")), []);
});

test("a record names a stand-in only as an identifier word", () => {
  assert.deepEqual(found("docs/spec/x.md", "The test mocks a timer.\n"), ["1 stand-in-name"]);
  assert.deepEqual(found("docs/spec/x.md", "The test replaces a module.\n"), []);
});

test("the tracked test sources of the repository hold no stand-in", () => {
  const files = execFileSync("git", ["ls-files", "-z"], { cwd: ROOT, encoding: "utf8" }).split("\0").filter((file) => file.startsWith("test/") || file.startsWith("e2e/"));
  assert.deepEqual(auditStandIns(files).map(({ file, line, kind, text }) => `${file}:${line} ${kind}: ${text}`), []);
});

test("the records of the repository name no stand-in", () => {
  const files = execFileSync("git", ["ls-files", "-z"], { cwd: ROOT, encoding: "utf8" }).split("\0").filter((file) => /^(docs\/.+\.md|CHANGELOG[^/]*\.md)$/.test(file));
  assert.deepEqual(auditStandIns(files).map(({ file, line, kind, text }) => `${file}:${line} ${kind}: ${text}`), []);
});
