import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import { checkAppLocalDates, findUtcToday } from "./check-app-local-dates.mjs";

const lines = (source) => findUtcToday(source).map((finding) => finding.line);

test("flags the present moment cut down to a UTC day", () => {
  const source = [
    "const today = () => new Date().toISOString().slice(0, 10);",
    "const asOf = isoDay(Date.now());",
    'const day = new Date(Date.now()).toISOString().split("T")[0];',
    "const end = new Date(now).toISOString().slice(0, 10);",
    "const month = now.toISOString().slice(0, 7);",
    "const start = new Date(now - 7 * DAY_MS).toISOString().slice(0, 10);",
  ].join("\n");
  assert.deepEqual(lines(source), [1, 2, 3, 4, 5, 6]);
});

test("leaves stored dates, day arithmetic, timestamps and comments alone", () => {
  const source = [
    "const due = record.fields.due.slice(0, 10);",
    "const next = new Date(Date.parse(`${day}T00:00:00Z`) + DAY_MS).toISOString().slice(0, 10);",
    "const stamp = new Date().toISOString();",
    "// never new Date().toISOString().slice(0, 10)",
    "const today = localDay();",
  ].join("\n");
  assert.deepEqual(lines(source), []);
});

test("accepts a stated reason, not a bare marker", () => {
  const call = "const id = new Date().toISOString().slice(0, 10);";
  assert.deepEqual(lines(`// allow-utc-day: a file name, the same on every machine\n${call}`), []);
  assert.deepEqual(lines(`${call} // allow-utc-day: ok`), [1]);
});

test("reads apps and template scripts, and keeps the date helpers identical", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "local-dates-"));
  const write = (file, text) => {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), text);
  };
  write("templates/a/content/a-app/app/js/dates.js", "export const localDay = 1;\n");
  write("templates/b/content/b-app/app/js/dates.js", "export const localDay = 2;\n");
  write("templates/a/scripts/send.mjs", "const sent = new Date().toISOString().slice(0, 10);\n");
  const problems = checkAppLocalDates(root);
  assert.equal(problems.length, 2);
  assert.match(problems[0], /send\.mjs:1/);
  assert.match(problems[1], /b-app.*differs from/);
  fs.rmSync(root, { recursive: true, force: true });
});
