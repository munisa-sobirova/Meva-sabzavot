window.AgroViews = window.AgroViews || {};

AgroViews.dashboard = async function (container) {
  const data = await AgroApp.api('/api/dashboard');
  const k = data.kpis;
  const c = data.charts;

  container.innerHTML = `
    <div class="formula-strip">
      <div class="formula-pill"><strong>Qoldiq:</strong> Boshlang'ich + Kirim - Sotuv - Yo'qotish + Qaytarish</div>
      <div class="formula-pill"><strong>Yalpi foyda:</strong> Sotuv tushumi - FIFO Tannarx</div>
      <div class="formula-pill"><strong>Sof foyda:</strong> Yalpi foyda - Boshqa xarajatlar</div>
    </div>

    <div class="grid grid-5 mb-3">
      <div class="kpi-card">
        <div class="kpi-top"><span class="kpi-label">Bugungi savdo</span><span class="kpi-icon">🛒</span></div>
        <div class="kpi-val" style="color:var(--primary);">${AgroApp.fmtMoney(k.today_sales)}</div>
        <div class="kpi-sub">Kunlik tushum hajmi</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-top"><span class="kpi-label">Bugungi xarid</span><span class="kpi-icon">🚚</span></div>
        <div class="kpi-val">${AgroApp.fmtMoney(k.today_purchases)}</div>
        <div class="kpi-sub">Yetkazib beruvchilardan</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-top"><span class="kpi-label">Bugungi foyda</span><span class="kpi-icon">📈</span></div>
        <div class="kpi-val" style="color:var(--accent);">${AgroApp.fmtMoney(k.today_gross_profit)}</div>
        <div class="kpi-sub">Sof foyda: ${AgroApp.fmtMoney(k.today_net_profit)}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-top"><span class="kpi-label">Ombordagi mahsulot</span><span class="kpi-icon">🏬</span></div>
        <div class="kpi-val">${k.stock_product_count} xil</div>
        <div class="kpi-sub">Jami vazn: ${AgroApp.fmtNum(k.total_stock_qty)} kg</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-top"><span class="kpi-label">Ombor qiymati</span><span class="kpi-icon">💰</span></div>
        <div class="kpi-val">${AgroApp.fmtMoney(k.total_stock_value)}</div>
        <div class="kpi-sub">FIFO tannarx bo'yicha</div>
      </div>

      <div class="kpi-card">
        <div class="kpi-top"><span class="kpi-label">Mijozlar qarzi</span><span class="kpi-icon">👥</span></div>
        <div class="kpi-val" style="color:var(--warning);">${AgroApp.fmtMoney(k.customer_debt)}</div>
        <div class="kpi-sub">Nasiya savdodan qarz</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-top"><span class="kpi-label">Yetkazib beruvchiga qarz</span><span class="kpi-icon">🧾</span></div>
        <div class="kpi-val" style="color:var(--danger);">${AgroApp.fmtMoney(k.supplier_debt)}</div>
        <div class="kpi-sub">Korxona qarzdorligi</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-top"><span class="kpi-label">Bugungi xarajatlar</span><span class="kpi-icon">💸</span></div>
        <div class="kpi-val">${AgroApp.fmtMoney(k.today_expenses)}</div>
        <div class="kpi-sub">Transport, ijara, kommunal</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-top"><span class="kpi-label">Kam qolgan mahsulot</span><span class="kpi-icon">⚠️</span></div>
        <div class="kpi-val" style="color:${k.low_stock_count > 0 ? 'var(--warning)' : 'var(--accent)'};">${k.low_stock_count} ta</div>
        <div class="kpi-sub">Minimal me'yordan kam</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-top"><span class="kpi-label">Buzilgan / yo'qotish</span><span class="kpi-icon">🗑️</span></div>
        <div class="kpi-val" style="color:var(--danger);">${AgroApp.fmtMoney(k.total_write_offs)}</div>
        <div class="kpi-sub">Bugun: ${AgroApp.fmtMoney(k.today_write_offs)}</div>
      </div>
    </div>

    <div class="grid grid-2 mb-3">
      <div class="card">
        <div class="card-header"><h3 class="card-title">Kunlik savdo grafigi (oxirgi 7 kun)</h3></div>
        ${AgroCharts.areaLine(c.daily_sales, 'sales', '#0f766e')}
      </div>
      <div class="card">
        <div class="card-header"><h3 class="card-title">Xarid va sotuv taqqoslanishi (7 kun)</h3></div>
        ${AgroCharts.barCompare(c.daily_sales, 'sales', 'purchases', 'Sotuv', 'Xarid', '#0f766e', '#f59e0b')}
      </div>
    </div>

    <div class="grid grid-3 mb-3">
      <div class="card">
        <div class="card-header"><h3 class="card-title">Oylik savdo grafigi (6 oy)</h3></div>
        ${AgroCharts.barCompare(c.monthly_sales, 'sales', 'purchases', 'Sotuv', 'Xarid', '#2563eb', '#94a3b8')}
      </div>
      <div class="card">
        <div class="card-header"><h3 class="card-title">Eng ko'p sotilgan mahsulotlar</h3></div>
        ${AgroCharts.horizontalBars(c.top_products, 'revenue', '#0f766e', " so'm")}
      </div>
      <div class="card">
        <div class="card-header"><h3 class="card-title">Mahsulotlar bo'yicha foyda</h3></div>
        ${AgroCharts.horizontalBars(c.product_profits, 'profit', '#16a34a', " so'm")}
      </div>
    </div>

    <div class="grid grid-3">
      <div class="card">
        <div class="card-header"><h3 class="card-title">Ombor qoldiqlari taqsimoti</h3></div>
        ${AgroCharts.donut(c.warehouse_stocks)}
      </div>
      <div class="card">
        <div class="card-header"><h3 class="card-title">Kam qolgan mahsulotlar (Ogohlantirish)</h3></div>
        ${data.low_stock_products.length ? `
          <div class="table-wrap"><table>
            <thead><tr><th>Mahsulot</th><th class="num">Qoldiq</th><th class="num">Min.</th></tr></thead>
            <tbody>${data.low_stock_products.map(p => `
              <tr>
                <td>${AgroApp.esc(p.image_url)} ${AgroApp.esc(p.name)}</td>
                <td class="num"><span class="badge badge-red">${AgroApp.fmtNum(p.qty)} kg</span></td>
                <td class="num">${AgroApp.fmtNum(p.min_stock)} kg</td>
              </tr>`).join('')}
            </tbody>
          </table></div>` : `<div class="empty-state">Barcha mahsulotlar yetarli miqdorda ✅</div>`}
      </div>
      <div class="card">
        <div class="card-header"><h3 class="card-title">Oxirgi sotuvlar</h3></div>
        <div class="table-wrap"><table>
          <thead><tr><th>Chek</th><th>Mijoz</th><th class="num">Summa</th><th class="num">Foyda</th></tr></thead>
          <tbody>${data.recent_sales.map(s => `
            <tr>
              <td><strong>${AgroApp.esc(s.doc_number)}</strong><br/><span class="muted" style="font-size:11px;">${AgroApp.esc(s.payment_type)}</span></td>
              <td>${AgroApp.esc(s.customer_name)}</td>
              <td class="num">${AgroApp.fmtMoney(s.total_amount)}</td>
              <td class="num" style="color:var(--accent);font-weight:600;">${AgroApp.fmtMoney(s.gross_profit)}</td>
            </tr>`).join('')}
          </tbody>
        </table></div>
      </div>
    </div>
  `;
};

// ==================== MAHSULOTLAR MODULI ====================
AgroViews.products = async function (container) {
  let products = await AgroApp.api('/api/products');
  const cats = AgroApp.state.bootstrap.categories;
  const units = AgroApp.state.bootstrap.units;
  let filterCat = '';
  let searchQ = '';

  const render = () => {
    const filtered = products.filter(p => {
      if (filterCat && String(p.category_id) !== filterCat) return false;
      if (searchQ) {
        const q = searchQ.toLowerCase();
        return p.name.toLowerCase().includes(q) || (p.barcode || '').includes(q) || (p.grade || '').toLowerCase().includes(q);
      }
      return true;
    });

    container.innerHTML = `
      <div class="card mb-3">
        <div class="between" style="flex-wrap:wrap;">
          <div class="flex" style="flex:1;min-width:260px;">
            <input class="input" id="prod-search" placeholder="Mahsulot nomi, nav yoki shtrix-kod bo'yicha qidirish..." value="${AgroApp.esc(searchQ)}" style="max-width:340px;" />
            <select class="input" id="prod-cat" style="max-width:220px;">
              <option value="">Barcha kategoriyalar</option>
              ${cats.map(c => `<option value="${c.id}" ${String(c.id) === filterCat ? 'selected' : ''}>${AgroApp.esc(c.name)}</option>`).join('')}
            </select>
          </div>
          ${AgroApp.can('products', 'create') ? `<button class="btn btn-primary" id="btn-add-prod">+ Yangi mahsulot qo'shish</button>` : ''}
        </div>
      </div>

      <div class="card">
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Mahsulot</th><th>Kategoriya</th><th>Nav</th><th>Shtrix-kod</th>
                <th class="num">Xarid narxi</th><th class="num">Sotuv narxi</th>
                <th class="num">Joriy qoldiq</th><th>Holat</th><th>Amallar</th>
              </tr>
            </thead>
            <tbody>
              ${filtered.map(p => `
                <tr>
                  <td><strong>${AgroApp.esc(p.image_url)} ${AgroApp.esc(p.name)}</strong><br/><span class="muted" style="font-size:11.5px;">${AgroApp.esc(p.note || '')}</span></td>
                  <td>${AgroApp.esc(p.category_name)}</td>
                  <td>${AgroApp.esc(p.grade)}</td>
                  <td><code>${AgroApp.esc(p.barcode)}</code></td>
                  <td class="num">${AgroApp.fmtMoney(p.purchase_price)}</td>
                  <td class="num"><strong>${AgroApp.fmtMoney(p.sale_price)}</strong></td>
                  <td class="num">
                    <span class="badge ${p.current_stock <= p.min_stock ? 'badge-red' : 'badge-green'}">${AgroApp.fmtNum(p.current_stock)} ${AgroApp.esc(p.unit_code)}</span>
                  </td>
                  <td><span class="badge ${p.is_active ? 'badge-green' : 'badge-gray'}">${p.is_active ? 'Faol' : 'Faolsiz'}</span></td>
                  <td>
                    <div class="flex" style="gap:6px;">
                      <button class="btn btn-secondary btn-sm" data-hist="${p.id}" title="Partiya va harakat tarixi">Tarix</button>
                      ${AgroApp.can('products', 'edit') ? `
                        <button class="btn btn-secondary btn-sm" data-edit="${p.id}">Tahrirlash</button>
                        <button class="btn btn-secondary btn-sm" data-toggle="${p.id}">${p.is_active ? 'Faolsizlantirish' : 'Yoqish'}</button>
                      ` : ''}
                    </div>
                  </td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    document.getElementById('prod-search').oninput = (e) => { searchQ = e.target.value; render(); document.getElementById('prod-search').focus(); };
    document.getElementById('prod-cat').onchange = (e) => { filterCat = e.target.value; render(); };
    const addBtn = document.getElementById('btn-add-prod');
    if (addBtn) addBtn.onclick = () => openProdModal(null);

    container.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => openProdModal(products.find(x => x.id === Number(b.dataset.edit))));
    container.querySelectorAll('[data-hist]').forEach(b => b.onclick = () => openProdHistory(Number(b.dataset.hist)));
    container.querySelectorAll('[data-toggle]').forEach(b => b.onclick = async () => {
      try {
        await AgroApp.api('/api/products/' + b.dataset.toggle + '/toggle', { method: 'POST' });
        products = await AgroApp.api('/api/products');
        AgroApp.toast("Mahsulot holati yangilandi.");
        render();
      } catch (err) { AgroApp.toast(err.message, true); }
    });
  };

  const openProdModal = (p) => {
    const emojis = ['🍏','🍎','🍐','🍊','🍋','🍌','🍉','🍇','🍓','🍈','🍒','🍑','🥭','🍅','🥔','🥕','🧅','🧄','🥒','🥬','🌶️','🫘'];
    AgroApp.openModal(p ? 'Mahsulotni tahrirlash' : "Yangi mahsulot qo'shish", `
      <div class="grid grid-2">
        <div class="form-group"><label>Mahsulot nomi *</label><input class="input" id="m-name" value="${AgroApp.esc(p ? p.name : '')}" /></div>
        <div class="form-group"><label>Kategoriya</label><select class="input" id="m-cat">${cats.map(c => `<option value="${c.id}" ${p && p.category_id === c.id ? 'selected' : ''}>${AgroApp.esc(c.name)}</option>`).join('')}</select></div>
        <div class="form-group"><label>Navi</label><input class="input" id="m-grade" value="${AgroApp.esc(p ? p.grade : 'Oliy nav')}" /></div>
        <div class="form-group"><label>O'lchov birligi</label><select class="input" id="m-unit">${units.map(u => `<option value="${u.id}" ${p && p.unit_id === u.id ? 'selected' : ''}>${AgroApp.esc(u.name)} (${u.code})</option>`).join('')}</select></div>
        <div class="form-group"><label>Shtrix-kod</label><input class="input" id="m-barcode" value="${AgroApp.esc(p ? p.barcode : '')}" placeholder="Bo'sh qolsa avtomatik beriladi" /></div>
        <div class="form-group"><label>Belgisi (Rasm)</label><select class="input" id="m-img">${emojis.map(em => `<option value="${em}" ${p && p.image_url === em ? 'selected' : ''}>${em}</option>`).join('')}</select></div>
        <div class="form-group"><label>Xarid narxi (so'm)</label><input type="number" class="input" id="m-pp" value="${p ? p.purchase_price : 0}" /></div>
        <div class="form-group"><label>Sotuv narxi (so'm)</label><input type="number" class="input" id="m-sp" value="${p ? p.sale_price : 0}" /></div>
        <div class="form-group"><label>Minimal qoldiq (ogohlantirish)</label><input type="number" class="input" id="m-min" value="${p ? p.min_stock : 50}" /></div>
        <div class="form-group"><label>Izoh</label><input class="input" id="m-note" value="${AgroApp.esc(p ? p.note : '')}" /></div>
      </div>
    `, `<button class="btn btn-secondary" onclick="AgroApp.closeModal()">Bekor qilish</button><button class="btn btn-primary" id="m-save">Saqlash</button>`);

    document.getElementById('m-save').onclick = async () => {
      try {
        const payload = {
          name: document.getElementById('m-name').value,
          category_id: Number(document.getElementById('m-cat').value),
          grade: document.getElementById('m-grade').value,
          unit_id: Number(document.getElementById('m-unit').value),
          barcode: document.getElementById('m-barcode').value,
          image_url: document.getElementById('m-img').value,
          purchase_price: Number(document.getElementById('m-pp').value),
          sale_price: Number(document.getElementById('m-sp').value),
          min_stock: Number(document.getElementById('m-min').value),
          note: document.getElementById('m-note').value
        };
        if (p) await AgroApp.api('/api/products/' + p.id, { method: 'PUT', body: JSON.stringify(payload) });
        else await AgroApp.api('/api/products', { method: 'POST', body: JSON.stringify(payload) });
        AgroApp.closeModal();
        products = await AgroApp.api('/api/products');
        AgroApp.toast('Mahsulot saqlandi.');
        render();
      } catch (err) { AgroApp.toast(err.message, true); }
    };
  };

  const openProdHistory = async (id) => {
    const h = await AgroApp.api('/api/products/' + id + '/history');
    AgroApp.openModal(`${h.product.image_url} ${h.product.name} — Partiya va Harakat tarixi`, `
      <h4 style="margin:0 0 8px;">Partiyalar (FIFO tartibida)</h4>
      <div class="table-wrap mb-3"><table>
        <thead><tr><th>Partiya</th><th>Ombor</th><th class="num">Boshlang'ich</th><th class="num">Qoldiq</th><th class="num">Tannarx</th><th>Sana</th></tr></thead>
        <tbody>${h.batches.map(b => `
          <tr>
            <td><strong>${AgroApp.esc(b.batch_code)}</strong></td>
            <td>${AgroApp.esc(b.warehouse_name)}</td>
            <td class="num">${AgroApp.fmtNum(b.initial_qty)} kg</td>
            <td class="num"><span class="badge ${b.remaining_qty > 0 ? 'badge-green' : 'badge-gray'}">${AgroApp.fmtNum(b.remaining_qty)} kg</span></td>
            <td class="num">${AgroApp.fmtMoney(b.cost_price)}</td>
            <td>${AgroApp.esc(b.received_at)}</td>
          </tr>`).join('')}</tbody>
      </table></div>
      <h4 style="margin:12px 0 8px;">Oxirgi harakatlar</h4>
      <div class="table-wrap"><table>
        <thead><tr><th>Tur</th><th>Hujjat</th><th>Ombor</th><th class="num">O'zgarish</th><th>Izoh</th><th>Sana</th></tr></thead>
        <tbody>${h.movements.map(m => `
          <tr>
            <td><span class="badge badge-blue">${AgroApp.esc(m.movement_type)}</span></td>
            <td>${AgroApp.esc(m.doc_number)}</td>
            <td>${AgroApp.esc(m.warehouse_name)}</td>
            <td class="num" style="color:${m.quantity_delta >= 0 ? 'var(--accent)' : 'var(--danger)'};font-weight:700;">${m.quantity_delta >= 0 ? '+' : ''}${AgroApp.fmtNum(m.quantity_delta)} kg</td>
            <td>${AgroApp.esc(m.reason)}</td>
            <td>${AgroApp.esc(m.created_at)}</td>
          </tr>`).join('')}</tbody>
      </table></div>
    `, `<button class="btn btn-secondary" onclick="AgroApp.closeModal()">Yopish</button>`, true);
  };

  render();
};

// ==================== OMBOR, PARTIYALAR (FIFO) VA INVENTARIZATSIYA ====================
AgroViews.warehouses = async function (container) {
  let tab = 'warehouses';
  let data = await AgroApp.api('/api/warehouses/overview');
  const products = await AgroApp.api('/api/products');

  const render = () => {
    container.innerHTML = `
      <div class="between mb-3" style="flex-wrap:wrap;">
        <div class="tabs" style="margin-bottom:0;border:none;">
          <button class="tab-btn ${tab === 'warehouses' ? 'active' : ''}" data-tab="warehouses">Omborlar</button>
          <button class="tab-btn ${tab === 'batches' ? 'active' : ''}" data-tab="batches">Partiyalar (FIFO)</button>
          <button class="tab-btn ${tab === 'movements' ? 'active' : ''}" data-tab="movements">Kirim-Chiqim tarixi</button>
          <button class="tab-btn ${tab === 'inventory' ? 'active' : ''}" data-tab="inventory">Inventarizatsiya</button>
        </div>
        <div class="flex">
          ${AgroApp.can('warehouses', 'create') ? `
            <button class="btn btn-secondary btn-sm" id="btn-transfer">⇄ Omborlararo ko'chirish</button>
            <button class="btn btn-secondary btn-sm" id="btn-inv">📋 Inventarizatsiya</button>
            <button class="btn btn-primary btn-sm" id="btn-new-wh">+ Yangi ombor</button>
          ` : ''}
        </div>
      </div>
      <div id="wh-body"></div>
    `;

    const body = document.getElementById('wh-body');
    if (tab === 'warehouses') {
      body.innerHTML = `<div class="grid grid-2">` + data.warehouses.map(w => `
        <div class="card">
          <div class="between mb-3">
            <div>
              <h3 class="card-title">🏬 ${AgroApp.esc(w.name)}</h3>
              <div class="muted" style="font-size:12.5px;">${AgroApp.esc(w.address)} | Mas'ul: <strong>${AgroApp.esc(w.responsible_name)}</strong></div>
            </div>
            <div style="text-align:right;">
              <div style="font-weight:800;color:var(--primary);font-size:17px;">${AgroApp.fmtNum(w.total_qty)} kg</div>
              <div class="muted" style="font-size:12px;">Qiymati: ${AgroApp.fmtMoney(w.total_value)}</div>
            </div>
          </div>
          <div class="table-wrap"><table>
            <thead><tr><th>Mahsulot</th><th class="num">Qoldiq</th><th class="num">Qiymati</th></tr></thead>
            <tbody>${w.items.length ? w.items.map(it => `
              <tr>
                <td>${AgroApp.esc(it.image_url)} ${AgroApp.esc(it.product_name)}</td>
                <td class="num"><strong>${AgroApp.fmtNum(it.qty)} kg</strong></td>
                <td class="num">${AgroApp.fmtMoney(it.value)}</td>
              </tr>`).join('') : `<tr><td colspan="3" class="muted">Omborda mahsulot yo'q</td></tr>`}
            </tbody>
          </table></div>
        </div>`).join('') + `</div>`;
    } else if (tab === 'batches') {
      body.innerHTML = `
        <div class="formula-strip"><div class="formula-pill"><strong>FIFO usuli:</strong> Birinchi kirgan partiya birinchi sotiladi va tannarxi avtomatik hisoblanadi.</div></div>
        <div class="card"><div class="table-wrap"><table>
          <thead><tr><th>Partiya</th><th>Mahsulot</th><th>Ombor</th><th class="num">Boshlang'ich</th><th class="num">Qolgan</th><th class="num">Xarid narxi</th><th class="num">Qoldiq qiymati</th><th>Kirim sanasi</th></tr></thead>
          <tbody>${data.batches.map(b => `
            <tr>
              <td><strong>${AgroApp.esc(b.batch_code)}</strong></td>
              <td>${AgroApp.esc(b.product_name)}</td>
              <td>${AgroApp.esc(b.warehouse_name)}</td>
              <td class="num">${AgroApp.fmtNum(b.initial_qty)} kg</td>
              <td class="num"><span class="badge ${b.remaining_qty > 0 ? 'badge-green' : 'badge-gray'}">${AgroApp.fmtNum(b.remaining_qty)} kg</span></td>
              <td class="num">${AgroApp.fmtMoney(b.cost_price)}</td>
              <td class="num">${AgroApp.fmtMoney(b.stock_value)}</td>
              <td>${AgroApp.esc(b.received_at)}</td>
            </tr>`).join('')}</tbody>
        </table></div></div>`;
    } else if (tab === 'movements') {
      body.innerHTML = `<div class="card"><div class="table-wrap"><table>
        <thead><tr><th>Tur</th><th>Hujjat</th><th>Mahsulot</th><th>Ombor</th><th class="num">Miqdor</th><th>Sabab / Partiya</th><th>Mas'ul</th><th>Sana</th></tr></thead>
        <tbody>${data.movements.map(m => `
          <tr>
            <td><span class="badge badge-blue">${AgroApp.esc(m.movement_type)}</span></td>
            <td><code>${AgroApp.esc(m.doc_number)}</code></td>
            <td><strong>${AgroApp.esc(m.product_name)}</strong></td>
            <td>${AgroApp.esc(m.warehouse_name)}</td>
            <td class="num" style="color:${m.quantity_delta >= 0 ? 'var(--accent)' : 'var(--danger)'};font-weight:700;">${m.quantity_delta >= 0 ? '+' : ''}${AgroApp.fmtNum(m.quantity_delta)} kg</td>
            <td>${AgroApp.esc(m.reason)}</td>
            <td>${AgroApp.esc(m.user_name)}</td>
            <td>${AgroApp.esc(m.created_at)}</td>
          </tr>`).join('')}</tbody>
      </table></div></div>`;
    } else {
      body.innerHTML = `<div class="card"><div class="table-wrap"><table>
        <thead><tr><th>Hujjat</th><th>Ombor</th><th>Mahsulot</th><th class="num">Dasturda</th><th class="num">Haqiqiy</th><th class="num">Farq</th><th>Izoh</th><th>Xodim</th><th>Sana</th></tr></thead>
        <tbody>${data.inventory_checks.map(i => `
          <tr>
            <td><strong>${AgroApp.esc(i.doc_number)}</strong></td>
            <td>${AgroApp.esc(i.warehouse_name)}</td>
            <td>${AgroApp.esc(i.product_name)}</td>
            <td class="num">${AgroApp.fmtNum(i.system_qty)} kg</td>
            <td class="num">${AgroApp.fmtNum(i.actual_qty)} kg</td>
            <td class="num"><span class="badge ${i.diff_qty === 0 ? 'badge-green' : (i.diff_qty > 0 ? 'badge-blue' : 'badge-red')}">${i.diff_qty > 0 ? '+' : ''}${AgroApp.fmtNum(i.diff_qty)} kg</span></td>
            <td>${AgroApp.esc(i.note)}</td>
            <td>${AgroApp.esc(i.user_name)}</td>
            <td>${AgroApp.esc(i.checked_at)}</td>
          </tr>`).join('')}</tbody>
      </table></div></div>`;
    }

    container.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; render(); });

    const btnWh = document.getElementById('btn-new-wh');
    if (btnWh) btnWh.onclick = () => {
      AgroApp.openModal("Yangi ombor yaratish", `
        <div class="form-group"><label>Ombor nomi *</label><input class="input" id="wh-name" placeholder="Masalan: Qo'yliq sovutkich ombori" /></div>
        <div class="form-group"><label>Manzili</label><input class="input" id="wh-addr" /></div>
      `, `<button class="btn btn-secondary" onclick="AgroApp.closeModal()">Bekor qilish</button><button class="btn btn-primary" id="wh-save">Yaratish</button>`);
      document.getElementById('wh-save').onclick = async () => {
        try {
          await AgroApp.api('/api/warehouses', { method: 'POST', body: JSON.stringify({ name: document.getElementById('wh-name').value, address: document.getElementById('wh-addr').value }) });
          AgroApp.closeModal();
          AgroApp.state.bootstrap = await AgroApp.api('/api/bootstrap');
          data = await AgroApp.api('/api/warehouses/overview');
          AgroApp.toast("Yangi ombor qo'shildi.");
          render();
        } catch (err) { AgroApp.toast(err.message, true); }
      };
    };

    const btnTr = document.getElementById('btn-transfer');
    if (btnTr) btnTr.onclick = () => {
      const whOpts = data.warehouses.map(w => `<option value="${w.id}">${AgroApp.esc(w.name)}</option>`).join('');
      AgroApp.openModal("Omborlararo mahsulot ko'chirish", `
        <div class="grid grid-2">
          <div class="form-group"><label>Qaysi ombordan</label><select class="input" id="tr-from">${whOpts}</select></div>
          <div class="form-group"><label>Qaysi omborga</label><select class="input" id="tr-to">${data.warehouses.map((w, idx) => `<option value="${w.id}" ${idx === 1 ? 'selected' : ''}>${AgroApp.esc(w.name)}</option>`).join('')}</select></div>
        </div>
        <div class="grid grid-2">
          <div class="form-group"><label>Mahsulot</label><select class="input" id="tr-prod">${products.map(p => `<option value="${p.id}">${AgroApp.esc(p.name)}</option>`).join('')}</select></div>
          <div class="form-group"><label>Miqdor (kg)</label><input type="number" step="0.1" class="input" id="tr-qty" value="10" /></div>
        </div>
        <div class="form-group"><label>Izoh</label><input class="input" id="tr-note" value="Filiallar o'rtasida taqsimot" /></div>
      `, `<button class="btn btn-secondary" onclick="AgroApp.closeModal()">Bekor qilish</button><button class="btn btn-primary" id="tr-save">Ko'chirish</button>`);
      document.getElementById('tr-save').onclick = async () => {
        try {
          await AgroApp.api('/api/warehouses/transfer', {
            method: 'POST',
            body: JSON.stringify({
              from_warehouse_id: Number(document.getElementById('tr-from').value),
              to_warehouse_id: Number(document.getElementById('tr-to').value),
              product_id: Number(document.getElementById('tr-prod').value),
              quantity: Number(document.getElementById('tr-qty').value),
              note: document.getElementById('tr-note').value
            })
          });
          AgroApp.closeModal();
          data = await AgroApp.api('/api/warehouses/overview');
          AgroApp.toast("Mahsulot ko'chirildi.");
          render();
        } catch (err) { AgroApp.toast(err.message, true); }
      };
    };

    const btnInv = document.getElementById('btn-inv');
    if (btnInv) btnInv.onclick = () => {
      AgroApp.openModal("Inventarizatsiya hujjati yaratish", `
        <div class="grid grid-2">
          <div class="form-group"><label>Ombor</label><select class="input" id="inv-wh">${data.warehouses.map(w => `<option value="${w.id}">${AgroApp.esc(w.name)}</option>`).join('')}</select></div>
          <div class="form-group"><label>Mahsulot</label><select class="input" id="inv-prod">${products.map(p => `<option value="${p.id}">${AgroApp.esc(p.name)}</option>`).join('')}</select></div>
        </div>
        <div class="form-group"><label>Ombordagi haqiqiy o'lchangan miqdor (kg)</label><input type="number" step="0.1" class="input" id="inv-qty" value="0" /></div>
        <div class="form-group"><label>Izoh / Sabab</label><input class="input" id="inv-note" placeholder="Qayta tarozidan o'tkazish natijasi" /></div>
      `, `<button class="btn btn-secondary" onclick="AgroApp.closeModal()">Bekor qilish</button><button class="btn btn-primary" id="inv-save">Tasdiqlash</button>`);
      document.getElementById('inv-save').onclick = async () => {
        try {
          await AgroApp.api('/api/inventory', {
            method: 'POST',
            body: JSON.stringify({
              warehouse_id: Number(document.getElementById('inv-wh').value),
              product_id: Number(document.getElementById('inv-prod').value),
              actual_qty: Number(document.getElementById('inv-qty').value),
              note: document.getElementById('inv-note').value
            })
          });
          AgroApp.closeModal();
          data = await AgroApp.api('/api/warehouses/overview');
          tab = 'inventory';
          AgroApp.toast("Inventarizatsiya saqlandi.");
          render();
        } catch (err) { AgroApp.toast(err.message, true); }
      };
    };
  };

  render();
};
