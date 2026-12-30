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

export async function bindInstalledResources(client, config, { ownRootId = runningInstallRootId } = {}) {
  const tree = await client.nodes.list({ parentId: null, depth: 3 });
  const flatten = (nodes) => nodes.flatMap((node) => [node, ...flatten(node.children || [])]);
  const roots = ownInstallRoots(
    flatten(tree || []).filter((node) => node.type === 'folder' && node.metadata?.appId === config.appId && node.metadata?.resourceKey === 'app-root'),
    await ownRootId(client),
  );
  if (roots.length !== 1) throw new Error(`SETUP_CONFLICT: Expected one owned installation, found ${roots.length}.`);
  const folder = await client.nodes.get({ nodeId: roots[0].id, type: 'folder' });
  const bases = config.bases.map((base) => {
    const candidates = (folder.children || []).filter((node) => node.metadata?.appId === config.appId && node.metadata?.resourceKey === base.key);
    if (candidates.length !== 1 || candidates[0].type !== 'base' || !candidates[0].baseId) throw new Error(`SCHEMA_INCOMPLETE: Resource ${base.name} missing or ambiguous.`);
    return { ...base, slug: candidates[0].slug };
  });
  return { ...config, folder: { ...config.folder, nodeId: roots[0].id, slug: folder.node.slug }, bases };
}
