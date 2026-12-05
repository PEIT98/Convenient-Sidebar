// Keep the existing local storage API as a fast cache while Edge syncs portable configuration.
const SIDEBAR_SYNC_META = 'sidebar-sync-meta-v1';
const SIDEBAR_SYNC_CHUNK = 'sidebar-sync-chunk-v1-';
const SIDEBAR_SYNC_STATUS = 'sidebarSyncStatus';
const SIDEBAR_SYNC_KEYS = ['settings', 'shortcuts', 'panelDisplayMode', 'floatingWidth'];
const SIDEBAR_SYNC_MAX_BYTES = 45 * 1024; // Leave room for the previous revision during replacement.
const SIDEBAR_SYNC_CHUNK_BYTES = 7000; // sync storage limits each individual item to 8 KB.

let sidebarSyncReady = false;
let sidebarSyncDirty = false;
let sidebarSyncWriting = false;
let sidebarSyncRevision = '';
let sidebarSyncPayload = '';
let sidebarSyncWriteTimer = 0;
let sidebarSyncPullTimer = 0;

function portableSidebarConfig(local) {
  const settings = { ...(local.settings || {}) };
  // Uploaded images and downloaded favicons can be hundreds of KB.
  // Keep them locally; the destination can fetch its own site favicons.
  delete settings.iconCustomUrl;

  return {
    settings,
    shortcuts: (Array.isArray(local.shortcuts) ? local.shortcuts : []).map((item) => ({
      ...item,
      iconUrl: typeof item.iconUrl === 'string' && /^https?:\/\//i.test(item.iconUrl)
        ? item.iconUrl : '',
    })),
    panelDisplayMode: local.panelDisplayMode === 'floating' ? 'floating' : 'docked',
    floatingWidth: Number.isFinite(local.floatingWidth) ? local.floatingWidth : 420,
  };
}

function splitSidebarSyncPayload(payload) {
  const encoder = new TextEncoder();
  if (encoder.encode(payload).length > SIDEBAR_SYNC_MAX_BYTES) {
    throw new Error('快捷访问过多，超过浏览器同步容量；数据仍保存在本机，可从设置页导出 JSON 备份。');
  }

  const chunks = [];
  let part = '';
  let bytes = 0;
  for (const character of payload) {
    const size = encoder.encode(character).length;
    if (bytes + size > SIDEBAR_SYNC_CHUNK_BYTES) {
      chunks.push(part);
      part = '';
      bytes = 0;
    }
    part += character;
    bytes += size;
  }
  if (part || !chunks.length) chunks.push(part);
  return chunks;
}

async function setSidebarSyncStatus(ok, message) {
  await chrome.storage.local.set({
    [SIDEBAR_SYNC_STATUS]: { ok, message, updatedAt: Date.now() },
  });
}

async function applySidebarSyncConfig(remote) {
  if (!remote || typeof remote !== 'object' || !Array.isArray(remote.shortcuts) ||
      !remote.settings || typeof remote.settings !== 'object') {
    throw new Error('同步配置格式无效');
  }

  const local = await chrome.storage.local.get(SIDEBAR_SYNC_KEYS);
  const localShortcuts = new Map(
    (Array.isArray(local.shortcuts) ? local.shortcuts : []).map((item) => [item.id, item])
  );
  const shortcuts = remote.shortcuts.map((item) => {
    const previous = localShortcuts.get(item.id);
    const localIcon = previous?.url === item.url ? previous.iconUrl : '';
    return { ...item, iconUrl: item.iconUrl || localIcon || '' };
  });
  const settings = {
    ...remote.settings,
    iconCustomUrl: local.settings?.iconCustomUrl || '',
  };
  const next = {
    settings,
    shortcuts,
    panelDisplayMode: remote.panelDisplayMode,
    floatingWidth: remote.floatingWidth,
  };
  const changed = Object.fromEntries(SIDEBAR_SYNC_KEYS
    .filter((key) => JSON.stringify(local[key]) !== JSON.stringify(next[key]))
    .map((key) => [key, next[key]]));
  if (Object.keys(changed).length) await chrome.storage.local.set(changed);
}

async function pullSidebarSyncConfig() {
  if (sidebarSyncReady && (sidebarSyncDirty || sidebarSyncWriting)) return;
  const { [SIDEBAR_SYNC_META]: meta } = await chrome.storage.sync.get(SIDEBAR_SYNC_META);
  if (!meta || meta.revision === sidebarSyncRevision) return;
  if (!Number.isInteger(meta.count) || meta.count < 1 || meta.count > 20 ||
      !Number.isInteger(meta.length) || meta.length < 1 ||
      typeof meta.revision !== 'string') {
    throw new Error('同步目录格式无效');
  }
  const names = Array.from({ length: meta.count },
    (_, index) => `${SIDEBAR_SYNC_CHUNK}${meta.revision}-${index}`);
  const values = await chrome.storage.sync.get(names);
  if (names.some((name) => typeof values[name] !== 'string')) {
    throw new Error('同步数据尚未传输完整，稍后自动重试');
  }
  const payload = names.map((name) => values[name]).join('');
  if (payload.length !== meta.length) throw new Error('同步数据尚未传输完整，稍后自动重试');
  const config = JSON.parse(payload);
  await applySidebarSyncConfig(config);
  sidebarSyncPayload = JSON.stringify(config);
  sidebarSyncRevision = meta.revision;
  sidebarSyncReady = true;
  await setSidebarSyncStatus(true, '已读取浏览器同步配置');
}

async function pushSidebarSyncConfig() {
  if (!sidebarSyncReady || sidebarSyncWriting) return;
  sidebarSyncWriting = true;
  sidebarSyncDirty = false;
  try {
    const local = await chrome.storage.local.get(SIDEBAR_SYNC_KEYS);
    const payload = JSON.stringify(portableSidebarConfig(local));
    if (payload === sidebarSyncPayload) return;

    const chunks = splitSidebarSyncPayload(payload);
    const { [SIDEBAR_SYNC_META]: previous } = await chrome.storage.sync.get(SIDEBAR_SYNC_META);
    const revision = `${Date.now()}-${crypto.randomUUID()}`;
    const values = Object.fromEntries(chunks.map((chunk, index) =>
      [`${SIDEBAR_SYNC_CHUNK}${revision}-${index}`, chunk]));
    await chrome.storage.sync.set(values);
    await chrome.storage.sync.set({
      [SIDEBAR_SYNC_META]: { revision, count: chunks.length, length: payload.length },
    });
    sidebarSyncRevision = revision;
    sidebarSyncPayload = payload;
    await setSidebarSyncStatus(true, '已写入浏览器同步存储');

    if (previous?.revision && Number.isInteger(previous.count)) {
      const oldNames = Array.from({ length: previous.count },
        (_, index) => `${SIDEBAR_SYNC_CHUNK}${previous.revision}-${index}`);
      await chrome.storage.sync.remove(oldNames).catch(() => {});
    }
  } catch (error) {
    console.warn('[便捷边栏] 配置同步失败:', error);
    await setSidebarSyncStatus(false, String(error.message || error));
  } finally {
    sidebarSyncWriting = false;
    if (sidebarSyncDirty) scheduleSidebarSyncWrite();
  }
}

function scheduleSidebarSyncWrite() {
  if (!sidebarSyncReady) return;
  clearTimeout(sidebarSyncWriteTimer);
  sidebarSyncWriteTimer = setTimeout(() => void pushSidebarSyncConfig(), 600);
}

function scheduleSidebarSyncPull() {
  clearTimeout(sidebarSyncPullTimer);
  sidebarSyncPullTimer = setTimeout(() => {
    pullSidebarSyncConfig().catch(async (error) => {
      console.warn('[便捷边栏] 读取同步配置失败:', error);
      await setSidebarSyncStatus(false, String(error.message || error));
    });
  }, 350);
}

function startSidebarConfigSync() {
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && SIDEBAR_SYNC_KEYS.some((key) => key in changes)) {
      sidebarSyncDirty = true;
      scheduleSidebarSyncWrite();
    } else if (area === 'sync' &&
               Object.keys(changes).some((key) =>
                 key === SIDEBAR_SYNC_META || key.startsWith(SIDEBAR_SYNC_CHUNK))) {
      scheduleSidebarSyncPull();
    }
  });

  (async () => {
    try {
      const { [SIDEBAR_SYNC_META]: meta } = await chrome.storage.sync.get(SIDEBAR_SYNC_META);
      if (meta) {
        await pullSidebarSyncConfig();
      } else {
        sidebarSyncReady = true;
        await pushSidebarSyncConfig();
      }
      if (sidebarSyncDirty) scheduleSidebarSyncWrite();
    } catch (error) {
      console.warn('[便捷边栏] 初始化配置同步失败:', error);
      await setSidebarSyncStatus(false, String(error.message || error));
    }
  })();
}
