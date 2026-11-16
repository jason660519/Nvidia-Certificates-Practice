// 通用 UI 工具：建立元素、HTML 轉義、Toast
export function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

export function el(html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}

export function qs(sel, root = document) { return root.querySelector(sel); }
export function qsa(sel, root = document) { return Array.from(root.querySelectorAll(sel)); }

let toastTimer = null;
export function toast(msg) {
  const t = document.getElementById('toast');
  if (!t) return;
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
}

export function confirmDialog(msg) {
  return window.confirm(msg);
}

// 依語言模式決定顯示內容
export function pick(en, zh, mode) {
  const hasZh = zh && zh.trim();
  if (mode === 'en') return en || zh || '';
  if (mode === 'zh') return hasZh ? zh : (en || '');
  // both
  if (!hasZh) return en || '';
  return null; // 由呼叫端分別呈現
}
