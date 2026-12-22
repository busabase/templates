import assert from 'node:assert/strict';
import { test } from 'node:test';
import { appConfig } from '../app/js/config.js';
import { bindInstalledResources } from '../app/js/resource-binding.js';

// Two Template Center installs in one Space: same stamps, generated slugs.
const install = (n) => ({
  id: `root-${n}`, type: 'folder', slug: `f-${n}`, metadata: { appId: appConfig.appId, resourceKey: 'app-root' },
  children: appConfig.bases.map((base) => ({ id: `${n}-${base.key}`, type: 'base', baseId: `bse-${n}-${base.key}`, slug: `f-${n}-${base.key}`, metadata: { appId: appConfig.appId, resourceKey: base.key } })),
});
const installs = [install(1), install(2)];
const client = { nodes: {
  list: async () => installs,
  get: async ({ nodeId }) => { const root = installs.find((node) => node.id === nodeId); return { node: root, children: root.children }; },
} };

test('with two installs, each copy binds to the Folder it runs from', async () => {
  for (const n of [1, 2]) {
    const bound = await bindInstalledResources(client, appConfig, { ownRootId: async () => `root-${n}` });
    assert.equal(bound.folder.slug, `f-${n}`);
    assert.deepEqual(bound.bases.map((base) => base.slug), appConfig.bases.map((base) => `f-${n}-${base.key}`));
  }
});

test('with two installs and no anchor from the host, it refuses to guess', async () => {
  for (const anchor of [null, 'some-other-folder']) {
    await assert.rejects(bindInstalledResources(client, appConfig, { ownRootId: async () => anchor }), /SETUP_CONFLICT: .* found 2/);
  }
});
