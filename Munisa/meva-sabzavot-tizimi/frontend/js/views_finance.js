window.AgroViews = window.AgroViews || {};

// ==================== MOLIYAVIY HISOB MODULI ====================
AgroViews.finance = async function (container) {
  let tab = 'overview';
  let data = await AgroApp.api('/api/finance');

  const render = () => {
    const totalCash = data.cashboxes.reduce((s, c) => s + Number(c.balance || 0), 0);
    container.innerHTML = `
      <div class="grid grid-4 mb-3">
        ${data.cashboxes.map(cb => `
          <div class="kpi-card">
            <div class="kpi-top"><span class="kpi-label">${AgroApp.esc(cb.name)}</span><span class="badge badge-blue">${AgroApp.esc(cb.type)}</span></div>
            <div class="kpi-val" style="color:var(--primary);">${AgroApp.fmtMoney(cb.balance)}</div>
            <div class="kpi-sub">Joriy kassa qoldig'i</div>
          </div>`).join('')}
        <div class="kpi-card" style="background:#ecfdf5;border-color:#a7f3d0;">
          <div class="kpi-top"><span class="kpi-label">Jami pul mablag'i</span><span class="kpi-icon">🏦</span></div>
          <div class="kpi-val" style="color:#065f46;">${AgroApp.fmtMoney(totalCash)}</div>
          <div class="kpi-sub">Barcha kassalar yig'indisi</div>
        </div>
      </div>

      <div class="between mb-3" style="flex-wrap:wrap;">
        <div class="tabs" style="margin-bottom:0;border:none;">
          <button class="tab-btn ${tab === 'overview' ? 'active' : ''}" data-tab="overview">Pul harakatlari</button>
          <button class="tab-btn ${tab === 'expenses' ? 'active' : ''}" data-tab="expenses">Xarajatlar (${data.expenses.length})</button>
          <button class="tab-btn ${tab === 'debts' ? 'active' : ''}" data-tab="debts">Qarzdorliklar</button>
        </div>
        ${AgroApp.can('finance', 'create') ? `
          <div class="flex">
            <button class="btn btn-secondary btn-sm" id="btn-cb-transfer">⇄ Kassalararo o'tkazma</button>
            <button class="btn btn-primary btn-sm" id="btn-new-exp">+ Xarajat kiritish</button>
          </div>` : ''}
      </div>
      <div id="fin-body"></div>
    `;

    const body = document.getElementById('fin-body');
    if (tab === 'overview') {
      body.innerHTML = `<div class="card"><div class="table-wrap"><table>
        <thead><tr><th>Yo'nalish</th><th>Kassa</th><th>Usul</th><th class="num">Summa</th><th>Hujjat</th><th>Izoh</th><th>Xodim</th><th>Sana</th></tr></thead>
        <tbody>${data.payments.map(p => `
          <tr>
            <td><span class="badge ${p.direction === 'KIRIM' ? 'badge-green' : (p.direction === 'CHIQIM' ? 'badge-red' : 'badge-blue')}">${AgroApp.esc(p.direction)}</span></td>
            <td>${AgroApp.esc(p.cashbox_name)}${p.target_cashbox_name ? ' → ' + AgroApp.esc(p.target_cashbox_name) : ''}</td>
            <td>${AgroApp.esc(p.payment_method)}</td>
            <td class="num"><strong>${AgroApp.fmtMoney(p.amount)}</strong></td>
            <td><code>${AgroApp.esc(p.doc_ref)}</code></td>
            <td>${AgroApp.esc(p.note)}</td>
            <td>${AgroApp.esc(p.user_name)}</td>
            <td>${AgroApp.esc(p.paid_at)}</td>
          </tr>`).join('')}</tbody>
      </table></div></div>`;
    } else if (tab === 'expenses') {
      body.innerHTML = `<div class="card"><div class="table-wrap"><table>
        <thead><tr><th>Sana</th><th>Kategoriya</th><th>Kassa</th><th class="num">Summa</th><th>Izoh</th><th>Mas'ul</th></tr></thead>
        <tbody>${data.expenses.map(e => `
          <tr>
            <td>${AgroApp.esc(e.expense_date)}</td>
            <td><span class="badge badge-amber">${AgroApp.esc(e.category)}</span></td>
            <td>${AgroApp.esc(e.cashbox_name)}</td>
            <td class="num" style="color:var(--danger);font-weight:700;">${AgroApp.fmtMoney(e.amount)}</td>
            <td>${AgroApp.esc(e.note)}</td>
            <td>${AgroApp.esc(e.user_name)}</td>
          </tr>`).join('')}</tbody>
      </table></div></div>`;
    } else {
      body.innerHTML = `
        <div class="grid grid-2">
          <div class="card">
            <div class="card-header"><h3 class="card-title">Mijozlarning korxonaga qarzi</h3></div>
            <div class="table-wrap"><table>
              <thead><tr><th>Mijoz</th><th class="num">Qarz</th><th>Amal</th></tr></thead>
              <tbody>${data.customer_debts.length ? data.customer_debts.map(c => `
                <tr>
                  <td><strong>${AgroApp.esc(c.name)}</strong><br/><span class="muted" style="font-size:11.5px;">${AgroApp.esc(c.phone)}</span></td>
                  <td class="num" style="color:var(--danger);font-weight:700;">${AgroApp.fmtMoney(c.debt_amount)}</td>
                  <td><button class="btn btn-primary btn-sm" data-payc="${c.id}">Qabul qilish</button></td>
                </tr>`).join('') : `<tr><td colspan="3" class="muted">Qarzdor mijoz yo'q ✅</td></tr>`}
              </tbody>
            </table></div>
          </div>
          <div class="card">
            <div class="card-header"><h3 class="card-title">Yetkazib beruvchilarga qarz</h3></div>
            <div class="table-wrap"><table>
              <thead><tr><th>Yetkazib beruvchi</th><th class="num">Qarz</th><th>Amal</th></tr></thead>
              <tbody>${data.supplier_debts.length ? data.supplier_debts.map(s => `
                <tr>
                  <td><strong>${AgroApp.esc(s.name)}</strong><br/><span class="muted" style="font-size:11.5px;">${AgroApp.esc(s.phone)}</span></td>
                  <td class="num" style="color:var(--danger);font-weight:700;">${AgroApp.fmtMoney(s.debt_amount)}</td>
                  <td><button class="btn btn-warning btn-sm" data-pays="${s.id}">To'lash</button></td>
                </tr>`).join('') : `<tr><td colspan="3" class="muted">Qarzdorlik yo'q ✅</td></tr>`}
              </tbody>
            </table></div>
          </div>
        </div>`;

      body.querySelectorAll('[data-payc]').forEach(b => b.onclick = async () => {
        const c = data.customer_debts.find(x => x.id === Number(b.dataset.payc));
        if (!c) return;
        const amt = prompt(`${c.name} qarzidan qancha qabul qilindi? (Jami qarz: ${c.debt_amount})`, c.debt_amount);
        if (!amt) return;
        try {
          await AgroApp.api('/api/customers/' + c.id + '/pay', { method: 'POST', body: JSON.stringify({ amount: Number(amt), cashbox_id: 1 }) });
          data = await AgroApp.api('/api/finance');
          AgroApp.toast("To'lov qabul qilindi.");
          render();
        } catch (err) { AgroApp.toast(err.message, true); }
      });

      body.querySelectorAll('[data-pays]').forEach(b => b.onclick = async () => {
        const s = data.supplier_debts.find(x => x.id === Number(b.dataset.pays));
        if (!s) return;
        const amt = prompt(`${s.name} ga qancha to'lanadi? (Jami qarz: ${s.debt_amount})`, s.debt_amount);
        if (!amt) return;
        try {
          await AgroApp.api('/api/suppliers/' + s.id + '/pay', { method: 'POST', body: JSON.stringify({ amount: Number(amt), cashbox_id: 3 }) });
          data = await AgroApp.api('/api/finance');
          AgroApp.toast("To'lov amalga oshirildi.");
          render();
        } catch (err) { AgroApp.toast(err.message, true); }
      });
    }

    container.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; render(); });

    const expBtn = document.getElementById('btn-new-exp');
    if (expBtn) expBtn.onclick = () => {
      const cats = ['Transport', 'Ijara', 'Ish haqi', 'Kommunal xizmatlar', 'Yuklash va tushirish', 'Boshqa xarajatlar'];
      AgroApp.openModal("Yangi xarajat kiritish", `
        <div class="grid grid-2">
          <div class="form-group"><label>Kategoriya</label><select class="input" id="e-cat">${cats.map(c => `<option value="${c}">${c}</option>`).join('')}</select></div>
          <div class="form-group"><label>Kassa</label><select class="input" id="e-cb">${data.cashboxes.map(c => `<option value="${c.id}">${AgroApp.esc(c.name)} (${AgroApp.fmtNum(c.balance)})</option>`).join('')}</select></div>
          <div class="form-group"><label>Summa (so'm)</label><input type="number" class="input" id="e-amt" value="100000" /></div>
          <div class="form-group"><label>Sana</label><input type="date" class="input" id="e-date" value="${new Date().toISOString().slice(0, 10)}" /></div>
        </div>
        <div class="form-group"><label>Izoh</label><input class="input" id="e-note" placeholder="Xarajat tafsiloti..." /></div>
      `, `<button class="btn btn-secondary" onclick="AgroApp.closeModal()">Bekor qilish</button><button class="btn btn-primary" id="e-save">Saqlash</button>`);
      document.getElementById('e-save').onclick = async () => {
        try {
          await AgroApp.api('/api/expenses', {
            method: 'POST',
            body: JSON.stringify({
              category: document.getElementById('e-cat').value,
              cashbox_id: Number(document.getElementById('e-cb').value),
              amount: Number(document.getElementById('e-amt').value),
              expense_date: document.getElementById('e-date').value,
              note: document.getElementById('e-note').value
            })
          });
          AgroApp.closeModal();
          data = await AgroApp.api('/api/finance');
          tab = 'expenses';
          AgroApp.toast('Xarajat saqlandi.');
          render();
        } catch (err) { AgroApp.toast(err.message, true); }
      };
    };

    const trBtn = document.getElementById('btn-cb-transfer');
    if (trBtn) trBtn.onclick = () => {
      const opts = data.cashboxes.map(c => `<option value="${c.id}">${AgroApp.esc(c.name)} (${AgroApp.fmtNum(c.balance)})</option>`).join('');
      AgroApp.openModal("Kassalar o'rtasida pul o'tkazish", `
        <div class="grid grid-2">
          <div class="form-group"><label>Qaysi kassadan</label><select class="input" id="ct-from">${opts}</select></div>
          <div class="form-group"><label>Qaysi kassaga</label><select class="input" id="ct-to">${data.cashboxes.map((c, i) => `<option value="${c.id}" ${i === 2 ? 'selected' : ''}>${AgroApp.esc(c.name)}</option>`).join('')}</select></div>
        </div>
        <div class="form-group"><label>Summa (so'm)</label><input type="number" class="input" id="ct-amt" value="1000000" /></div>
        <div class="form-group"><label>Izoh</label><input class="input" id="ct-note" value="Inkassatsiya / hisob raqamga o'tkazma" /></div>
      `, `<button class="btn btn-secondary" onclick="AgroApp.closeModal()">Bekor qilish</button><button class="btn btn-primary" id="ct-save">O'tkazish</button>`);
      document.getElementById('ct-save').onclick = async () => {
        try {
          await AgroApp.api('/api/finance/transfer', {
            method: 'POST',
            body: JSON.stringify({
              from_cashbox_id: Number(document.getElementById('ct-from').value),
              to_cashbox_id: Number(document.getElementById('ct-to').value),
              amount: Number(document.getElementById('ct-amt').value),
              note: document.getElementById('ct-note').value
            })
          });
          AgroApp.closeModal();
          data = await AgroApp.api('/api/finance');
          AgroApp.toast("Pul o'tkazmasi bajarildi.");
          render();
        } catch (err) { AgroApp.toast(err.message, true); }
      };
    };
  };

  render();
};

// ==================== MAHSULOT YO'QOTILISHI MODULI ====================
AgroViews.write_offs = async function (container) {
  let [list, products] = await Promise.all([AgroApp.api('/api/write-offs'), AgroApp.api('/api/products')]);
  const warehouses = AgroApp.state.bootstrap.warehouses;

  const render = () => {
    const totalLoss = list.reduce((s, x) => s + Number(x.loss_value || 0), 0);
    const totalKg = list.reduce((s, x) => s + Number(x.quantity || 0), 0);

    container.innerHTML = `
      <div class="between mb-3" style="flex-wrap:wrap;">
        <div class="flex">
          <span class="badge badge-red" style="font-size:13px;padding:6px 12px;">Jami yo'qotilgan: ${AgroApp.fmtNum(totalKg)} kg (${AgroApp.fmtMoney(totalLoss)})</span>
        </div>
        ${AgroApp.can('write_offs', 'create') ? `<button class="btn btn-danger" id="btn-new-wo">+ Yo'qotishni hisobdan chiqarish</button>` : ''}
      </div>
      <div class="card"><div class="table-wrap"><table>
        <thead><tr><th>Hujjat</th><th>Mahsulot</th><th>Ombor</th><th class="num">Miqdor</th><th class="num">Zarar qiymati (FIFO)</th><th>Sabab turi</th><th>Izoh</th><th>Mas'ul</th><th>Sana</th></tr></thead>
        <tbody>${list.map(w => `
          <tr>
            <td><strong>${AgroApp.esc(w.doc_number)}</strong></td>
            <td><strong>${AgroApp.esc(w.product_name)}</strong></td>
            <td>${AgroApp.esc(w.warehouse_name)}</td>
            <td class="num">${AgroApp.fmtNum(w.quantity)} kg</td>
            <td class="num" style="color:var(--danger);font-weight:700;">${AgroApp.fmtMoney(w.loss_value)}</td>
            <td><span class="badge badge-amber">${AgroApp.esc(w.reason_type)}</span></td>
            <td>${AgroApp.esc(w.note)}</td>
            <td>${AgroApp.esc(w.user_name)}</td>
            <td>${AgroApp.esc(w.created_at)}</td>
          </tr>`).join('')}</tbody>
      </table></div></div>
    `;

    const btn = document.getElementById('btn-new-wo');
    if (btn) btn.onclick = () => {
      const reasons = ['Buzilgan mahsulot', 'Qurish (vazn kamayishi)', 'Saralashdagi yo‘qotish', 'Yaroqsiz mahsulot'];
      AgroApp.openModal("Mahsulot yo'qotilishini qayd etish", `
        <div class="grid grid-2">
          <div class="form-group"><label>Ombor</label><select class="input" id="wo-wh">${warehouses.map(w => `<option value="${w.id}">${AgroApp.esc(w.name)}</option>`).join('')}</select></div>
          <div class="form-group"><label>Mahsulot</label><select class="input" id="wo-prod">${products.map(p => `<option value="${p.id}">${AgroApp.esc(p.name)} (Mavjud: ${AgroApp.fmtNum(p.current_stock)} kg)</option>`).join('')}</select></div>
          <div class="form-group"><label>Yo'qotilgan miqdor (kg)</label><input type="number" step="0.1" class="input" id="wo-qty" value="5" /></div>
          <div class="form-group"><label>Sabab turi</label><select class="input" id="wo-rsn">${reasons.map(r => `<option value="${r}">${r}</option>`).join('')}</select></div>
        </div>
        <div class="form-group"><label>Izoh</label><input class="input" id="wo-note" placeholder="Buzilish yoki saralash tafsiloti..." /></div>
      `, `<button class="btn btn-secondary" onclick="AgroApp.closeModal()">Bekor qilish</button><button class="btn btn-danger" id="wo-save">Hisobdan chiqarish</button>`);
      document.getElementById('wo-save').onclick = async () => {
        try {
          await AgroApp.api('/api/write-offs', {
            method: 'POST',
            body: JSON.stringify({
              warehouse_id: Number(document.getElementById('wo-wh').value),
              product_id: Number(document.getElementById('wo-prod').value),
              quantity: Number(document.getElementById('wo-qty').value),
              reason_type: document.getElementById('wo-rsn').value,
              note: document.getElementById('wo-note').value
            })
          });
          AgroApp.closeModal();
          [list, products] = await Promise.all([AgroApp.api('/api/write-offs'), AgroApp.api('/api/products')]);
          AgroApp.toast("Yo'qotish hisobdan chiqarildi.");
          render();
        } catch (err) { AgroApp.toast(err.message, true); }
      };
    };
  };

  render();
};

// ==================== HISOBOTLAR MODULI (12 TA HISOBOT + EXCEL / PDF) ====================
AgroViews.reports = async function (container) {
  const reportTypes = [
    { key: 'daily_sales', label: '1. Kunlik savdo hisoboti' },
    { key: 'monthly_sales', label: '2. Oylik savdo hisoboti' },
    { key: 'yearly_sales', label: '3. Yillik savdo hisoboti' },
    { key: 'purchases', label: '4. Xaridlar hisoboti' },
    { key: 'stock', label: "5. Ombor qoldig'i hisoboti" },
    { key: 'product_profit', label: "6. Mahsulotlar bo'yicha foyda" },
    { key: 'expenses', label: '7. Xarajatlar hisoboti' },
    { key: 'customer_debts', label: '8. Mijozlar qarzdorligi' },
    { key: 'supplier_debts', label: '9. Yetkazib beruvchilar qarzdorligi' },
    { key: 'write_offs', label: "10. Mahsulot yo'qotilishi hisoboti" },
    { key: 'cashbox', label: '11. Kassa hisoboti' },
    { key: 'staff', label: '12. Xodimlar faoliyati hisoboti' }
  ];
  let selType = 'daily_sales';
  let from = '';
  let to = '';
  let currentData = null;

  const loadAndRender = async () => {
    currentData = await AgroApp.api(`/api/reports?type=${selType}&from=${from}&to=${to}`);
    const rows = currentData.rows || [];
    const cols = rows.length ? Object.keys(rows[0]) : [];

    container.innerHTML = `
      <div class="card mb-3">
        <div class="between" style="flex-wrap:wrap;">
          <div class="flex" style="flex-wrap:wrap;">
            <select class="input" id="rep-type" style="min-width:260px;">
              ${reportTypes.map(r => `<option value="${r.key}" ${r.key === selType ? 'selected' : ''}>${r.label}</option>`).join('')}
            </select>
            <input type="date" class="input" id="rep-from" value="${from}" style="width:155px;" />
            <input type="date" class="input" id="rep-to" value="${to}" style="width:155px;" />
            <button class="btn btn-secondary" id="rep-apply">Ko'rish</button>
          </div>
          <div class="flex">
            <button class="btn btn-primary" id="rep-excel">📥 Excel (.xls)</button>
            <button class="btn btn-secondary" id="rep-pdf">🖨️ PDF / Chop etish</button>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-header"><h3 class="card-title">${AgroApp.esc(currentData.title)} (${rows.length} ta yozuv)</h3></div>
        ${rows.length ? `
          <div class="table-wrap"><table>
            <thead><tr>${cols.map(c => `<th>${AgroApp.esc(c.replace(/_/g, ' '))}</th>`).join('')}</tr></thead>
            <tbody>${rows.map(r => `<tr>${cols.map(c => {
              const v = r[c];
              const isNum = typeof v === 'number';
              return `<td class="${isNum ? 'num' : ''}">${isNum ? AgroApp.fmtNum(v) : AgroApp.esc(v)}</td>`;
            }).join('')}</tr>`).join('')}</tbody>
          </table></div>` : `<div class="empty-state">Tanlangan davr bo'yicha ma'lumot topilmadi.</div>`}
      </div>
    `;

    document.getElementById('rep-type').onchange = (e) => { selType = e.target.value; loadAndRender(); };
    document.getElementById('rep-apply').onclick = () => {
      from = document.getElementById('rep-from').value;
      to = document.getElementById('rep-to').value;
      loadAndRender();
    };
    document.getElementById('rep-excel').onclick = () => AgroExport.downloadExcel(currentData.title, rows);
    document.getElementById('rep-pdf').onclick = () => AgroExport.printReportPdf(currentData.title, rows);
  };

  loadAndRender();
};

// ==================== XODIMLAR, RUXSATLAR, AUDIT VA ZAXIRA NUSXA ====================
AgroViews.users = async function (container) {
  let tab = 'users';
  let data = await AgroApp.api('/api/users');
  let logs = await AgroApp.api('/api/audit-logs');
  let backups = AgroApp.can('backup', 'view') ? await AgroApp.api('/api/backup/list') : [];

  const moduleLabels = {
    dashboard: 'Bosh sahifa', products: 'Mahsulotlar', warehouses: 'Ombor', purchases: 'Xaridlar',
    sales: 'Savdo', customers: 'Mijozlar', suppliers: 'Yetkazib beruvchilar', finance: 'Moliya',
    write_offs: "Yo'qotishlar", reports: 'Hisobotlar', users: 'Xodimlar', backup: 'Zaxiralash'
  };

  const render = () => {
    container.innerHTML = `
      <div class="between mb-3" style="flex-wrap:wrap;">
        <div class="tabs" style="margin-bottom:0;border:none;">
          <button class="tab-btn ${tab === 'users' ? 'active' : ''}" data-tab="users">Xodimlar (${data.users.length})</button>
          <button class="tab-btn ${tab === 'perms' ? 'active' : ''}" data-tab="perms">Rollar va Ruxsatlar</button>
          <button class="tab-btn ${tab === 'audit' ? 'active' : ''}" data-tab="audit">Harakatlar tarixi (Audit)</button>
          ${AgroApp.can('backup', 'view') ? `<button class="tab-btn ${tab === 'backup' ? 'active' : ''}" data-tab="backup">Zaxiralash va Tiklash</button>` : ''}
        </div>
        ${tab === 'users' && AgroApp.can('users', 'create') ? `<button class="btn btn-primary btn-sm" id="btn-add-user">+ Yangi xodim</button>` : ''}
      </div>
      <div id="sec-body"></div>
    `;

    const body = document.getElementById('sec-body');
    if (tab === 'users') {
      body.innerHTML = `<div class="card"><div class="table-wrap"><table>
        <thead><tr><th>F.I.Sh</th><th>Login</th><th>Rol</th><th>Telefon</th><th>Holat</th><th>Oxirgi kirish</th><th>Amal</th></tr></thead>
        <tbody>${data.users.map(u => `
          <tr>
            <td><strong>${AgroApp.esc(u.full_name)}</strong></td>
            <td><code>${AgroApp.esc(u.username)}</code></td>
            <td><span class="badge badge-blue">${AgroApp.esc(u.role_name)}</span></td>
            <td>${AgroApp.esc(u.phone || '-')}</td>
            <td><span class="badge ${u.is_active ? 'badge-green' : 'badge-red'}">${u.is_active ? 'Faol' : 'Bloklangan'}</span></td>
            <td>${AgroApp.esc(u.last_login_at || '-')}</td>
            <td>${AgroApp.can('users', 'edit') ? `<button class="btn btn-secondary btn-sm" data-uedit="${u.id}">Tahrirlash</button>` : '-'}</td>
          </tr>`).join('')}</tbody>
      </table></div></div>`;

      const addBtn = document.getElementById('btn-add-user');
      if (addBtn) addBtn.onclick = () => openUserModal(null);
      body.querySelectorAll('[data-uedit]').forEach(b => b.onclick = () => openUserModal(data.users.find(x => x.id === Number(b.dataset.uedit))));
    } else if (tab === 'perms') {
      let selRole = data.roles[0].id;
      const renderPerms = () => {
        const rPerms = data.permissions.filter(p => p.role_id === selRole);
        body.innerHTML = `
          <div class="card">
            <div class="between mb-3">
              <div class="flex">
                <label><strong>Rolni tanlang:</strong></label>
                <select class="input" id="perm-role" style="max-width:260px;">${data.roles.map(r => `<option value="${r.id}" ${r.id === selRole ? 'selected' : ''}>${AgroApp.esc(r.name)} — ${AgroApp.esc(r.description)}</option>`).join('')}</select>
              </div>
              <button class="btn btn-primary btn-sm" id="perm-save">Ruxsatlarni saqlash</button>
            </div>
            <div class="table-wrap"><table>
              <thead><tr><th>Modul</th><th>Ko'rish</th><th>Yaratish</th><th>Tahrirlash</th><th>O'chirish</th></tr></thead>
              <tbody>${rPerms.map(p => `
                <tr>
                  <td><strong>${AgroApp.esc(moduleLabels[p.module_key] || p.module_key)}</strong></td>
                  <td><input type="checkbox" data-pm="${p.module_key}" data-pa="can_view" ${p.can_view ? 'checked' : ''} /></td>
                  <td><input type="checkbox" data-pm="${p.module_key}" data-pa="can_create" ${p.can_create ? 'checked' : ''} /></td>
                  <td><input type="checkbox" data-pm="${p.module_key}" data-pa="can_edit" ${p.can_edit ? 'checked' : ''} /></td>
                  <td><input type="checkbox" data-pm="${p.module_key}" data-pa="can_delete" ${p.can_delete ? 'checked' : ''} /></td>
                </tr>`).join('')}</tbody>
            </table></div>
          </div>`;
        document.getElementById('perm-role').onchange = (e) => { selRole = Number(e.target.value); renderPerms(); };
        document.getElementById('perm-save').onclick = async () => {
          const updated = rPerms.map(p => ({
            module_key: p.module_key,
            can_view: body.querySelector(`[data-pm="${p.module_key}"][data-pa="can_view"]`).checked,
            can_create: body.querySelector(`[data-pm="${p.module_key}"][data-pa="can_create"]`).checked,
            can_edit: body.querySelector(`[data-pm="${p.module_key}"][data-pa="can_edit"]`).checked,
            can_delete: body.querySelector(`[data-pm="${p.module_key}"][data-pa="can_delete"]`).checked
          }));
          try {
            await AgroApp.api('/api/roles/permissions', { method: 'PUT', body: JSON.stringify({ role_id: selRole, permissions: updated }) });
            data = await AgroApp.api('/api/users');
            AgroApp.toast('Rol ruxsatlari saqlandi.');
          } catch (err) { AgroApp.toast(err.message, true); }
        };
      };
      renderPerms();
    } else if (tab === 'audit') {
      body.innerHTML = `<div class="card"><div class="table-wrap"><table>
        <thead><tr><th>Vaqt</th><th>Xodim</th><th>Modul</th><th>Amal</th><th>Tafsilotlar</th></tr></thead>
        <tbody>${logs.map(l => `
          <tr>
            <td>${AgroApp.esc(l.created_at)}</td>
            <td><strong>${AgroApp.esc(l.user_name)}</strong></td>
            <td><span class="badge badge-gray">${AgroApp.esc(l.module)}</span></td>
            <td>${AgroApp.esc(l.action)}</td>
            <td>${AgroApp.esc(l.details)}</td>
          </tr>`).join('')}</tbody>
      </table></div></div>`;
    } else {
      body.innerHTML = `
        <div class="grid grid-2">
          <div class="card">
            <h3 class="card-title mb-3">Ma'lumotlar bazasini zaxiralash</h3>
            <p class="muted">Barcha mahsulotlar, partiyalar, savdo va moliyaviy yozuvlarning to'liq nusxasini yaratish yoki yuklab olish.</p>
            <div class="flex mt-3">
              <button class="btn btn-primary" id="bk-create">💾 Zaxira yaratish</button>
              <button class="btn btn-secondary" id="bk-download">📥 JSON yuklab olish</button>
            </div>
            <h4 class="mt-3">Serverdagi zaxira nusxalar</h4>
            <div class="table-wrap"><table>
              <thead><tr><th>Fayl</th><th>Hajm</th><th>Sana</th><th>Amal</th></tr></thead>
              <tbody>${backups.length ? backups.map(b => `
                <tr>
                  <td><code>${AgroApp.esc(b.name)}</code></td>
                  <td>${b.size_kb} KB</td>
                  <td>${AgroApp.esc(b.created_at)}</td>
                  <td><button class="btn btn-warning btn-sm" data-restore="${AgroApp.esc(b.name)}">Tiklash</button></td>
                </tr>`).join('') : `<tr><td colspan="4" class="muted">Hali zaxira nusxa yaratilmagan</td></tr>`}
              </tbody>
            </table></div>
          </div>

          <div class="card">
            <h3 class="card-title mb-3">Fayldan tiklash (Restore)</h3>
            <p class="muted">Avval yuklab olingan <code>.json</code> zaxira faylini tanlab tizimni o'sha holatga qaytaring.</p>
            <input type="file" id="bk-file" accept=".json" class="input mt-2" />
            <div class="flex mt-3">
              <button class="btn btn-danger" id="bk-upload">⚠️ Fayldan tiklash</button>
              ${AgroApp.isLocalMode ? `<button class="btn btn-secondary" id="bk-reset-demo">🔄 Demo bazani tiklash</button>` : ''}
            </div>
          </div>
        </div>`;

      document.getElementById('bk-download').onclick = async () => {
        if (AgroApp.isLocalMode && window.AgroLocalBackend) {
          window.AgroLocalBackend.downloadBackup();
          AgroApp.toast('Zaxira JSON fayli yuklab olindi.');
        } else {
          window.location.href = '/api/backup/download?token=' + encodeURIComponent(AgroApp.state.token);
        }
      };
      document.getElementById('bk-create').onclick = async () => {
        try {
          await AgroApp.api('/api/backup/create', { method: 'POST' });
          backups = await AgroApp.api('/api/backup/list');
          AgroApp.toast('Yangi zaxira nusxa yaratildi.');
          render();
        } catch (err) { AgroApp.toast(err.message, true); }
      };
      body.querySelectorAll('[data-restore]').forEach(b => b.onclick = async () => {
        if (!confirm(`"${b.dataset.restore}" zaxira nusxasidan tiklansinmi?`)) return;
        try {
          await AgroApp.api('/api/backup/restore', { method: 'POST', body: JSON.stringify({ file: b.dataset.restore }) });
          AgroApp.toast("Ma'lumotlar bazasi muvaffaqiyatli tiklandi!");
          AgroApp.init();
        } catch (err) { AgroApp.toast(err.message, true); }
      });
      const resetBtn = document.getElementById('bk-reset-demo');
      if (resetBtn) {
        resetBtn.onclick = () => {
          if (!confirm("Brauzerdagi demo baza boshlang'ich holatga qaytarilsinmi?")) return;
          window.AgroLocalBackend.resetDemoDb();
          AgroApp.toast("Demo baza boshlang'ich holatga qaytarildi.");
          AgroApp.logout(true);
        };
      }
      document.getElementById('bk-upload').onclick = async () => {
        const f = document.getElementById('bk-file').files[0];
        if (!f) return AgroApp.toast("Avval JSON fayl tanlang.", true);
        const text = await f.text();
        try {
          await AgroApp.api('/api/backup/restore', { method: 'POST', body: JSON.stringify({ json: text }) });
          AgroApp.toast("Fayldan muvaffaqiyatli tiklandi!");
          AgroApp.init();
        } catch (err) { AgroApp.toast(err.message, true); }
      };
    }

    container.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; render(); });
  };

  const openUserModal = (u) => {
    AgroApp.openModal(u ? 'Xodimni tahrirlash' : "Yangi xodim qo'shish", `
      <div class="grid grid-2">
        <div class="form-group"><label>F.I.Sh *</label><input class="input" id="u-name" value="${AgroApp.esc(u ? u.full_name : '')}" /></div>
        <div class="form-group"><label>Login *</label><input class="input" id="u-login" value="${AgroApp.esc(u ? u.username : '')}" /></div>
        <div class="form-group"><label>Rol</label><select class="input" id="u-role">${data.roles.map(r => `<option value="${r.id}" ${u && u.role_id === r.id ? 'selected' : ''}>${AgroApp.esc(r.name)}</option>`).join('')}</select></div>
        <div class="form-group"><label>Telefon</label><input class="input" id="u-phone" value="${AgroApp.esc(u ? u.phone : '')}" /></div>
        <div class="form-group"><label>Parol ${u ? "(o'zgartirish uchun kiriting)" : '*'}</label><input type="password" class="input" id="u-pass" placeholder="${u ? '••••••••' : '123456'}" /></div>
        ${u ? `<div class="form-group"><label>Holat</label><select class="input" id="u-act"><option value="true" ${u.is_active ? 'selected' : ''}>Faol</option><option value="false" ${!u.is_active ? 'selected' : ''}>Bloklangan</option></select></div>` : ''}
      </div>
    `, `<button class="btn btn-secondary" onclick="AgroApp.closeModal()">Bekor qilish</button><button class="btn btn-primary" id="u-save">Saqlash</button>`);
    document.getElementById('u-save').onclick = async () => {
      try {
        const body = {
          full_name: document.getElementById('u-name').value,
          username: document.getElementById('u-login').value,
          role_id: Number(document.getElementById('u-role').value),
          phone: document.getElementById('u-phone').value,
          password: document.getElementById('u-pass').value,
          is_active: u ? document.getElementById('u-act').value === 'true' : true
        };
        if (u) await AgroApp.api('/api/users/' + u.id, { method: 'PUT', body: JSON.stringify(body) });
        else await AgroApp.api('/api/users', { method: 'POST', body: JSON.stringify(body) });
        AgroApp.closeModal();
        data = await AgroApp.api('/api/users');
        AgroApp.toast('Xodim saqlandi.');
        render();
      } catch (err) { AgroApp.toast(err.message, true); }
    };
  };

  render();
};
