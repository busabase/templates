// Browser-side raw-fetch client for the Busabase Drive and Base-record REST
// surface. busabase-sdk (the vendored package used by every other converted
// skill) only wraps nodes/bases/records; it has no equivalent for
// /api/v1/drives/* or /api/v1/assets/*, which this read-only reader needs
// for the file drive. This module is a browser port of the read paths from
// the retired lib/data-provider/busabase-client.ts (resolveDrive/
// resolveBase/listDriveFiles/listRecords), talking to the same-origin
// `/api/v1/*` proxy in server.js with plain fetch instead of an explicit
// base_url + bearer token (the proxy injects the AirApp's ambient OAuth
// session and Space header).
//
// Two endpoint paths were corrected against the real, currently-shipped
// Busabase REST contract while porting (both verified live against a
// `busabase@0.11.0` server, the same version every other converted skill's
// OSS integration test uses):
//   - Records: the retired client called `GET /records/paged`, which does
//     not exist. The canonical, keyset-paginated listing endpoint —
//     confirmed against busabase-sdk's own `recordContract.list` route
//     definition (`apps/busabase-sdk` contract source, the same
//     cross-reference the migration recipe uses for write calls) — is
//     `GET /records` with `baseId`/`limit`(<=100)/`cursor`. Fixed here and
//     in scripts/lib/busabase-client.mjs.
//   - Drive: the retired client called `GET /drives/{nodeId}` and
//     `GET /drives/{nodeId}/files`, both 404 against a live server. A
//     Drive's node metadata AND its file listing are both returned by the
//     already-used `GET /nodes/{nodeId}` endpoint when the node's `type` is
//     `"drive"` (`{ node, files, entryFile, visibility, version }`). Fixed
//     here and in scripts/lib/busabase-client.mjs for reads. The Drive
//     *write* path used only by the trusted restore script
//     (`POST /drives/{nodeId}/change-requests`, for re-uploading files that
//     don't exist yet) could not be confirmed within reasonable effort — see
//     the comment on `createDriveChangeRequest` in
//     scripts/lib/busabase-client.mjs, which this read-only browser module
//     does not need.
// Write/upload endpoints (assets/upload-urls, change-requests, etc.) are
// intentionally not ported here: this AirApp never writes, only the trusted
// scripts in the skill-root scripts/ directory do, using their own
// scripts/lib/busabase-client.mjs against the operator's own credentials.

async function api(method, pathname) {
  const res = await fetch(pathname, { method, headers: { accept: "application/json" } });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    let code = "";
    try {
      code = String(JSON.parse(detail)?.code || "");
    } catch {
      code = "";
    }
    // The message reaches the screen: the path without its query (which holds
    // raw Base ids) plus the status and error code.
    const error = new Error(`${method} ${pathname.split("?")[0]} → ${res.status}${code ? ` ${code}` : ""}`);
    error.status = res.status;
    error.detail = detail;
    throw error;
  }
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

export async function listBases() {
  const bases = await api("GET", "/api/v1/bases");
  return Array.isArray(bases) ? bases : [];
}

export async function listNodes() {
  const nodes = await api("GET", "/api/v1/nodes");
  return Array.isArray(nodes) ? nodes : [];
}

/**
 * This copy's own install: its Folder, and the Bases and Drive stamped as this
 * app's inside it (`metadata.appId` + `resourceKey`, written by the installer).
 *
 * Slugs cannot find it. A Template Center install names the Folder
 * `f-<uuid>`, prefixes its Base slugs with that, and renames a Drive whose slug
 * is taken (`kelly-insure-data-files-2`); a Space may also hold two installs.
 * The Folder is the parent of the running AirApp node when the host names it,
 * otherwise the only stamped install there is. `null` when neither applies —
 * the caller falls back to the declared slugs, as before.
 */
export async function resolveOwnInstall(appId, runningNodeId = null) {
  const flat = [];
  const stack = [...(await listNodes())];
  while (stack.length) {
    const node = stack.shift();
    flat.push(node);
    if (Array.isArray(node?.children)) stack.push(...node.children);
  }
  const owned = (node) => node?.metadata?.appId === appId;
  const roots = flat.filter((node) => node?.type === "folder" && owned(node) && node.metadata?.resourceKey === "app-root");
  const running = runningNodeId ? flat.find((node) => node?.id === runningNodeId) : null;
  const root = roots.find((node) => node.id === running?.parentId) || (roots.length === 1 ? roots[0] : null);
  if (!root) return null;
  const children = (root.children || []).filter(owned);
  return {
    folder: root,
    basesByKey: Object.fromEntries(
      children.filter((node) => node.type === "base" && node.baseId).map((node) => [node.metadata.resourceKey, node]),
    ),
    drive: children.find((node) => node.type === "drive") || null,
  };
}

export async function resolveBase(id = "", slug = "") {
  if (!id && !slug) return null;
  const bases = await listBases();
  return bases.find((base) => base.id === id || base.slug === slug) || null;
}

export async function resolveDrive(id = "", slug = "") {
  if (id) {
    try {
      return await api("GET", `/api/v1/nodes/${encodeURIComponent(id)}`);
    } catch {
      // Fall through to node-tree resolution for renamed or older Drive nodes.
    }
  }
  const nodes = await api("GET", "/api/v1/nodes");
  const stack = Array.isArray(nodes) ? [...nodes] : [];
  while (stack.length) {
    const node = stack.shift();
    if (node?.type === "drive" && (!slug || node.slug === slug || node.name === slug)) {
      try {
        return await api("GET", `/api/v1/nodes/${encodeURIComponent(node.id)}`);
      } catch {
        return { node, files: [] };
      }
    }
    if (Array.isArray(node?.children)) stack.push(...node.children);
  }
  return null;
}

export async function listDriveFiles(nodeId) {
  const detail = await api("GET", `/api/v1/nodes/${encodeURIComponent(nodeId)}`);
  return Array.isArray(detail?.files) ? detail.files : [];
}

// One page per user action. The first load reads page 1 of each Base; every
// further page is a visible "Load more" click that passes the cursor this
// call returned. Totals come from countRecords(), never from paging on.
export async function listRecordsPage(baseId, { limit = 50, cursor = "" } = {}) {
  const query = new URLSearchParams({ baseId, limit: String(Math.min(100, Math.max(1, limit))) });
  if (cursor) query.set("cursor", cursor);
  const page = await api("GET", `/api/v1/records?${query.toString()}`);
  const pageRecords = Array.isArray(page) ? page : Array.isArray(page?.records) ? page.records : [];
  return {
    records: pageRecords.filter((record) => !record.baseId || record.baseId === baseId),
    nextCursor: String(page?.nextCursor || ""),
  };
}

// An exact server-side COUNT for one Base. `null` when the call is denied or
// unavailable, so the UI shows "—" instead of a number it made up.
export async function countRecords(baseId) {
  try {
    const result = await api("GET", `/api/v1/records/count?${new URLSearchParams({ baseId }).toString()}`);
    return Number.isFinite(Number(result?.total)) ? Number(result.total) : null;
  } catch {
    return null;
  }
}

// One record named by the URL that is not on a loaded page.
export async function getRecord(recordId) {
  return api("GET", `/api/v1/records/get?${new URLSearchParams({ recordId }).toString()}`);
}
