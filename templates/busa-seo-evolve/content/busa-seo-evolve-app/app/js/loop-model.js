// The weekly loop, read from loaded records. Pure: no DOM, no network, no
// locale. Every number here is countable from the records passed in, which is
// the same rule the skill gives the agent for its reports.

const text = (value) => (typeof value === "string" ? value.trim() : "");
const num = (value) => (typeof value === "number" && Number.isFinite(value) ? value : null);
const ids = (value) => (Array.isArray(value) ? value.filter((id) => typeof id === "string") : []);
const dateOf = (value) => (typeof value === "string" && value ? value.slice(0, 10) : "");

const byBase = (records) => {
  const groups = { goals: [], keywords: [], snapshots: [], reports: [], issues: [], experience: [] };
  for (const record of records) groups[record.baseKey]?.push(record);
  return groups;
};

const titleIndex = (records) => {
  const index = new Map();
  for (const record of records) {
    const f = record.fields || {};
    index.set(record.id, text(f.title) || text(f.keyword) || record.id);
  }
  return index;
};

const PRIORITY = { high: 0, medium: 1, low: 2 };
const byPriority = (a, b) => (PRIORITY[a.priority] ?? 3) - (PRIORITY[b.priority] ?? 3);

/** The latest snapshot and the one before it, by period end. */
function snapshotPair(snapshots) {
  const sorted = snapshots
    .map((record) => ({ id: record.id, ...record.fields }))
    .filter((s) => dateOf(s["period-end"]))
    .sort((a, b) => dateOf(b["period-end"]).localeCompare(dateOf(a["period-end"])));
  return { latest: sorted[0] ?? null, previous: sorted[1] ?? null };
}

const change = (latest, previous, key) => {
  const now = num(latest?.[key]);
  const before = num(previous?.[key]);
  if (now === null) return { value: null, delta: null };
  if (before === null || before === 0) return { value: now, delta: null };
  return { value: now, delta: (now - before) / before };
};

export function buildLoopView(records) {
  const groups = byBase(records);
  const titles = titleIndex(records);
  const titleOf = (value) => ids(value).map((id) => titles.get(id) ?? id);

  const issue = (record) => {
    const f = record.fields || {};
    return {
      id: record.id,
      title: text(f.title),
      type: f["issue-type"] || "",
      priority: f.priority || "",
      status: f.status || "",
      target: text(f["target-url"]) || text(f["target-query"]),
      evidence: text(f.evidence),
      action: text(f["recommended-action"]),
      occurrences: num(f["occurrence-count"]) ?? 1,
      lastSeen: dateOf(f["last-seen"]),
      shippedAt: dateOf(f["shipped-at"]),
      output: text(f["output-url"]),
      result: text(f.result),
    };
  };
  const issues = groups.issues.map(issue);

  const lesson = (record) => {
    const f = record.fields || {};
    return {
      id: record.id,
      title: text(f.title),
      type: f.type || "",
      status: f.status || "",
      quote: text(f["human-quote"]),
      scope: text(f.scope),
      limits: text(f.limits),
      sources: [...titleOf(f["source-report"]), ...titleOf(f["source-issue"])],
    };
  };
  const lessons = groups.experience.map(lesson);

  const reportsAwaiting = groups.reports
    .filter((record) => record.fields?.status === "sent")
    .map((record) => ({
      id: record.id,
      title: text(record.fields.title),
      date: dateOf(record.fields["report-date"]),
      summary: text(record.fields.summary),
      recommendations: text(record.fields.recommendations),
    }))
    .sort((a, b) => b.date.localeCompare(a.date));

  const proposedKeywords = groups.keywords
    .filter((record) => record.fields?.decision === "proposed")
    .map((record) => ({
      id: record.id,
      keyword: text(record.fields.keyword),
      note: text(record.fields["decision-note"]),
      priority: record.fields.priority || "",
    }))
    .sort(byPriority);

  const openIssues = issues
    .filter((i) => i.status === "open")
    .sort((a, b) => b.occurrences - a.occurrences || byPriority(a, b));

  const { latest, previous } = snapshotPair(groups.snapshots);

  return {
    decisions: {
      reports: reportsAwaiting,
      issues: openIssues,
      keywords: proposedKeywords,
      lessons: lessons.filter((l) => l.status === "candidate"),
    },
    approved: issues.filter((i) => i.status === "approved").sort(byPriority),
    waiting: issues
      .filter((i) => i.status === "shipped")
      .sort((a, b) => a.shippedAt.localeCompare(b.shippedAt)),
    results: issues
      .filter((i) => i.status === "worked" || i.status === "no-effect")
      .sort((a, b) => b.shippedAt.localeCompare(a.shippedAt)),
    adopted: lessons.filter((l) => l.status === "adopted" || l.status === "promoted"),
    goals: groups.goals
      .filter((record) => record.fields?.status === "active")
      .map((record) => ({
        id: record.id,
        title: text(record.fields.title),
        baseline: text(record.fields.baseline),
        target: text(record.fields["target-value"]),
        reviewBy: dateOf(record.fields["review-by"]),
      })),
    snapshot: latest
      ? {
          title: text(latest.title),
          dataThrough: dateOf(latest["data-through"]),
          clicks: change(latest, previous, "clicks"),
          impressions: change(latest, previous, "impressions"),
          ctr: change(latest, previous, "ctr"),
          position: change(latest, previous, "average-position"),
        }
      : null,
  };
}

/** Everything the human has to decide, as one number. */
export const decisionCount = (view) =>
  view.decisions.reports.length +
  view.decisions.issues.length +
  view.decisions.keywords.length +
  view.decisions.lessons.length;
