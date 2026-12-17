#!/usr/bin/env node
// Trusted hand-off step. Busa Brand's AirApp only ever proposes an "adopt as
// canonical" decision on a narrative item (writing status "approved" live);
// this script is the process authorized to act on that verdict. Per
// SKILL.md, adopting an asset into the canonical brand narrative — and any
// downstream export — is the skill's responsibility after this script runs;
// it performs NO publishing or external side effect itself. It only
// re-reads Busabase and marks each approved item "done" once it has been
// folded into the canonical narrative, so repeated --apply runs stay
// idempotent.
//
// Connects with the trusted process's own credentials (BUSABASE_BASE_URL,
// BUSABASE_API_KEY, BUSABASE_SPACE_ID), never the AirApp's ambient session.
import { createBusabaseClient } from "busabase-sdk";
import { inspectProvisionedResources } from "busabase-sdk/airapp";
import { appConfig } from "../content/busa-brand-app/app/js/config.js";

function help() {
  console.log(`Usage: node scripts/execute_decisions.mjs [--apply] [--confirm-old=<id,...>]

Reads narrative items with status "approved" from Busabase. Without --apply
this is a dry run that only prints what would be promoted. With --apply it
writes status "done" back onto each approved item — it still performs no
publishing or channel export itself; that is the skill's job per SKILL.md.

An approval given more than 7 days ago, or with no approval date, is not acted on. It is
listed under "needs_confirmation"; re-run with --confirm-old=<id,...> naming the ones the
user confirms they still want.`);
}

const normalizeFields = (fields) =>
  Object.fromEntries(Object.entries(fields || {}).map(([slug, value]) => [slug.replaceAll("-", "_"), value]));
const toBusabaseFields = (fields) =>
  Object.fromEntries(Object.entries(fields).map(([key, value]) => [key.replaceAll("_", "-"), value]));

// An approval older than this is listed for the user instead of acted on: it may have been
// waiting for months, and what was right to do then may not be now. So is an approval with no
// readable date. `--confirm-old=<id,id>` releases the ones the user says they still want.
const CONFIRM_AFTER_DAYS = 7;

function staleApproval(decidedAt) {
  const time = Date.parse(String(decidedAt || ""));
  if (Number.isNaN(time)) return { approved_at: null, days_ago: null };
  const days = (Date.now() - time) / 86_400_000;
  if (days <= CONFIRM_AFTER_DAYS) return null;
  return { approved_at: new Date(time).toISOString(), days_ago: Math.floor(days) };
}

function confirmedIds(argv) {
  const flag = "--confirm-old=";
  return new Set(
    argv
      .filter((arg) => arg.startsWith(flag))
      .flatMap((arg) => arg.slice(flag.length).split(","))
      .map((id) => id.trim())
      .filter(Boolean),
  );
}

const confirmationNotice = (count) =>
  `${count} approval(s) are more than ${CONFIRM_AFTER_DAYS} days old or have no approval date, so nothing was done with them. ` +
  "Show needs_confirmation to the user, then re-run with --confirm-old=<id,...> naming only the ones they still want.";

// Every approved narrative item, however far down the Base it sits. An older Busabase that
// rejects or ignores `valueFilters` is paged whole; the status check in main() drops
// the other rows. All of it is read before the first row is written back.
async function readApprovedRecords(client, base) {
  const read = async (valueFilters) => {
    const records = [];
    const seen = new Set();
    let cursor;
    do {
      const page = await client.records.list({
        baseId: base.baseId,
        limit: base.readLimit,
        ...(cursor ? { cursor } : {}),
        ...(valueFilters ? { valueFilters } : {}),
      });
      if (Array.isArray(page)) return page;
      records.push(...(page.records || []));
      cursor = page.nextCursor;
      if (cursor && seen.has(cursor)) throw new Error("Busabase returned the same page cursor twice; nothing was promoted.");
      if (cursor) seen.add(cursor);
    } while (cursor);
    return records;
  };
  try {
    return await read([{ fieldSlug: "status", operator: "eq", value: "approved" }]);
  } catch (error) {
    if (error?.status !== 400 && error?.code !== "BAD_REQUEST") throw error;
    return read();
  }
}

async function main() {
  const args = new Set(process.argv.slice(2));
  if (args.has("--help") || args.has("-h")) return help();
  const apply = args.has("--apply");

  const baseUrl = process.env.BUSABASE_BASE_URL;
  if (!baseUrl) throw new Error("BUSABASE_BASE_URL is required");
  const client = createBusabaseClient({
    baseUrl,
    ...(process.env.BUSABASE_API_KEY ? { apiKey: process.env.BUSABASE_API_KEY } : {}),
    ...(process.env.BUSABASE_SPACE_ID ? { spaceId: process.env.BUSABASE_SPACE_ID } : {}),
  });

  const resources = await inspectProvisionedResources(client, appConfig);
  if (!resources.folder || resources.missing.length) {
    throw new Error("Busa Brand Busabase resources are not provisioned yet; run the AirApp setup first.");
  }
  const itemsBase = resources.bases.find((base) => base.key === "items");
  const records = await readApprovedRecords(client, itemsBase);

  const confirmed = confirmedIds(process.argv.slice(2));
  const results = [];
  const needsConfirmation = [];
  for (const record of records) {
    const fields = normalizeFields(record.headCommit?.payload || record.headCommit?.fields || record.fields);
    if (fields.status !== "approved") continue;
    const id = String(fields.item_id || record.id);
    const stale = staleApproval(fields.decided_at);
    if (stale && !confirmed.has(id)) {
      needsConfirmation.push({
        item_id: id,
        ref: fields.ref,
        type: fields.type,
        title: fields.title,
        ...stale,
      });
      continue;
    }
    const entry = {
      item_id: fields.item_id,
      ref: fields.ref,
      type: fields.type,
      title: fields.title,
      operation: "promote_to_canonical",
      registry: "narrative",
      target: `canonical/${fields.type || "asset"}/${fields.item_id}`,
      status: apply ? "promoted" : "dry_run",
    };
    results.push(entry);
    if (apply) {
      await client.records.changeRequest({
        recordId: record.id,
        operation: "update",
        fields: toBusabaseFields({ ...fields, status: "done", decided_at: new Date().toISOString() }),
        message: `Promote narrative item ${fields.item_id} to canonical`,
        author: "busa-brand-executor",
        baseCommitId: record.headCommitId || record.headCommit?.id,
        autoMerge: true,
      });
    }
  }

  console.log(
    JSON.stringify(
      {
        executed_at: new Date().toISOString(),
        dry_run: !apply,
        results,
        ...(needsConfirmation.length ? { needs_confirmation: needsConfirmation } : {}),
      },
      null,
      2,
    ),
  );
  if (needsConfirmation.length) console.error(confirmationNotice(needsConfirmation.length));
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
