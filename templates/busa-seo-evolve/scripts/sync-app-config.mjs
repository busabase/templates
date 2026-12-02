#!/usr/bin/env node
// Writes the AirApp's config (content/busa-seo-evolve-app/app/js/config.js)
// from the package itself.
//
// `content/<base>/base.json` is the single declaration of every Base and
// field, and `records.ndjson` is the sample journey. The console needs both at
// runtime but cannot read `content/` from inside the installed node, so they
// are mirrored into config.js here, never edited by hand there.
//
//   node scripts/sync-app-config.mjs           regenerate
//   node scripts/sync-app-config.mjs --check   exit 1 when config.js has drifted
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const manifest = JSON.parse(await readFile(path.join(root, "busabase.json"), "utf8"));
const name = manifest.name;
const appSlug = manifest.template.airapp;
const configPath = path.join(root, "content", appSlug, "app", "js", "config.js");

// The order the weekly loop uses them. A Base added to content/ must be added
// here too, or the console will not know it exists.
const BASE_KEYS = ["goals", "keywords", "snapshots", "reports", "issues", "experience"];
const READ_LIMIT = 50;
// What the console shows before anything is installed (`?demo=1`). The check
// wants a short list; the full sample journey is `demoJourney`.
const DEMO_KEYS = ["rep-w48", "iss-pricing-ctr", "kw-zettelkasten", "exp-links-dont-fix-weak-pages", "snap-w48"];

const bases = [];
const journey = [];
for (const key of BASE_KEYS) {
  const dir = path.join(root, "content", key);
  const base = JSON.parse(await readFile(path.join(dir, "base.json"), "utf8"));
  bases.push({
    key,
    slug: `${name}-${key}`,
    name: base.name,
    description: base.description ?? "",
    readLimit: READ_LIMIT,
    fields: base.fields.map((field) => ({
      slug: field.slug,
      name: field.name,
      type: field.type,
      required: field.required === true,
      ...(field.type === "relation"
        ? { options: { targetBaseSlug: `${name}-${field.options.targetBaseSlug}` } }
        : {}),
      ...(field.type === "select"
        ? { choices: field.options.choices.map((choice) => choice.id) }
        : {}),
    })),
  });
  const rows = (await readFile(path.join(dir, "records.ndjson"), "utf8").catch(() => ""))
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line));
  for (const row of rows) journey.push({ id: row.key, baseKey: key, fields: row.fields });
}

const procedures = ["nodes.list", "nodes.get", "records.list", "records.get", "records.count"];
const folderName = JSON.parse(
  await readFile(path.join(root, "content", "_folder.json"), "utf8"),
).name;
const appConfig = {
  appName: folderName,
  appId: name,
  appSlug,
  deployment: "cloud",
  schemaVersion: manifest.template.schemaVersion,
  readOnly: true,
  spaceId: "",
  folder: { key: name, slug: name, name: folderName },
  airApp: { slug: appSlug, name: folderName, resourceKey: appSlug },
  bases,
  schema: {
    folder: { key: name, slug: name, name: folderName },
    bases,
  },
  permissions: {
    read_procedures: procedures,
    change_request_procedures: [],
    readProcedures: procedures,
    setupProcedures: [],
    writeProcedures: [],
  },
  demoRecords: DEMO_KEYS.map((key) => {
    const found = journey.find((record) => record.id === key);
    if (!found) throw new Error(`demo record ${key} is not in records.ndjson`);
    return found;
  }),
  demoJourney: journey,
};

// No header comment: the AirApp check parses this file as bare JSON.
const output = `export const appConfig = ${JSON.stringify(appConfig, null, 2)};\n`;

if (process.argv.includes("--check")) {
  const current = await readFile(configPath, "utf8").catch(() => "");
  if (current !== output) {
    console.error(`${path.relative(root, configPath)} is out of date; run node scripts/sync-app-config.mjs`);
    process.exit(1);
  }
  console.log("config.js is up to date.");
} else {
  await writeFile(configPath, output);
  console.log(`Wrote ${path.relative(root, configPath)} (${bases.length} Bases, ${journey.length} sample records).`);
}
