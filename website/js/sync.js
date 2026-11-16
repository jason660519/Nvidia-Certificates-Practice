// 雲端同步轉接層
// - 預設（SYNC.enabled=false）：純本機，進度存在瀏覽器 localStorage，各自裝置獨立。
// - 啟用 Supabase：填入 config.js 的 url / anonKey 後，自動跨裝置同步三人進度。
// 使用 Supabase REST（PostgREST）直接以 fetch 呼叫，無需額外載入第三方 JS。
import { SYNC } from './config.js';

let timer = null;
let statusCb = () => {};

function configured() {
  const s = SYNC.supabase;
  return SYNC.enabled && s && s.url && s.anonKey;
}

function headers() {
  const key = SYNC.supabase.anonKey;
  return {
    'apikey': key,
    'Authorization': `Bearer ${key}`,
    'Content-Type': 'application/json',
  };
}

export const Sync = {
  enabled: false,

  init(onStatus) {
    if (onStatus) statusCb = onStatus;
    this.enabled = configured();
    statusCb(this.enabled ? 'synced' : 'local');
    return this.enabled;
  },

  // 取回雲端狀態；無設定或查無資料時回傳 null
  async pull(userId) {
    if (!configured()) return null;
    const { url, anonKey, table } = SYNC.supabase;
    void anonKey;
    try {
      statusCb('syncing');
      const res = await fetch(
        `${url}/rest/v1/${table}?user_id=eq.${encodeURIComponent(userId)}&select=data`,
        { headers: headers() }
      );
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const rows = await res.json();
      statusCb('synced');
      return rows && rows.length ? rows[0].data : null;
    } catch (e) {
      console.warn('[sync] pull 失敗：', e.message);
      statusCb('error');
      return null;
    }
  },

  // 推送（debounce）。state 為完整狀態物件。
  push(userId, state) {
    if (!configured()) { statusCb('local'); return; }
    clearTimeout(timer);
    timer = setTimeout(() => this._pushNow(userId, state), SYNC.pushDebounceMs);
  },

  async _pushNow(userId, state) {
    const { url, anonKey, table } = SYNC.supabase;
    void anonKey;
    try {
      statusCb('syncing');
      const res = await fetch(`${url}/rest/v1/${table}`, {
        method: 'POST',
        headers: {
          ...headers(),
          'Prefer': 'resolution=merge-duplicates,return=minimal',
        },
        body: JSON.stringify([{
          user_id: userId,
          data: state,
          updated_at: new Date().toISOString(),
        }]),
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      statusCb('synced');
    } catch (e) {
      console.warn('[sync] push 失敗：', e.message);
      statusCb('error');
    }
  },
};
