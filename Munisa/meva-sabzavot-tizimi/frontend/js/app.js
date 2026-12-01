window.AgroApp = window.AgroApp || {};

AgroApp.navItems = [
  { key: 'dashboard', label: 'Bosh sahifa', icon: '📊', perm: 'dashboard' },
  { key: 'sales', label: 'Savdo (POS)', icon: '🛒', perm: 'sales' },
  { key: 'products', label: 'Mahsulotlar', icon: '🍎', perm: 'products' },
  { key: 'warehouses', label: 'Ombor va Partiyalar', icon: '🏬', perm: 'warehouses' },
  { key: 'purchases', label: 'Xaridlar', icon: '🚚', perm: 'purchases' },
  { key: 'customers', label: 'Mijozlar', icon: '👥', perm: 'customers' },
  { key: 'suppliers', label: 'Yetkazib beruvchilar', icon: '🤝', perm: 'suppliers' },
  { key: 'finance', label: 'Moliya va Kassa', icon: '💰', perm: 'finance' },
  { key: 'write_offs', label: "Yo'qotishlar", icon: '🗑️', perm: 'write_offs' },
  { key: 'reports', label: 'Hisobotlar', icon: '📑', perm: 'reports' },
  { key: 'users', label: 'Xodimlar va Xavfsizlik', icon: '🔐', perm: 'users' }
];

AgroApp.renderLogin = function () {
  const demoAccounts = [
    { label: 'Administrator', u: 'admin', p: 'admin123' },
    { label: 'Direktor', u: 'direktor', p: '123456' },
    { label: 'Omborchi', u: 'omborchi', p: '123456' },
    { label: 'Kassir', u: 'kassir', p: '123456' },
    { label: 'Sotuvchi', u: 'sotuvchi', p: '123456' },
    { label: 'Buxgalter', u: 'buxgalter', p: '123456' },
    { label: 'Menejer', u: 'menejer', p: '123456' }
  ];

  document.getElementById('app').innerHTML = `
    <div class="login-page">
      <div class="login-hero">
        <div class="login-hero-inner">
          <div class="login-brand">
            <div class="login-logo">🍏</div>
            <div style="text-align:left;">
              <strong style="font-size:20px;display:block;">AgroBaza ERP</strong>
              <span style="font-size:12.5px;opacity:0.8;">Versiya 1.0 • 2026</span>
            </div>
          </div>
          <h1>Meva-Sabzavot Savdo va Ombor Boshqaruv Tizimi</h1>

          <div class="hero-features">
            <div class="hero-feat"><strong>📦 FIFO Partiyalar</strong><span>Birinchi kirgan partiya birinchi sotilib, haqiqiy tannarx hisoblanadi</span></div>
            <div class="hero-feat"><strong>🛒 Tezkor POS Savdo</strong><span>Shtrix-kod, kg vazn, chegirma, aralash to'lov va tayyor chek</span></div>
            <div class="hero-feat"><strong>💰 Kassa va Qarzdorlik</strong><span>Mijoz va yetkazib beruvchilar qarzi, xarajatlar va foyda tahlili</span></div>
            <div class="hero-feat"><strong>📑 Excel va PDF Hisobot</strong><span>12 turdagi hisobotlarni bir klikda yuklab olish va chop etish</span></div>
          </div>
        </div>
      </div>

      <div class="login-panel">
        <div class="login-box">

          <div class="student-banner">
            <div class="sb-top">233-guruh talabasi Sobirova Munisaning tayyorlagan</div>
            <div class="sb-title">Biznes Loyihasi</div>
          </div>

          <h2 class="login-heading">Tizimga kirish</h2>

          <form id="login-form">
            <div class="form-group">
              <label class="form-label">Login</label>
              <input class="input" id="l-user" value="admin" autocomplete="username" required />
            </div>
            <div class="form-group">
              <label class="form-label">Parol</label>
              <input type="password" class="input" id="l-pass" value="admin123" autocomplete="current-password" required />
            </div>
            <button type="submit" class="btn btn-primary login-submit">Kirish</button>
          </form>

          <div class="demo-roles">
            <div class="demo-roles-divider"></div>
            <div class="demo-roles-grid">
              ${demoAccounts.map((d, idx) => `<button type="button" class="demo-pill ${idx === 0 ? 'active' : ''}" data-du="${d.u}" data-dp="${d.p}">${d.label}</button>`).join('')}
            </div>
          </div>

        </div>
      </div>
    </div>
  `;

  document.querySelectorAll('[data-du]').forEach(btn => {
    btn.onclick = () => {
      document.querySelectorAll('[data-du]').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById('l-user').value = btn.dataset.du;
      document.getElementById('l-pass').value = btn.dataset.dp;
    };
  });

  document.getElementById('login-form').onsubmit = async (e) => {
    e.preventDefault();
    try {
      const res = await AgroApp.api('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          username: document.getElementById('l-user').value,
          password: document.getElementById('l-pass').value
        })
      });
      AgroApp.state.token = res.token;
      localStorage.setItem('agrobaza_token', res.token);
      AgroApp.state.bootstrap = res.bootstrap;
      AgroApp.state.route = 'dashboard';
      AgroApp.renderShell();
    } catch (err) {
      AgroApp.toast(err.message, true);
    }
  };
};

AgroApp.renderShell = function () {
  const b = AgroApp.state.bootstrap;
  const allowedNav = AgroApp.navItems.filter(n => AgroApp.can(n.perm, 'view'));
  if (!allowedNav.some(n => n.key === AgroApp.state.route)) {
    AgroApp.state.route = allowedNav[0] ? allowedNav[0].key : 'dashboard';
  }
  const activeNav = AgroApp.navItems.find(n => n.key === AgroApp.state.route) || allowedNav[0];
  const initials = (b.user.full_name || 'A').split(' ').map(s => s[0]).join('').slice(0, 2).toUpperCase();

  document.getElementById('app').innerHTML = `
    <div class="layout">
      <aside class="sidebar">
        <div class="sidebar-header">
          <div class="sidebar-logo">🍏</div>
          <div>
            <div class="sidebar-title">AgroBaza</div>
            <div class="sidebar-sub">Savdo va Ombor Tizimi</div>
          </div>
        </div>
        <nav class="nav-list">
          ${allowedNav.map(n => `
            <button class="nav-item ${n.key === AgroApp.state.route ? 'active' : ''}" data-nav="${n.key}">
              <span class="nav-icon">${n.icon}</span>
              <span>${n.label}</span>
            </button>`).join('')}
        </nav>
        <div class="sidebar-footer">
          <div class="user-chip">
            <div class="avatar">${initials}</div>
            <div class="user-meta">
              <strong>${AgroApp.esc(b.user.full_name)}</strong>
              <span>${AgroApp.esc(b.user.role_name)}</span>
            </div>
          </div>
          <button class="btn btn-ghost" id="btn-logout" title="Chiqish">🚪</button>
        </div>
      </aside>

      <div class="main-wrap">
        <header class="topbar">
          <div class="topbar-left">
            <h1>${activeNav ? activeNav.icon + ' ' + activeNav.label : 'AgroBaza'}</h1>
          </div>
          <div class="topbar-right">
            ${AgroApp.isLocalMode ? `<span class="badge badge-gray" title="Ma'lumotlar brauzerda (localStorage) saqlanmoqda">🌐 Demo baza</span>` : ''}
            ${AgroApp.can('sales', 'create') && AgroApp.state.route !== 'sales' ? `<button class="btn btn-primary btn-sm" id="quick-pos">🛒 Tezkor Savdo</button>` : ''}
            <span class="badge badge-green">${AgroApp.esc(b.user.role_name)}</span>
          </div>
        </header>
        <main class="content" id="view-root"><div class="empty-state">Yuklanmoqda...</div></main>
      </div>
    </div>
  `;

  document.querySelectorAll('[data-nav]').forEach(btn => {
    btn.onclick = () => {
      AgroApp.state.route = btn.dataset.nav;
      AgroApp.renderShell();
    };
  });
  const qp = document.getElementById('quick-pos');
  if (qp) qp.onclick = () => { AgroApp.state.route = 'sales'; AgroApp.renderShell(); };
  document.getElementById('btn-logout').onclick = () => AgroApp.logout(false);

  const root = document.getElementById('view-root');
  const fn = AgroViews[AgroApp.state.route];
  if (fn) {
    fn(root).catch(err => {
      root.innerHTML = `<div class="card"><h3 style="color:var(--danger);">Xatolik</h3><p>${AgroApp.esc(err.message)}</p></div>`;
    });
  }
};

AgroApp.logout = async function (silent) {
  try { if (!silent && AgroApp.state.token) await AgroApp.api('/api/auth/logout', { method: 'POST' }); } catch {}
  AgroApp.state.token = '';
  AgroApp.state.bootstrap = null;
  localStorage.removeItem('agrobaza_token');
  AgroApp.renderLogin();
};

AgroApp.init = async function () {
  if (!AgroApp.state.token) {
    AgroApp.renderLogin();
    return;
  }
  try {
    AgroApp.state.bootstrap = await AgroApp.api('/api/bootstrap');
    AgroApp.renderShell();
  } catch {
    AgroApp.renderLogin();
  }
};

window.addEventListener('DOMContentLoaded', AgroApp.init);
