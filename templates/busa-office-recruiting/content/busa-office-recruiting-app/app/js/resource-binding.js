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

export function flattenNodes(nodes) {
  return nodes.flatMap((node) => [node, ...flattenNodes(node.children || [])]);
}

export function bindOwnedFolder(tree, folder, config, ownRootId = null) {
  const stamped = flattenNodes(tree).filter(
    (node) =>
      node.type === "folder" &&
      node.metadata?.appId === config.appId &&
      node.metadata?.resourceKey === "app-root",
  );
  const roots = ownInstallRoots(stamped, ownRootId);
  if (roots.length !== 1)
    throw new Error("SETUP_CONFLICT: expected exactly one installed app root");
  const root = roots[0];
  if (folder.node?.id !== root.id)
    throw new Error("SETUP_CONFLICT: folder identity changed");
  const bases = config.bases.map((base) => {
    const matches = (folder.children || []).filter(
      (node) =>
        node.type === "base" &&
        node.metadata?.appId === config.appId &&
        node.metadata?.resourceKey === base.key &&
        node.baseId,
    );
    if (matches.length !== 1)
      throw new Error(
        "SCHEMA_INCOMPLETE: missing or ambiguous owned resource " + base.key,
      );
    return { ...base, slug: matches[0].slug };
  });
  return {
    ...config,
    folder: { ...config.folder, nodeId: root.id, slug: root.slug },
    bases,
  };
}

/** @param {import('busabase-sdk').BusabaseClient} client */
export async function resolveOwnedConfig(
  client,
  config,
  { ownRootId: findOwnRootId = runningInstallRootId } = {},
) {
  const tree = await client.nodes.list({ parentId: null, depth: 3 });
  const ownRootId = await findOwnRootId(client);
  const stamped = flattenNodes(tree || []).filter(
    (node) =>
      node.type === "folder" &&
      node.metadata?.appId === config.appId &&
      node.metadata?.resourceKey === "app-root",
  );
  const roots = ownInstallRoots(stamped, ownRootId);
  if (roots.length !== 1)
    throw new Error("SETUP_CONFLICT: expected exactly one installed app root");
  const folder = await client.nodes.get({
    nodeId: roots[0].id,
    type: "folder",
  });
  return bindOwnedFolder(tree, folder, config, ownRootId);
}
