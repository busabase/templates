import { detectAirAppRuntime } from "../vendor/busabase-airapp.js";

/**
 * The Folder THIS copy of the app was installed into: the parent of the
 * AirApp node the host says is running (`__airapp/runtime` → `nodeId`).
 *
 * One Space can hold several installs of this template — every Template
 * Center install is its own copy — and the ownership stamps alone cannot tell
 * them apart. `null` when the host does not say (a standalone run, an older
 * Busabase); the caller then keeps requiring a single stamped install.
 */
export async function runningInstallRootId(client) {
  if (typeof document === "undefined") return null;
  const { nodeId } = await detectAirAppRuntime();
  if (!nodeId) return null;
  try {
    const running = await client.nodes.get({ nodeId, type: "airapp" });
    return running?.node?.parentId || null;
  } catch {
    return null;
  }
}

/** Narrow the stamped installs to the one this app runs from, when it is among them. */
export const ownInstallRoots = (roots, ownRootId) => {
  const own = ownRootId ? roots.filter((node) => node.id === ownRootId) : [];
  return own.length === 1 ? own : roots;
};

const flatten = (nodes) =>
  nodes.flatMap((n) => [n, ...flatten(n.children || [])]);
export function bindOwnedFolder(tree, folder, config) {
  if (
    !folder ||
    folder.node?.metadata?.appId !== config.appId ||
    folder.node?.metadata?.resourceKey !== "app-root"
  )
    throw Error("SCHEMA_INCOMPLETE: app ownership missing");
  const siblings = folder.children || [];
  return {
    ...config,
    folder: {
      ...config.folder,
      nodeId: folder.node.id,
      slug: folder.node.slug,
    },
    bases: config.bases.map((b) => {
      const matches = siblings.filter(
        (n) =>
          n.type === "base" &&
          n.metadata?.appId === config.appId &&
          n.metadata?.resourceKey === b.key,
      );
      if (matches.length !== 1) throw Error("SCHEMA_INCOMPLETE: " + b.key);
      return { ...b, slug: matches[0].slug };
    }),
  };
}
/** @param {import('busabase-sdk').BusabaseClient} client */
export async function resolveOwnedConfig(
  client,
  config,
  { ownRootId = runningInstallRootId } = {},
) {
  const tree = await client.nodes.list({ parentId: null, depth: 3 });
  const stamped = flatten(tree || []).filter(
    (n) =>
      n.type === "folder" &&
      n.metadata?.appId === config.appId &&
      n.metadata?.resourceKey === "app-root",
  );
  const roots = ownInstallRoots(stamped, await ownRootId(client));
  if (roots.length !== 1)
    throw Error(
      roots.length
        ? "SETUP_CONFLICT: multiple installations; select one installation"
        : "SCHEMA_INCOMPLETE: installed Folder missing",
    );
  const folder = await client.nodes.get({
    nodeId: roots[0].id,
    type: "folder",
  });
  return bindOwnedFolder(tree, folder, config);
}
