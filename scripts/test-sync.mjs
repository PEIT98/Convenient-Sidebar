import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import vm from 'node:vm';

const script = readFileSync(new URL('../extension/js/sync-storage.js', import.meta.url), 'utf8');
const manifest = JSON.parse(readFileSync(new URL('../extension/manifest.json', import.meta.url), 'utf8'));
const shared = { values: {}, clients: [] };

function makeClient(initial = {}) {
  const local = structuredClone(initial);
  const listeners = [];
  const emit = (changes, area) => listeners.forEach((listener) => listener(changes, area));
  shared.clients.push((changes) => emit(changes, 'sync'));
  function area(values, name) {
    return {
      async get(keys) {
        const names = typeof keys === 'string' ? [keys] : Array.isArray(keys) ? keys : Object.keys(values);
        return Object.fromEntries(names.filter((key) => key in values).map((key) => [key, structuredClone(values[key])]));
      },
      async set(next) {
        const changes = {};
        for (const [key, value] of Object.entries(next)) {
          changes[key] = { oldValue: values[key], newValue: structuredClone(value) };
          values[key] = structuredClone(value);
        }
        if (name === 'sync') shared.clients.forEach((listener) => listener(changes));
        else emit(changes, 'local');
      },
      async remove(names) {
        const changes = {};
        for (const key of names) {
          if (key in values) {
            changes[key] = { oldValue: values[key], newValue: undefined };
            delete values[key];
          }
        }
        if (name === 'sync') shared.clients.forEach((listener) => listener(changes));
        else emit(changes, 'local');
      },
    };
  }
  const context = {
    chrome: { storage: {
      local: area(local, 'local'),
      sync: area(shared.values, 'sync'),
      onChanged: { addListener: (listener) => listeners.push(listener) },
    } },
    TextEncoder, crypto: { randomUUID }, setTimeout, clearTimeout, console,
  };
  vm.createContext(context);
  vm.runInContext(script, context);
  context.startSidebarConfigSync();
  return { local, chrome: context.chrome };
}

async function until(condition, message) {
  const deadline = Date.now() + 5000;
  while (!condition()) {
    if (Date.now() > deadline) throw new Error(message);
    await new Promise((resolve) => setTimeout(resolve, 30));
  }
}

assert.equal(manifest.version, '1.1.0');
assert.ok(manifest.key?.length > 300);

const first = makeClient({
  settings: { searchEngine: 'bing', iconTheme: 'custom', iconCustomUrl: 'data:image/png;base64,LOCAL' },
  shortcuts: [{ id: 'one', title: 'Example', url: 'https://example.com/', order: 0,
    iconUrl: 'data:image/png;base64,LOCAL' }],
  panelDisplayMode: 'floating',
  floatingWidth: 360,
});
await until(() => shared.values['sidebar-sync-meta-v1'], 'first device did not write sync data');
const meta = shared.values['sidebar-sync-meta-v1'];
const payload = JSON.parse(Array.from({ length: meta.count }, (_, i) =>
  shared.values[`sidebar-sync-chunk-v1-${meta.revision}-${i}`]).join(''));
assert.equal(payload.settings.iconCustomUrl, undefined);
assert.equal(payload.shortcuts[0].iconUrl, '');

const second = makeClient();
await until(() => second.local.shortcuts?.[0]?.url === 'https://example.com/',
  'second device did not receive shortcuts');
assert.equal(second.local.settings.searchEngine, 'bing');
assert.equal(second.local.settings.iconCustomUrl, '');
assert.equal(second.local.panelDisplayMode, 'floating');
assert.equal(second.local.floatingWidth, 360);

await second.chrome.storage.local.set({
  settings: { ...second.local.settings, searchEngine: 'baidu' },
});
await until(() => first.local.settings?.searchEngine === 'baidu',
  'changes from the second device did not reach the first');
assert.equal(first.local.settings.iconCustomUrl, 'data:image/png;base64,LOCAL');
assert.equal(first.local.shortcuts[0].iconUrl, 'data:image/png;base64,LOCAL');

const chunked = Array.from({ length: 90 }, (_, i) => ({
  id: String(i), title: `网站🧭 ${i}`,
  url: `https://example.com/bookmark/${i}/${'a'.repeat(55)}`, order: i,
}));
await first.chrome.storage.local.set({ shortcuts: chunked });
await until(() => second.local.shortcuts?.length === 90,
  'chunked Unicode shortcuts did not reach the other device');
assert.ok(shared.values['sidebar-sync-meta-v1'].count > 1);
assert.equal(second.local.shortcuts[89].title, '网站🧭 89');

const many = Array.from({ length: 500 }, (_, i) => ({
  id: String(i), title: `Bookmark ${i}`,
  url: `https://example.com/${i}/${'a'.repeat(110)}`, order: i,
}));
await first.chrome.storage.local.set({ shortcuts: many });
await until(() => first.local.sidebarSyncStatus?.ok === false,
  'oversized payload did not show a sync error');
assert.equal(first.local.shortcuts.length, 500);
console.log('PASS: fixed key, migration, cross-device updates, local icon preservation and quota errors');
