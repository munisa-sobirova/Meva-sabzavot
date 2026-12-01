window.AgroApp = window.AgroApp || {};

AgroApp.isLocalMode = (
  window.location.protocol === 'file:' ||
  window.location.hostname.endsWith('.github.io')
);

AgroApp.state = {
  token: localStorage.getItem('agrobaza_token') || '',
  bootstrap: null,
  route: 'dashboard'
};

AgroApp.api = async function (path, options = {}) {
  if (AgroApp.isLocalMode && window.AgroLocalBackend) {
    try {
      return await window.AgroLocalBackend.handle(path, options, AgroApp.state.token);
    } catch (err) {
      if (err && err.status === 401 && !path.includes('/auth/login')) {
        AgroApp.logout(true);
      }
      throw err;
    }
  }

  const headers = Object.assign({ 'Content-Type': 'application/json' }, options.headers || {});
  if (AgroApp.state.token) headers['Authorization'] = 'Bearer ' + AgroApp.state.token;

  let res;
  try {
    res = await fetch(path, Object.assign({}, options, { headers }));
  } catch (netErr) {
    if (window.AgroLocalBackend) {
      AgroApp.isLocalMode = true;
      return AgroApp.api(path, options);
    }
    throw netErr;
  }

  const text = await res.text();
  let data = null;
  let isJson = false;
  try {
    data = text ? JSON.parse(text) : null;
    isJson = true;
  } catch {
    data = { raw: text };
  }

  // Fallback automatically when hosted on a static file server (404/405/501 HTML response)
  if (!res.ok && !isJson && (res.status === 404 || res.status === 405 || res.status === 501) && window.AgroLocalBackend) {
    AgroApp.isLocalMode = true;
    return AgroApp.api(path, options);
  }

  if (!res.ok) {
    if (res.status === 401 && !path.includes('/auth/login')) {
      AgroApp.logout(true);
    }
    throw new Error((data && data.error) || 'Xatolik yuz berdi (' + res.status + ')');
  }
  return data;
};

AgroApp.can = function (moduleKey, action = 'view') {
  const perms = (AgroApp.state.bootstrap && AgroApp.state.bootstrap.permissions) || [];
  const p = perms.find(x => x.module_key === moduleKey);
  if (!p) return false;
  if (action === 'view') return !!p.can_view;
  if (action === 'create') return !!p.can_create;
  if (action === 'edit') return !!p.can_edit;
  if (action === 'delete') return !!p.can_delete;
  return !!p.can_view;
};

AgroApp.fmtMoney = function (n) {
  const v = Math.round(Number(n || 0));
  return v.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + " so'm";
};

AgroApp.fmtNum = function (n) {
  const v = Number(n || 0);
  if (Number.isInteger(v)) return v.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return v.toFixed(2).replace(/\.?0+$/, '').replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
};

AgroApp.esc = function (s) {
  if (s === null || s === undefined) return '';
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
};

AgroApp.toast = function (msg, isError = false) {
  const root = document.getElementById('toast-root');
  const el = document.createElement('div');
  el.className = 'toast' + (isError ? ' error' : '');
  el.textContent = msg;
  root.appendChild(el);
  setTimeout(() => { el.remove(); }, 3500);
};

AgroApp.openModal = function (title, bodyHtml, footerHtml = '', large = false) {
  const root = document.getElementById('modal-root');
  root.innerHTML = `
    <div class="modal-backdrop" id="modal-backdrop">
      <div class="modal-card ${large ? 'modal-lg' : ''}">
        <div class="modal-header">
          <h3>${AgroApp.esc(title)}</h3>
          <button class="btn btn-secondary btn-sm" id="modal-close-x">✕</button>
        </div>
        <div class="modal-body">${bodyHtml}</div>
        ${footerHtml ? `<div class="modal-footer">${footerHtml}</div>` : ''}
      </div>
    </div>
  `;
  document.getElementById('modal-close-x').onclick = AgroApp.closeModal;
  document.getElementById('modal-backdrop').onclick = (e) => {
    if (e.target.id === 'modal-backdrop') AgroApp.closeModal();
  };
};

AgroApp.closeModal = function () {
  document.getElementById('modal-root').innerHTML = '';
};
