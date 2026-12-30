// "Today" is the reader's own calendar day. `new Date().toISOString()` names the
// UTC day, so east of Greenwich every "today" built from it is still yesterday
// each morning (until 08:00 in Beijing): due dates, overdue lists and day
// counts are then off by one. This check catches the present moment being cut
// down to a day that way.
//
// An AirApp takes the day from its `app/js/dates.js` (`localDay`, `daysAway`,
// `asDate`); every copy of that file must be the same. A node script the agent
// runs can use `new Date().toLocaleDateString("en-CA")`.
//
// Cutting a stored date field (`value.slice(0, 10)`) or doing arithmetic on a
// day that is already a day is correct in UTC and is not flagged. Where the UTC
// day really is wanted, say why on the line, or on the line above:
//
//   new Date().toISOString().slice(0, 10) // allow-utc-day: <why>
//
//   node scripts/check-app-local-dates.mjs

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { appSourceFiles, codeOnly } from "./check-app-writes.mjs";

const defaultRoot = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const ALLOW = /allow-utc-day:\s*(.*)$/;
const MIN_REASON = 20;

// The present moment: `new Date()`, `new Date(Date.now())`, or a variable named for it.
const NOW = String.raw`(?:new Date\(\s*(?:Date\.now\(\)|now(?:Ms)?\b[^)]*)?\s*\)|\bnow)`;
const CUT = String.raw`\.(?:slice\(\s*0\s*,\s*(?:7|10)\s*\)|substring\(\s*0\s*,\s*(?:7|10)\s*\)|split\(\s*["'\x60]T["'\x60]\s*\))`;
const UTC_TODAY = [
  new RegExp(String.raw`${NOW}\s*\.toISOString\(\)\s*${CUT}`, "g"),
  /\bisoDay\(\s*(?:Date\.now\(\)|new Date\(\))\s*\)/g,
];

/** Lines of `source` that take the present moment's day in UTC, without a stated reason. */
export const findUtcToday = (source) => {
  const code = codeOnly(source, { keepLiterals: true });
  const lines = source.split("\n");
  const found = new Set();
  for (const pattern of UTC_TODAY) {
    for (const match of code.matchAll(pattern)) found.add(code.slice(0, match.index).split("\n").length);
  }
  return [...found]
    .sort((a, b) => a - b)
    .filter((line) => {
      const reason = [lines[line - 1], lines[line - 2]].map((text) => text?.match(ALLOW)?.[1]).find(Boolean);
      return !(reason && reason.trim().length >= MIN_REASON);
    })
    .map((line) => ({ line, text: lines[line - 1].trim() }));
};

const scriptFiles = (root) =>
  fs.readdirSync(path.join(root, "templates"), { withFileTypes: true }).flatMap((entry) => {
    const dir = path.join(root, "templates", entry.name, "scripts");
    if (!entry.isDirectory() || !fs.existsSync(dir)) return [];
    return fs
      .readdirSync(dir)
      .filter((name) => /\.(?:[cm]?js|ts)$/.test(name) && !/\.test\./.test(name))
      .map((name) => path.join(dir, name));
  });

export const checkAppLocalDates = (root = defaultRoot) => {
  const apps = appSourceFiles(root);
  const problems = [...apps, ...scriptFiles(root)].flatMap((file) =>
    findUtcToday(fs.readFileSync(file, "utf8")).map(
      ({ line, text }) => `${path.relative(root, file)}:${line}: takes today's date in UTC: ${text}`,
    ),
  );
  const copies = apps.filter((file) => file.endsWith(path.join("app", "js", "dates.js")));
  const first = copies[0] && fs.readFileSync(copies[0], "utf8");
  for (const file of copies.slice(1)) {
    if (fs.readFileSync(file, "utf8") !== first) {
      problems.push(`${path.relative(root, file)}: differs from ${path.relative(root, copies[0])}`);
    }
  }
  return problems;
};

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const problems = checkAppLocalDates();
  if (problems.length) {
    console.error(problems.join("\n"));
    console.error("\nUse the reader's own day (app/js/dates.js), or add // allow-utc-day: <reason>.");
    process.exit(1);
  }
  console.log("AirApps and template scripts take today from the reader's own calendar.");
}
