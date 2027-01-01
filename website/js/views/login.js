// Login page. Quick sign-in labels come from ACCOUNTS display names (Danny / Ivan).
import { ACCOUNTS } from '../config.js';
import { Store } from '../store.js';
import { t, userLabel } from '../i18n.js';
import { el, qs, toast } from '../ui.js';

export function renderLogin(root, onSuccess) {
  root.innerHTML = '';
  const wrap = el(`
    <div class="login-wrap">
      <div class="login-card card">
        <div class="brand" style="justify-content:center;margin-bottom:6px">
          <span class="dot"></span><span class="brand-text">${t('app_title')}</span>
        </div>
        <p class="center faint mb">${t('login_prompt')}</p>
        <form id="login-form">
          <label class="field"><span>${t('login_user')}</span>
            <input class="input" id="lg-user" autocomplete="username" placeholder="${t('login_user_ph')}" />
          </label>
          <label class="field"><span>${t('login_pass')}</span>
            <input class="input" id="lg-pass" type="password" autocomplete="current-password" placeholder="${t('login_pass_ph')}" />
          </label>
          <button class="btn primary block" type="submit">${t('login_submit')}</button>
        </form>
        <div class="mt">
          <div class="faint mb" style="margin-bottom:6px">${t('login_quick')}</div>
          <div class="quick-user">
            ${ACCOUNTS.map((a) => `<button class="btn sm" data-u="${a.username}" data-p="${a.password}">${userLabel(a)}</button>`).join('')}
          </div>
        </div>
        <p class="faint mt" style="margin-top:16px">${t('login_forgot')}</p>
      </div>
    </div>
  `);
  root.appendChild(wrap);

  const userInput = qs('#lg-user', wrap);
  const passInput = qs('#lg-pass', wrap);

  qs('#login-form', wrap).addEventListener('submit', (e) => {
    e.preventDefault();
    const ok = Store.login(userInput.value, passInput.value);
    if (ok) { toast(t('login_welcome', { name: userLabel(Store.user) })); onSuccess(); }
    else toast(t('login_failed'));
  });

  wrap.querySelectorAll('[data-u]').forEach((b) => {
    b.addEventListener('click', () => { userInput.value = b.dataset.u; passInput.value = b.dataset.p; });
  });

  userInput.focus();
}
