import { createProvider } from "./index.js";
import { loadBatchPage, normalizeItem } from "./batch-store.js";
import { loadConfigWithMeta, onboardingStatus, publicAccounts } from "./accounts.js";
import { latestLock, lockPayload } from "./lock.js";
import { providerStatus } from "./provider-status.js";

import { normalizeQueryValue } from "./utils.js";
import { approvedPriority, isApprovedForExecution, isBlocked, isDone, isNeedsReview } from "./workflow.js";

function countByStatus(items) {
  const counts = {};
  for (const item of items) {
    counts[item.status || "unknown"] = (counts[item.status || "unknown"] || 0) + 1;
  }
  return counts;
}

function uidNumber(item) {
  return Number.parseInt(item.uid || "0", 10) || 0;
}

function withReviewNumbers(items) {
  const reviewItems = items.filter(isNeedsReview).sort((a, b) => uidNumber(b) - uidNumber(a));
  const byId = new Map(reviewItems.map((item, index) => [String(item.id), index + 1]));
  return items.map((item) => {
    const reviewNumber = byId.get(String(item.id)) || null;
    if (!reviewNumber) return { ...item, review_number: null, review_ref: "" };
    return { ...item, review_number: reviewNumber, review_ref: `Review #${reviewNumber}` };
  });
}

const EMPTY_PAGE = { batch: { items: [] }, batchId: "", nextCursor: null, total: 0 };

// What Busabase said for one page of the batch. Which queue is open and what is
// typed in search are applied to it afterwards, in `statePayload`, so switching
// queues or searching never needs Busabase again: a caller passing `reuse` gets
// the last answer for the same page while it is younger than SNAPSHOT_MAX_AGE_MS
// (the page re-reads every 15s on its own, and after every decision). Callers
// asking for the same page at the same time share one read.
const SNAPSHOT_MAX_AGE_MS = 30_000;
let snapshot = null;

/** Drop the remembered page, so the next state read goes to Busabase. */
export function forgetStateSnapshot() {
  snapshot = null;
}

async function readSnapshot(cursor, batchId) {
  const provider = createProvider();
  const providerState = await providerStatus();
  if (providerState.ok === false) {
    return {
      providerState,
      configMeta: { config: {}, source: "" },
      onboarding: {
        configured: false,
        state: "provider_not_ready",
        reader: provider.kind,
        message: providerState.message || "Busa Email data provider is not ready.",
        missing_env: [],
      },
      page: EMPTY_PAGE,
      lock: { locked: false, provider: provider.kind },
    };
  }
  // The account configuration, the lock and the review page are independent
  // reads, so they go out together. The page is only shown once an account is
  // configured; when it is not, the read is dropped (and a failure of it ignored).
  const pageRead = loadBatchPage({ cursor, batchId });
  pageRead.catch(() => {});
  const [configMeta, lock] = await Promise.all([loadConfigWithMeta(), lockPayload()]);
  const onboarding = onboardingStatus(configMeta.config, configMeta);
  const page = onboarding.configured === false ? EMPTY_PAGE : await pageRead;
  return { providerState, configMeta, onboarding, page, lock };
}

function stateSnapshot(query) {
  const cursor = normalizeQueryValue(query.cursor, "");
  const batchId = normalizeQueryValue(query.batch_id, "");
  const key = JSON.stringify([cursor, batchId]);
  const reuse = Boolean(normalizeQueryValue(query.reuse, ""));
  const current = snapshot;
  if (current?.key === key && (!current.settled || (reuse && Date.now() - current.at < SNAPSHOT_MAX_AGE_MS))) {
    return current.promise;
  }
  const entry = { key, at: Date.now(), settled: false, promise: null };
  entry.promise = readSnapshot(cursor, batchId).then(
    (value) => {
      entry.settled = true;
      entry.at = Date.now();
      // Not ready is never remembered: the next read tries setup again.
      if (value.providerState.ok === false && snapshot === entry) snapshot = null;
      return value;
    },
    (error) => {
      if (snapshot === entry) snapshot = null;
      throw error;
    },
  );
  snapshot = entry;
  return entry.promise;
}

export async function statePayload(query = {}) {
  const provider = createProvider();
  const { providerState, configMeta, onboarding, page, lock } = await stateSnapshot(query);
  const providerUnavailable = providerState.ok === false;
  const { config, source } = configMeta;
  const batch = page.batch;
  const allItems = withReviewNumbers((batch.items || []).map(normalizeItem));
  let items = allItems;
  const mode = normalizeQueryValue(query.mode, "all");
  const search = normalizeQueryValue(query.q, "").toLowerCase().trim();
  if (mode !== "all") {
    if (mode === "needs_review") items = items.filter(isNeedsReview);
    else if (mode === "approved") items = items.filter(isApprovedForExecution);
    else if (mode === "done") items = items.filter(isDone);
    else if (mode === "blocked") items = items.filter(isBlocked);
    else items = items.filter((item) => item.status === mode);
  }
  if (search) {
    items = items.filter((item) =>
      `${item.review_ref} ${item.from} ${item.subject} ${item.summary}`.toLowerCase().includes(search),
    );
  }
  items.sort((a, b) => {
    if (mode === "approved") {
      const priority = approvedPriority(a) - approvedPriority(b);
      if (priority) return priority;
    }
    return uidNumber(b) - uidNumber(a);
  });
  const counts = countByStatus(allItems);
  counts.needs_review = allItems.filter(isNeedsReview).length;
  counts.to_approve = 0;
  counts.approved = allItems.filter(isApprovedForExecution).length;
  counts.done = allItems.filter(isDone).length;
  counts.blocked = allItems.filter(isBlocked).length;
  const providerSelected = true;
  const setupState = providerUnavailable ? "provider_not_ready" : onboarding.state || "ready";
  const recommendedConfig =
    onboarding.recommended_config || configMeta.recommended_config || "busabase:base/busa-email-settings-v3";
  const recommendedEnv =
    onboarding.recommended_env ||
    configMeta.recommended_env ||
    `busabase:vault/${String(providerState.secrets_namespace || "busa-email")}`;
  return {
    app: "busa-email",
    setup: {
      provider_selected: providerSelected,
      provider_env_locked: true,
      provider: provider.kind,
      state: setupState,
      recommended_config: recommendedConfig,
      recommended_env: recommendedEnv,
      example_config: onboarding.example_config || configMeta.example_config || "",
      missing_env: onboarding.missing_env || [],
    },
    batch: {
      batch_id: batch.batch_id,
      generated_at: batch.generated_at,
      updated_at: batch.updated_at,
      source: batch.source,
      last_scan: batch.last_scan,
    },
    counts,
    items,
    total_cached: page.total ?? allItems.length,
    pagination: {
      batch_id: page.batchId,
      next_cursor: page.nextCursor,
    },
    batch_path: "busabase:base/busa-email-reviews-v3",
    contacts_path: "busabase:base/busa-email-contacts-v3",
    decisions_path: "busabase:base/busa-email-reviews-v3/decision-*",
    provider_status: providerState,
    email_accounts: publicAccounts(config, source, onboarding, configMeta),
    // A remembered page carries the lock as it was then; the newest one read since
    // (the page polls it every 3s) is the one to show.
    lock: providerUnavailable ? lock : latestLock() || lock,
  };
}
