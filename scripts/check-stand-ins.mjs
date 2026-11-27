// Finds the stand-ins that the real-input rule of core forbids (core docs/operations/examples.md#test-kinds): a replacement of a
// module, of a timer or of a global method, a program written inside a test, a temporary tool on PATH, and a name or record
// that names a stand-in. The patterns are the ones core's findStandIns uses, so both repositories judge the same text. Objects
// that answer as a test arranges (a fake host, a fake window) have no fixed text; they are inventoried in the checklist item.
import { readFileSync } from "node:fs";

const STAND_IN_PARTS = new Set(["fake", "fakes", "faked", "faking", "stub", "stubs", "stubbed", "stubbing", "mock", "mocks", "mocked", "mocking"]);
const GLOBAL_OBJECTS = "globalThis|global|window|self|document|process|console|Date|performance|Math|JSON|Reflect|Intl|crypto|fetch|structuredClone|setTimeout|setInterval|setImmediate|clearTimeout|clearInterval|queueMicrotask";
const MODULE_REPLACEMENT = /\bmock\.module\b/;
const TIMER_REPLACEMENT = /\bmock\.timers\b|\buseFakeTimers\b|\binstallFakeTimers\b/;
const GLOBAL_REPLACEMENT = new RegExp(String.raw`\bmock\.method\(\s*(?:${GLOBAL_OBJECTS})\b`);
const SHEBANG_TEXT = /(?:["'`]|\\[nr])\s*#!\/|^\s+#!\//;
const LITERAL_WRITE = /\b(?:writeFileSync|writeFile|WriteFile|fs::write)\(\s*[^,]+,\s*(?:\[\]byte\(\s*|b|r#*)?["'`]/;
const PERMISSION_OR_EXECUTION = /\b(?:chmodSync|chmod|Chmod|set_permissions|spawnSync|execFileSync|execSync|execFile|spawn|Command::new)\b|\bexec\.Command\b|\b0o?7[0-7]{2}\b/;
const PROGRAM_WINDOW = 10;
const PATH_WRITE = /\bPATH\s*=(?!=)|\bPATH["']?\s*:(?!:)|\b(?:setenv|Setenv|set_var|putenv)\(\s*["']PATH["']|\b(?:process\.)?env\.PATH\s*=(?!=)/;
const PATH_PREPEND = /\bdelimiter\b|\+|\bjoin\(|\bJoin\(|\$\{?PATH\b/;
const EXECUTABLE_CREATION = /\bchmod\w*|\bChmod\b|\bset_permissions\b|\b0o?7[0-7]{2}\b|\b(?:copyFileSync|copyFile|cpSync|CopyFile)\b|\bfs::copy\b|\bcp\s/;
// The files that define or judge the rule: the detector, its test and the fixture texts that the test reads.
const RULE_FILES = new Set(["scripts/check-stand-ins.mjs", "test/stand-ins.test.mjs"]);
const FIXTURE_FOLDER = "test/fixtures/stand-ins/";
// The records that the rule covers: the documents of docs/ and the changelogs. A record names a stand-in only as an identifier word.
const RECORD_DOCUMENT = /^(?:docs\/.+\.md|CHANGELOG[^/]*\.md)$/;

/** A test source: a file of a test folder, an end-to-end folder, or a file named as a test. */
export function isTestSource(file) {
  return /(^|\/)(test|tests|benches)\//.test(file) || /(^|\/)e2e\//.test(file) || /[._]test\.(mjs|js|cjs|ts|go|rs|m|mm)$/.test(file);
}

/** The word parts of the identifiers and words of a line, split at digits, camel-case boundaries and every non-letter. */
function standInParts(line) {
  return [...line.matchAll(/[A-Za-z][A-Za-z0-9]*/g)]
    .flatMap(([word]) => word.split(/[0-9]+|(?<=[a-z])(?=[A-Z])|(?<=[A-Z])(?=[A-Z][a-z])/))
    .filter((part) => STAND_IN_PARTS.has(part.toLowerCase()));
}

/**
 * The stand-in findings of one file, with its 1-based line, kind and text. A test source gets every kind; a record gets only the
 * identifier kind. A line has at most one finding of each kind.
 */
export function findStandIns(file, text) {
  const lines = text.split("\n");
  const testSource = isTestSource(file);
  const findings = [];
  lines.forEach((line, index) => {
    const kinds = [];
    if (standInParts(line).length) kinds.push("stand-in-name");
    if (testSource) {
      if (MODULE_REPLACEMENT.test(line)) kinds.push("module-replacement");
      if (TIMER_REPLACEMENT.test(line)) kinds.push("timer-replacement");
      if (GLOBAL_REPLACEMENT.test(line)) kinds.push("global-replacement");
      if (SHEBANG_TEXT.test(line) || (LITERAL_WRITE.test(line) &&
        lines.slice(index, index + PROGRAM_WINDOW).some((next) => PERMISSION_OR_EXECUTION.test(next)))) kinds.push("inline-program");
      if (PATH_WRITE.test(line) && PATH_PREPEND.test(line) && EXECUTABLE_CREATION.test(text)) kinds.push("path-tool");
    }
    for (const kind of kinds) findings.push({ file, line: index + 1, kind, text: line.trim() });
  });
  return findings;
}

/**
 * The stand-in findings of the files: test sources and records, except the rule files and the fixture folder. The files are
 * the tracked paths of the repository, and each one is read from its path below the repository root.
 */
export function auditStandIns(files, readSource = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8")) {
  const findings = [];
  for (const file of [...new Set(files)].sort()) {
    if (RULE_FILES.has(file) || file.startsWith(FIXTURE_FOLDER)) continue;
    if (!isTestSource(file) && !RECORD_DOCUMENT.test(file)) continue;
    findings.push(...findStandIns(file, readSource(file)));
  }
  return findings;
}
