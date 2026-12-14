'use strict';
(function () {
  // Tiny DOM helper. All data is inserted with textContent / text nodes, never innerHTML.
  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (k === 'class') el.className = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (v === true) el.setAttribute(k, '');
      else if (v !== false && v != null) el.setAttribute(k, v);
    }
    for (const kid of kids.flat()) {
      if (kid == null || kid === false) continue;
      el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
    }
    return el;
  }

  async function api(path, { method = 'GET', body } = {}) {
    const unsafe = method !== 'GET';
    const res = await fetch(path, {
      method, credentials: 'same-origin',
      headers: unsafe ? { 'Content-Type': 'application/json' } : {},
      body: unsafe ? JSON.stringify(body === undefined ? {} : body) : undefined,
    });
    let data = null;
    try { data = await res.json(); } catch (_) { /* no body */ }
    if (res.status === 401 && !location.pathname.startsWith('/login')) { location.href = '/login'; throw new Error('Signed out'); }
    if (!res.ok) { const e = new Error((data && data.message) || 'Request failed'); e.status = res.status; e.code = data && data.error; throw e; }
    return data;
  }

  // Static outline icons (24px grid). The strings are constants, never user data.
  const ICONS = {
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    star: '<path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4L2.8 9.5l6.4-.8z"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.6 9.4a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1.1.9-1.1 1.7"/><circle cx="12" cy="17" r=".5"/>',
    shield: '<path d="M12 3l7 3v5.5c0 4.3-2.9 7.7-7 9.5-4.1-1.8-7-5.2-7-9.5V6z"/><path d="M9 12l2.2 2.2L15.5 10"/>',
    key: '<circle cx="8" cy="15" r="3.6"/><path d="M10.6 12.4L20 3M16.5 6.5l2.8 2.8"/>',
    logout: '<path d="M9 4H5v16h4M16 8l4 4-4 4M20 12H9"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    edit: '<path d="M4 20h4l10.5-10.5a2.1 2.1 0 0 0-3-3L5 17v3z"/><path d="M13.5 6.5l3 3"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/>',
    users: '<path d="M16 20v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 18.5V20"/><circle cx="10" cy="8" r="3.2"/><path d="M17 11a3 3 0 0 0 0-6M18 20v-1.4a3.4 3.4 0 0 0-2.4-3.3"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
    print: '<path d="M7 9V3h10v6M7 18H5a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="7" y="14" width="10" height="7" rx="1"/>',
    upload: '<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 20h16"/>',
    download: '<path d="M12 4v12M7 11l5 5 5-5"/><path d="M4 20h16"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
    check: '<path d="M4 12.5l5 5L20 6.5"/>',
  };
  function icon(name) {
    const span = document.createElement('span');
    span.setAttribute('aria-hidden', 'true');
    span.innerHTML = `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${ICONS[name] || ''}</svg>`;
    return span;
  }

  const wordmark = () => h('a', { class: 'wordmark', href: '/' }, 'grade', h('span', { class: 'gold' }, 'portal'));

  // Shared mobile-menu toggle. Keeps aria-expanded in sync and lets Escape collapse the sidebar.
  function syncNavButtons() {
    document.querySelectorAll('[aria-controls="nav"]').forEach(b =>
      b.setAttribute('aria-expanded', String(!document.body.classList.contains('nav-collapsed'))));
  }
  function navToggle() {
    const btn = h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Show or hide menu', 'aria-controls': 'nav' }, icon('menu'));
    btn.addEventListener('click', () => { document.body.classList.toggle('nav-collapsed'); syncNavButtons(); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && window.innerWidth < 900 && !document.body.classList.contains('nav-collapsed')) {
        document.body.classList.add('nav-collapsed'); syncNavButtons(); btn.focus();
      }
    });
    syncNavButtons();
    return btn;
  }

  // Return focus to whatever opened a dialog once it closes (when that element is still on screen).
  function rememberDialogFocus(dlg) {
    const prev = document.activeElement;
    dlg.addEventListener('close', () => {
      if (prev && prev.isConnected && typeof prev.focus === 'function') prev.focus();
    });
    return dlg;
  }

  const initials = (name) => {
    const t = String(name).replace(/,/g, ' ').split(/\s+/).filter(Boolean);
    return ((t[0] || '?')[0] + (t[1] ? t[1][0] : '')).toUpperCase();
  };
  async function signOut() {
    try { await api('/api/logout', { method: 'POST' }); } finally { location.href = '/login'; }
  }

  // Round avatar button with a small account menu (change password / sign out)
  function avatarMenu(me) {
    const btn = h('button', { class: 'avatar', type: 'button', 'aria-haspopup': 'menu', 'aria-expanded': 'false', 'aria-label': 'Account menu' }, initials(me.fullName));
    const menu = h('div', { class: 'menu', role: 'menu', hidden: true },
      h('div', { class: 'menu-head' }, h('strong', {}, me.fullName), h('span', {}, me.role === 'teacher' ? 'Instructor' : `Student no. ${me.username}`)),
      me.role === 'teacher' ? h('button', { class: 'menu-item', role: 'menuitem', type: 'button', onclick: () => { close(); securityDialog().catch(() => {}); } }, icon('shield'), 'Account security') : null,
      h('button', { class: 'menu-item', role: 'menuitem', type: 'button', onclick: () => { close(); passwordDialog({ forced: false }); } }, icon('key'), 'Change password'),
      h('button', { class: 'menu-item', role: 'menuitem', type: 'button', onclick: signOut }, icon('logout'), 'Sign out'));
    const wrap = h('div', { class: 'menu-wrap' }, btn, menu);
    function close() { menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); }
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const open = menu.hidden;
      menu.hidden = !open;
      btn.setAttribute('aria-expanded', String(open));
      if (open) menu.querySelector('button').focus();
    });
    document.addEventListener('click', (e) => { if (!wrap.contains(e.target)) close(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) { close(); btn.focus(); } });
    return wrap;
  }

  // Page header shared by both dashboards. `role` is the small label next to the wordmark.
  function topbar(me, { menu = false, role = 'Instructor' } = {}) {
    const bar = h('div', { class: 'topbar' });
    if (menu) bar.append(navToggle());
    bar.append(wordmark(), h('span', { class: 'tag' }, role), h('span', { class: 'spacer' }), avatarMenu(me));
    return bar;
  }

  // Returns a promise that resolves once the password has been changed (or the dialog dismissed when not forced)
  function passwordDialog({ forced }) {
    return new Promise(resolve => {
      const cur = h('input', { type: 'password', autocomplete: 'current-password', id: 'pw-cur' });
      const nw = h('input', { type: 'password', autocomplete: 'new-password', id: 'pw-new' });
      const cf = h('input', { type: 'password', autocomplete: 'new-password', id: 'pw-cf' });
      const msg = h('p', { class: 'msg', role: 'alert' });
      const dlg = h('dialog', {},
        h('div', { class: 'dh' }, forced ? 'Choose a new password' : 'Change password'),
        h('form', { method: 'dialog', onsubmit: async (e) => {
          e.preventDefault();
          msg.className = 'msg'; msg.textContent = '';
          if (nw.value !== cf.value) { msg.className = 'msg err'; msg.textContent = 'New passwords do not match.'; return; }
          try {
            await api('/api/change-password', { method: 'POST', body: { current: cur.value, next: nw.value } });
            dlg.close(); dlg.remove(); resolve(true);
          } catch (err) { msg.className = 'msg err'; msg.textContent = err.message; }
        } },
          h('div', { class: 'db' },
            forced ? h('p', {}, 'You are using a temporary password. Please choose your own before continuing.') : null,
            h('div', { class: 'field' }, h('label', { for: 'pw-cur' }, forced ? 'Temporary password' : 'Current password'), cur),
            h('div', { class: 'field' }, h('label', { for: 'pw-new' }, 'New password'), nw),
            h('div', { class: 'field' }, h('label', { for: 'pw-cf' }, 'Confirm new password'), cf),
            msg),
          h('div', { class: 'df' },
            forced ? null : h('button', { class: 'btn ghost', type: 'button', onclick: () => { dlg.close(); dlg.remove(); resolve(false); } }, 'Cancel'),
            h('button', { class: 'btn', type: 'submit' }, 'Save password'))));
      rememberDialogFocus(dlg);
      if (forced) dlg.addEventListener('cancel', e => e.preventDefault());   // Esc can't skip it
      document.body.append(dlg);
      dlg.showModal();
      cur.focus();
    });
  }

  // Instructor account security: email recovery and TOTP + backup codes.
  async function securityDialog() {
    const state = await api('/api/me/security');
    return new Promise(resolve => {
      const msg = h('p', { class: 'msg', role: 'alert' });
      const email = h('input', { type: 'email', placeholder: 'you@school.edu', id: 'sec-email' });
      const code = h('input', { type: 'text', inputmode: 'numeric', maxlength: 6, placeholder: '6-digit code', id: 'sec-code' });
      const pw = h('input', { type: 'password', placeholder: 'Your password', id: 'sec-pw' });
      const dlg = h('dialog', {},
        h('div', { class: 'dh' }, 'Account security'),
        h('div', { class: 'db' },
          h('h3', {}, 'Password recovery'),
          h('p', { class: 'note' }, state.emailVerified ? `Verified email: ${state.email} · recovery is active.` : 'Add a verified email to use self-service password recovery.'),
          state.emailVerified ? null : h('div', { class: 'field' }, h('label', { for: 'sec-email' }, 'Email address'), email),
          state.emailVerified ? null : h('button', { class: 'btn ghost', type: 'button', onclick: async () => {
            msg.className = 'msg'; msg.textContent = '';
            try { await api('/api/me/email', { method: 'PUT', body: { email: email.value.trim() } }); msg.className = 'msg ok'; msg.textContent = 'Saved. Open the verification link sent to your email to finish.'; }
            catch (err) { msg.className = 'msg err'; msg.textContent = err.message; }
          } }, 'Save and send verification link'),
          h('h3', {}, 'Two-factor sign-in'),
          h('p', { class: 'note' }, state.twoFactor ? `Enabled · ${state.backupCodesLeft} backup codes remain.` : 'Use an authenticator app (Google, Microsoft, Authy, 1Password…).'),
          state.twoFactor ? null : h('button', { class: 'btn ghost', type: 'button', onclick: async () => {
            msg.className = 'msg'; msg.textContent = '';
            try {
              const r = await api('/api/me/2fa/start', { method: 'POST', body: {} });
              const panel = dlg.querySelector('#enroll');
              const manual = h('input', { class: 'mono wrap-anywhere', readonly: '', value: r.secret, id: 'sec-secret', spellcheck: 'false', autocomplete: 'off' });
              const copy = h('button', { class: 'btn ghost small', type: 'button' }, 'Copy');
              copy.addEventListener('click', async () => {
                manual.select();
                try { await navigator.clipboard.writeText(r.secret); copy.textContent = 'Copied'; }
                catch { copy.textContent = 'Press Ctrl+C'; }
              });
              panel.replaceChildren(
                h('div', { class: 'qr-setup' },
                  h('img', { class: 'qr', src: r.qr, alt: 'QR code for your authenticator app', width: 240, height: 240 }),
                  h('div', { class: 'qr-steps' },
                    h('p', { class: 'note' }, 'Scan this QR code with your authenticator app (Google, Microsoft, Authy, 1Password…).'),
                    h('details', { class: 'qr-manual' },
                      h('summary', {}, 'Can’t scan? Enter the secret manually'),
                      h('p', { class: 'note' }, 'In the app choose “Enter a setup key”, then paste this secret:'),
                      h('div', { class: 'field' }, h('label', { for: 'sec-secret' }, 'Secret key'), manual),
                      copy,
                      h('p', { class: 'note wrap-anywhere' }, 'Setup URI: ', r.uri)))),
                h('div', { class: 'field' }, h('label', { for: 'sec-code' }, 'Code from app'), code),
                h('button', { class: 'btn', type: 'button', onclick: async () => {
                  try {
                    const c = await api('/api/me/2fa/confirm', { method: 'POST', body: { code: code.value.trim() } });
                    const list = h('ul', {}, ...c.backupCodes.map(x => h('li', {}, x)));
                    panel.replaceChildren(h('p', { class: 'msg ok' }, 'Two-factor sign-in enabled. Save these backup codes somewhere safe; each works once:'), list);
                    msg.className = 'msg ok'; msg.textContent = 'Enabled.';
                  } catch (err) { msg.className = 'msg err'; msg.textContent = err.message; }
                } }, 'Enable two-factor sign-in'));
            } catch (err) { msg.className = 'msg err'; msg.textContent = err.message; }
          } }, 'Set up authenticator app'),
          state.twoFactor ? h('button', { class: 'btn ghost', type: 'button', onclick: async () => {
            msg.className = 'msg'; msg.textContent = '';
            try {
              const c = await api('/api/me/2fa/backup-codes', { method: 'POST', body: { password: pw.value } });
              const list = h('ul', {}, ...c.backupCodes.map(x => h('li', {}, x)));
              dlg.querySelector('#enroll').replaceChildren(h('p', { class: 'msg ok' }, 'New backup codes (old ones no longer work):'), list);
            } catch (err) { msg.className = 'msg err'; msg.textContent = err.message; }
          } }, 'Regenerate backup codes') : null,
          state.twoFactor ? h('div', { class: 'field' }, h('label', { for: 'sec-pw' }, 'Password (required to change 2FA)'), pw) : null,
          state.twoFactor ? h('button', { class: 'btn ghost', type: 'button', onclick: async () => {
            try { await api('/api/me/2fa/disable', { method: 'POST', body: { password: pw.value } }); dlg.close(); dlg.remove(); resolve(); }
            catch (err) { msg.className = 'msg err'; msg.textContent = err.message; }
          } }, 'Turn off two-factor sign-in') : null,
          h('div', { id: 'enroll' }), msg),
        h('div', { class: 'df' }, h('button', { class: 'btn', type: 'button', onclick: () => { dlg.close(); dlg.remove(); resolve(); } }, 'Done')));
      rememberDialogFocus(dlg);
      document.body.append(dlg);
      dlg.showModal();
    });
  }

  window.App = { h, api, icon, wordmark, avatarMenu, topbar, navToggle, syncNavButtons, rememberDialogFocus, passwordDialog, securityDialog };
})();
