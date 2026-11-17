import { enLabel } from './bilingual.js';

// 介面語系（i18n）
// 兩種模式：
//   en   → 介面英文、題目與詞彙只顯示英文
//   both → 介面中文、題目與詞彙中英對照
// 字典格式：key: [英文, 中文]
const DICT = {
  // 品牌 / 通用
  app_title: ['NVIDIA Certification Practice & Review', 'NVIDIA 認證練習與複習'],
  app_short: ['NCP Practice', 'NCP 練習'],
  loading: ['Loading…', '載入中…'],
  loading_stats: ['Crunching numbers…', '統計中…'],
  load_failed: ['Failed to load', '載入失敗'],
  load_failed_hint: [
    'Make sure the data files (website/data/) exist and that you opened the site over http(s) (file:// cannot load JSON).',
    '請確認資料檔（website/data/）是否存在，且您是透過 http(s) 開啟網站（file:// 無法載入 JSON）。',
  ],
  footer_source: ['Source: Nvidia Certificates', '資料來源：Nvidia Certificates'],

  // 導覽
  nav_home: ['Home', '首頁'],
  nav_flashcards: ['Flashcards', '詞彙卡'],
  nav_quiz: ['Quiz', '單元測驗'],
  nav_glossary: ['Glossary', '詞彙庫'],
  nav_review: ['Review', '複習中心'],
  nav_dashboard: ['Progress', '進度'],
  logout: ['Log out', '登出'],
  mode_en: ['English', '純英文'],
  mode_both: ['English + 中文', '中英對照'],

  // 同步狀態
  sync_local: ['Saved locally', '本機儲存'],
  sync_syncing: ['Syncing…', '同步中…'],
  sync_synced: ['Synced', '已同步'],
  sync_error: ['Sync failed', '同步失敗'],

  // 登入
  login_prompt: ['Choose or enter your account to load your personal progress', '請選擇或輸入您的帳號以載入個人學習進度'],
  login_user: ['Username', '帳號'],
  login_user_ph: ['e.g. dad / son1 / son2', '例如 dad / son1 / son2'],
  login_pass: ['Password', '密碼'],
  login_pass_ph: ['Enter your password', '請輸入密碼'],
  login_submit: ['Sign in', '登入'],
  login_quick: ['Quick sign-in:', '快速登入：'],
  login_forgot: [
    'Forgot your password? Edit the default accounts in <code>js/config.js</code>.',
    '忘記密碼？請開啟 <code>js/config.js</code> 修改預設帳號密碼。',
  ],
  login_welcome: ['Welcome, {name}', '登入成功，歡迎 {name}'],
  login_failed: ['Incorrect username or password', '帳號或密碼錯誤'],

  // 首頁
  home_hi: ['Hi, {name} 👋', '嗨，{name} 👋'],
  home_which: ['Which track would you like to practice today?', '今天想練哪個單元？'],
  home_total_q: ['Total questions', '題庫總題數'],
  home_max_quiz: ['Longest quiz', '單次最大題數'],
  home_to_review: ['To review', '待複習錯題'],
  home_favorites: ['Favorites', '收藏題數'],
  home_n_questions: ['{n} questions', '{n} 題'],
  home_n_terms: ['{n} terms', '{n} 詞彙'],
  home_n_sections: ['{n} sections', '{n} 章節'],
  home_start_quiz: ['Start quiz', '開始測驗'],
  home_flashcards: ['Flashcards', '詞彙卡'],
  home_recent: ['Recent quizzes', '最近測驗'],
  home_no_recent: ['No quiz history yet — give it a try!', '尚無測驗紀錄，快去試一題吧！'],
  home_random_quiz: ['Random quiz', '隨機抽題測驗'],
  home_go_review: ['Review center', '前往複習中心'],
  home_view_progress: ['View progress', '查看進度'],

  // 詞彙卡
  fc_title: ['Vocabulary Flashcards', '專業詞彙 Flashcards'],
  fc_track: ['Track', '單元'],
  fc_all_tracks: ['All tracks', '全部單元'],
  fc_section: ['Section', '章節'],
  fc_all_sections: ['All sections', '全部章節'],
  fc_scope: ['Scope', '範圍'],
  fc_scope_all: ['All terms', '全部詞彙'],
  fc_scope_due: ['Due / weak only', '只練到期／未熟'],
  fc_scope_new: ['New only', '只練沒看過的'],
  fc_start: ['Start', '開始練習'],
  fc_shuffle: ['Shuffle', '隨機排序'],
  fc_count: ['{n} cards', '共 {n} 張'],
  fc_scope_fav: ['Starred', '已收藏'],
  fc_done: ['Round complete', '本輪完成'],
  fc_done_sum: [
    '{total} cards practiced — {known} remembered, {missed} missed',
    '共練習 {total} 張：記得 {known}、不記得 {missed}',
  ],
  fc_again: ['New round', '再練一輪'],
  fc_view_progress: ['View progress', '看進度'],
  fc_total: ['Total', '總數'],
  fc_review_missed: ['Practice missed ({n})', '重練不記得的（{n}）'],
  fc_progress: ['{i} / {total}', '{i} / {total}'],
  fc_mastery: ['Mastery {n}/5', '熟練度 {n}/5'],
  fc_new_card: ['New', '新詞'],
  fc_tap: ['Click or press Space to flip', '點卡片或按空白鍵翻面'],
  fc_forgot: ['Missed', '不記得'],
  fc_flip: ['Flip', '翻面'],
  fc_known: ['Got it', '記得'],
  fc_star: ['Star', '收藏'],
  fc_starred: ['Starred', '已收藏'],
  fc_shuffle_on: ['Shuffled', '已隨機'],
  fc_hint: [
    'Missed cards come back sooner; Got it pushes the next review further out. Underlined words open a definition.',
    '不記得的卡會較快再出現；記得會延長下次複習間隔。有底線的詞可點開解釋。',
  ],
  fc_empty: ['No flashcards for this filter', '此條件下沒有詞彙'],
  fc_none: ['No flashcards match these filters.', '此條件下沒有詞彙。'],
  fc_no_meaning: ['(No explanation available for this term)', '（此詞彙無解釋內容）'],
  fc_note_label: ['Note', '備註'],
  fc_meaning_zh: ['中文解釋', '中文解釋'],

  // 詞彙小卡
  gl_supplement: ['Supplementary glossary', '補充詞彙'],
  gl_close: ['Close', '關閉'],
  gl_official: ['Official docs', '官方文件'],
  gl_search_docs: ['Search NVIDIA docs', '搜尋 NVIDIA 文件'],
  gl_open: ['Open in glossary', '在詞彙庫開啟'],
  gl_title: ['Glossary', '專業詞彙庫'],
  gl_search_ph: ['Search terms, e.g. PDU, NVLink, KV cache', '搜尋詞彙，例如 PDU、NVLink、KV cache'],
  gl_all: ['All', '全部'],
  gl_sheet_only: ['Exam terms', '考試詞彙'],
  gl_extra_only: ['Supplementary', '補充詞彙'],
  gl_count: ['{n} terms', '共 {n} 個詞彙'],
  gl_none: ['No terms match your search.', '找不到符合的詞彙。'],
  gl_copy: ['Copy link', '複製連結'],
  gl_copied: ['Link copied', '已複製連結'],
  gl_lookup: ['Look up', '查詢'],
  gl_missing_title: ['Not in the glossary yet', '詞彙庫還沒有的詞'],
  gl_missing_hint: [
    'Words you looked up that had no entry. Copy the list and add them to the Glossary tab of the Google Sheet.',
    '你查過、但字典還沒有的詞。可複製清單，補進 Google Sheet 的 Glossary 工作表。',
  ],
  gl_copy_list: ['Copy list', '複製清單'],
  gl_list_copied: ['List copied', '已複製清單'],
  gl_remove: ['Remove', '移除'],

  // 測驗設定
  quiz_title: ['Unit Quiz', '單元測驗'],
  quiz_track: ['Track', '單元'],
  quiz_bank: ['Question bank', '題庫'],
  quiz_range: ['Range', '範圍'],
  quiz_count: ['Questions', '題數'],
  quiz_n_q: ['{n} questions', '{n} 題'],
  quiz_all: ['All', '全部'],
  quiz_start: ['Start quiz', '開始測驗'],
  quiz_available: ['{n} questions available', '可用題數：{n}'],
  quiz_whole_bank: ['Whole bank (mixed random)', '整個題庫（隨機混合）'],
  quiz_no_questions: ['No questions in this range', '此範圍沒有題目'],
  quiz_mixed: ['Mixed random', '隨機混合'],
  quiz_retry: ['Try again', '再測一次'],
  quiz_step_track: ['Track', '單元'],
  quiz_step_bank: ['Question bank', '題庫'],
  quiz_step_scope: ['Questions from', '出題範圍'],
  quiz_step_count: ['Length', '題數'],
  quiz_domain: ['Domain', '主題'],
  quiz_all_domains: ['All domains', '全部主題'],
  quiz_random_scope: ['All tests', '全部測驗'],
  quiz_random_desc: ['Random mix', '隨機混合'],
  quiz_n_short: ['{n} q', '{n} 題'],
  quiz_summary: ['{n} questions', '共 {n} 題'],
  quiz_grp_core: ['Curated set', '精選題組'],
  quiz_grp_bulk: ['Large practice pool', '大量練習題組'],
  quiz_grp_std: ['Full question bank', '完整題庫'],
  quiz_n_tests: ['{n} tests', '{n} 份測驗'],

  // 作答
  q_of: ['Question {i} of {total}', '第 {i} / {total} 題'],
  q_single: ['Single choice', '單選題'],
  q_multi: ['Multiple choice', '複選題'],
  q_submit: ['Submit answer', '送出作答'],
  q_saved: ['★ Saved', '★ 已收藏'],
  q_save: ['☆ Save', '☆ 收藏本題'],
  q_end: ['End', '結束'],
  q_confirm_end: ['End this session?', '確定結束本次練習？'],
  q_pick_first: ['Pick an answer first', '請先選擇答案'],
  q_correct: ['✅ Correct', '✅ 答對了'],
  q_wrong: ['❌ Incorrect', '❌ 答錯了'],
  q_answer_is: ['Correct answer:', '正確答案：'],
  q_your_answer: ['your answer:', '你的作答：'],
  q_explanation: ['Explanation', '整體解析'],
  q_option_analysis: ['Option analysis', '逐選項說明'],
  q_evidence: ['Evidence / key points', '官方佐證／核心考點'],
  q_key_insight: ['Key insight', '破題關鍵'],
  q_source: ['Official source', '官方出處'],
  q_source_plain: ['Source', '出處'],
  q_next: ['Next →', '下一題 →'],
  q_see_results: ['See results', '看結果'],
  q_results: ['Results', '練習結果'],
  q_rate: ['Score', '答對率'],
  q_n_correct: ['Correct', '答對'],
  q_n_wrong: ['Incorrect', '答錯'],
  q_retry: ['Practice again', '再練一次'],
  q_back_home: ['Home', '回首頁'],
  q_wrong_list: ['Incorrect answers', '答錯題目'],
  q_all_correct: ['All correct — impressive!', '全部答對，太強了！'],
  q_none_answered: ['No questions answered yet.', '尚未作答任何題目。'],
  q_select_n: ['Select {n}', '請選 {n} 項'],
  q_select_one: ['Select one', '單選'],
  q_prev: ['Previous', '上一題'],
  q_confirm_end_btn: ['Click again to end', '再按一次結束'],
  q_key_hint: ['A–F select · Enter submit · → next · ← previous', 'A–F 選答 · Enter 送出 · → 下一題 · ← 上一題'],
  q_key_phrase: ['Key phrase', '破題關鍵字'],
  q_distractors: ['Why the other options fail', '其他選項為何不對'],
  q_only_when: ['Only fits when: ', '僅適用於：'],
  q_zh_details: ['中文解析', '中文解析'],
  q_by_domain: ['By domain', '各主題答對率'],
  q_retry_wrong: ['Retry incorrect ({n})', '重練答錯的（{n}）'],
  q_new_quiz: ['New quiz', '新測驗'],
  q_your_pick: ['Your answer', '你的答案'],
  q_answer_label: ['Answer', '正確答案'],
  q_correct_plain: ['Correct', '答對了'],
  q_wrong_plain: ['Incorrect', '答錯了'],
  q_review_label: ['Retry incorrect', '重練答錯題'],

  // 複習中心
  rv_title: ['Review Center', '複習中心'],
  rv_tab_wrong: ['Wrong answers', '錯題本'],
  rv_tab_fav: ['Favorites', '收藏題'],
  rv_no_wrong: ['No wrong answers yet — keep it up!', '目前沒有錯題，繼續保持！'],
  rv_no_fav: ['No favorites yet. Tap “☆ Save” while answering.', '目前沒有收藏題。作答時可按「☆ 收藏本題」。'],
  rv_missed_n: ['missed {n}×', '錯 {n} 次'],
  rv_duplicate: ['duplicate', '重複'],
  rv_remove_mastered: ['Mastered, remove', '已會了，移除'],
  rv_unfavorite: ['Remove favorite', '取消收藏'],
  rv_start: ['Review ({n})', '開始複習（{n} 題）'],
  rv_clear_all: ['Clear all', '清空全部'],
  rv_list_wrong: ['Wrong answers ({n})', '錯題清單（{n}）'],
  rv_list_fav: ['Favorites ({n})', '收藏清單（{n}）'],
  rv_only_300: ['Showing the first 300 only', '僅顯示前 300 題'],
  rv_confirm_clear: ['Clear {label}? This cannot be undone.', '確定要清空{label}嗎？此動作無法復原。'],
  rv_cleared: ['Cleared', '已清空'],
  rv_label_wrong: ['the wrong-answer book', '錯題本'],
  rv_label_fav: ['favorites', '收藏題'],
  rv_label_wrong_review: ['Wrong-answer review', '錯題複習'],
  rv_label_fav_practice: ['Favorites practice', '收藏題練習'],

  // 進度
  db_title: ['Progress', '學習進度'],
  db_quizzes: ['Quizzes taken', '測驗次數'],
  db_answered: ['Questions answered', '累計作答題數'],
  db_overall: ['Overall score', '整體答對率'],
  db_by_track: ['Performance by track', '各單元表現'],
  db_not_attempted: ['Not attempted', '尚未測驗'],
  db_weak: ['Weak areas — top 10', '弱點主題 Top 10'],
  db_uncategorized: ['Uncategorized', '未分類'],
  db_no_wrong: ['No wrong answers right now. Nice!', '目前沒有錯題，讚！'],
  db_vocab: ['Vocabulary mastery', '詞彙熟練度'],
  db_vocab_seen: ['Practiced {seen} / {total} terms', '已練習 {seen} / {total} 個詞彙'],
  db_box: ['Box {i}', '第 {i} 盒'],
  db_box_weak: ['needs work', '需加強'],
  db_box_due: ['review in {n} days', '{n} 天後複習'],
  db_recent: ['Recent quizzes', '最近測驗紀錄'],
  db_th_range: ['Scope', '範圍'],
  db_th_score: ['Score', '得分'],
  db_th_rate: ['Rate', '答對率'],
  db_th_date: ['Date', '日期'],
  db_no_records: ['No records', '尚無紀錄'],
  db_manage: ['Data management', '資料管理'],
  db_signed_in: ['Signed in as {name} ({user})', '目前登入：{name}（{user}）'],
  db_reset: ['Reset all my progress', '重設我的所有進度'],
  db_reset_confirm: [
    'Clear all your quiz records, wrong answers and vocabulary progress? This cannot be undone.',
    '確定要清除您的所有測驗紀錄、錯題與詞彙進度？此動作無法復原。',
  ],
  db_reset_done: ['Progress reset', '已重設進度'],
  db_cloud_loaded: ['Loaded progress from the cloud', '已載入雲端進度'],
};

let lang = 'en'; // 'en' | 'zh'

export const I18N = {
  setMode(mode) { lang = mode === 'en' ? 'en' : 'zh'; return lang; },
  get lang() { return lang; },
  isEn() { return lang === 'en'; },
  // 是否顯示中文內容
  showZh() { return lang !== 'en'; },
  t(key, vars) {
    const entry = DICT[key];
    let s = entry ? (lang === 'en' ? entry[0] : entry[1]) : key;
    if (vars) {
      for (const k of Object.keys(vars)) s = s.replaceAll(`{${k}}`, vars[k]);
    }
    return s;
  },
};

export const t = (key, vars) => I18N.t(key, vars);

// 依目前語系取得使用者顯示名稱
export function userLabel(user) {
  if (!user) return '';
  return I18N.isEn() ? (user.nameEn || user.name) : user.name;
}

// 題庫分組名稱（資料來源為中文）
const GROUP_EN = {
  標準版: 'Standard',
  精選版: 'Selected',
  大量版: 'Bulk',
};

// 分組顯示名稱：英文模式下改用英文；中文模式維持原樣
export function groupLabel(label) {
  if (!I18N.isEn()) return label;
  return GROUP_EN[label] || label;
}

// 章節名稱：資料格式為「1.0 中文 (English)」
// 英文模式僅顯示編號與英文；中文模式維持原樣
export function sectionLabel(label) {
  if (!I18N.isEn() || !label) return label || '';
  return enLabel(label);
}
