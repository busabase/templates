#!/usr/bin/env node
/**
 * Copy the official GBrain skills into `references/gbrain/`, unchanged, or
 * check that the copy is still the pinned original.
 *
 *   git clone https://github.com/garrytan/gbrain && git -C gbrain checkout <commit>
 *   node scripts/sync-gbrain.mjs <path to the clone>   # copy
 *   node scripts/sync-gbrain.mjs --check               # verify against manifest.json
 *
 * Copied: every text file an agent reads. Left out: GBrain's own test fixtures
 * and lock files (`*.jsonl`, `*.tsv`, `skills.lock*`), which only its build uses.
 * Never edit a copied file; what differs on Busabase belongs in
 * `references/busabase-map.md`.
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'references/gbrain');
const skip = (path) => /\.(jsonl|tsv)$|skills\.lock|\.gitkeep$/.test(path);
// Its sample code holds a made-up test secret, and Busabase refuses to store
// anything shaped like a credential. The skill is a Busabase feature here anyway.
const OMITTED = { 'skills/webhook-transforms/hardening.md': 'sample code with a made-up test secret, refused by the credential scan' };
const list = async (dir) => (await readdir(dir, { recursive: true, withFileTypes: true }))
  .filter((entry) => entry.isFile()).map((entry) => join(entry.parentPath, entry.name)).sort();
const hash = async (path) => createHash('sha256').update(await readFile(path)).digest('hex');
const hashes = async () => Object.fromEntries(await Promise.all((await list(join(root, 'skills'))).map(async (path) => [relative(root, path), await hash(path)])));

const manifest = join(root, 'manifest.json');
if (process.argv.includes('--check')) {
  const { version, commit, files } = JSON.parse(await readFile(manifest, 'utf8'));
  const now = await hashes();
  const changed = [...new Set([...Object.keys(files), ...Object.keys(now)])].filter((path) => files[path] !== now[path]);
  if (changed.length) { console.error(`These are no longer the original files:\n${changed.map((path) => `  ${path}`).join('\n')}`); process.exit(1); }
  console.log(`gbrain ${version} (${commit.slice(0, 7)}): ${Object.keys(files).length} files match the original.`);
} else {
  const source = resolve(process.argv[2] ?? '');
  const commit = execFileSync('git', ['-C', source, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
  const version = (await readFile(join(source, 'VERSION'), 'utf8')).trim();
  await rm(join(root, 'skills'), { recursive: true, force: true });
  for (const path of (await list(join(source, 'skills'))).filter((item) => !skip(item) && !(relative(source, item) in OMITTED))) {
    const target = join(root, relative(source, path));
    await mkdir(dirname(target), { recursive: true });
    await cp(path, target);
  }
  await cp(join(source, 'LICENSE'), join(root, 'LICENSE.txt'));
  const files = await hashes();
  await writeFile(manifest, `${JSON.stringify({ source: 'https://github.com/garrytan/gbrain', version, commit, omitted: OMITTED, files }, null, 2)}\n`);
  console.log(`Copied ${Object.keys(files).length} files of gbrain ${version} (${commit.slice(0, 7)}).`);
}
