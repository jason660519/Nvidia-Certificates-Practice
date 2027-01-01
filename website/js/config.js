// 全站設定。所有可調整項目集中於此，方便日後修改。

export const APP = {
  title: 'NVIDIA 認證練習與複習',
  titleEn: 'NVIDIA Certification Practice & Review',
  shortTitle: 'NCP 練習',
  version: '1.0.0',
  // 資料目錄（相對於網站根目錄）
  dataBase: 'data/',
};

// 三個固定帳號（系統預先建立，不需 Email 驗證）。
// 注意：本站為純靜態網站（GitHub Pages），帳號僅用於「區分三人各自的學習進度」，
//       並非高強度安全機制。請務必修改下方預設密碼後再上線。
export const ACCOUNTS = [
  { id: 'dad', name: '爸爸', nameEn: 'Dad', username: 'dad', password: 'nvidia-dad' },
  {
    id: 'danny',
    name: 'Danny',
    nameEn: 'Danny',
    username: 'danny',
    password: 'nvidia-son1',
    legacyIds: ['son1'],
    legacyUsernames: ['son1'],
  },
  {
    id: 'ivan',
    name: 'Ivan',
    nameEn: 'Ivan',
    username: 'ivan',
    password: 'nvidia-son2',
    legacyIds: ['son2'],
    legacyUsernames: ['son2'],
  },
];

export function accountMatchesUsername(account, username) {
  const typed = String(username || '').trim();
  if (!typed) return false;
  if (account.username === typed) return true;
  return (account.legacyUsernames || []).includes(typed);
}

export function findAccountById(id) {
  if (!id) return null;
  return ACCOUNTS.find((account) => account.id === id || (account.legacyIds || []).includes(id)) || null;
}

export function findAccountByCredentials(username, password) {
  return ACCOUNTS.find((account) => accountMatchesUsername(account, username) && account.password === password) || null;
}

// 雲端同步設定（選填）。
// 保持 enabled=false 時：進度只存在瀏覽器本機（localStorage），三人各自裝置獨立。
// 待您建立免費 Supabase 專案後，填入 url / anonKey 並把 enabled 改為 true，
// 即可啟用三人跨裝置共用同步（做法詳見 README.md）。
export const SYNC = {
  enabled: false,
  provider: 'supabase',
  supabase: {
    url: '',       // 例：https://abcdefgh.supabase.co
    anonKey: '',   // Supabase 專案的 anon public key
    table: 'ncp_states',
  },
  // 自動同步：本機有變更時，延遲多久（毫秒）後上傳雲端
  pushDebounceMs: 1500,
};

// Leitner 間隔盒（單位：天）。用於 Flashcards 排程。
export const LEITNER_DAYS = [0, 1, 2, 4, 7, 15];

export const LOCALE = {
  // 預設顯示模式：en（純英文，介面與內容皆英文）| both（中英對照，介面中文）
  default: 'en',
  // 允許的模式（順序即下拉選單順序）
  modes: ['en', 'both'],
};
