window.AgroViews = window.AgroViews || {};

// ==================== SAVDO MODULI (POS + TARIX + QAYTARISH) ====================
AgroViews.sales = async function (container) {
  let tab = AgroApp.can('sales', 'create') ? 'pos' : 'history';
  let [products, customers, salesData] = await Promise.all([
    AgroApp.api('/api/products'),
    AgroApp.api('/api/customers'),
    AgroApp.api('/api/sales')
  ]);
  const warehouses = AgroApp.state.bootstrap.warehouses;
  let selectedWh = warehouses[0] ? warehouses[0].id : 1;
  let searchQ = '';
  let cart = [];
  let payType = 'NAQD';

  const addToCart = (prod) => {
    if (!prod || !prod.is_active) return;
    if (prod.current_stock <= 0) {
      AgroApp.toast(`"${prod.name}" omborda qolmagan!`, true);
      return;
    }
    const existing = cart.find(c => c.product_id === prod.id);
    if (existing) existing.quantity = Math.round((existing.quantity + 1) * 100) / 100;
    else cart.push({ product_id: prod.id, name: prod.name, image_url: prod.image_url, quantity: 1, sale_price: prod.sale_price, max_stock: prod.current_stock });
    render();
  };

  const render = () => {
    container.innerHTML = `
      <div class="between mb-3" style="flex-wrap:wrap;">
        <div class="tabs" style="margin-bottom:0;border:none;">
          ${AgroApp.can('sales', 'create') ? `<button class="tab-btn ${tab === 'pos' ? 'active' : ''}" data-tab="pos">🛒 Savdo oynasi (POS)</button>` : ''}
          <button class="tab-btn ${tab === 'history' ? 'active' : ''}" data-tab="history">🧾 Sotuvlar tarixi (${salesData.sales.length})</button>
          <button class="tab-btn ${tab === 'returns' ? 'active' : ''}" data-tab="returns">↩️ Qaytarishlar (${salesData.returns.length})</button>
        </div>
        ${AgroApp.can('sales', 'create') ? `<button class="btn btn-secondary btn-sm" id="btn-new-ret">+ Qaytarish rasmiylashtirish</button>` : ''}
      </div>
      <div id="sales-body"></div>
    `;

    const body = document.getElementById('sales-body');
    if (tab === 'pos') {
      const activeProds = products.filter(p => p.is_active && (!searchQ || p.name.toLowerCase().includes(searchQ.toLowerCase()) || (p.barcode || '').includes(searchQ)));
      const sub = cart.reduce((s, c) => s + c.quantity * c.sale_price, 0);

      body.innerHTML = `
        <div class="pos-grid">
          <div class="card">
            <div class="between mb-3" style="flex-wrap:wrap;">
              <input class="input" id="pos-search" placeholder="Mahsulot qidirish yoki shtrix-kod (Enter)..." value="${AgroApp.esc(searchQ)}" style="flex:1;min-width:220px;" />
              <select class="input" id="pos-wh" style="max-width:240px;">
                ${warehouses.map(w => `<option value="${w.id}" ${w.id === selectedWh ? 'selected' : ''}>🏬 ${AgroApp.esc(w.name)}</option>`).join('')}
              </select>
            </div>
            <div class="pos-products">
              ${activeProds.map(p => `
                <div class="pos-tile ${p.current_stock <= 0 ? 'out' : ''}" data-add="${p.id}">
                  <div class="between"><span class="pos-emoji">${AgroApp.esc(p.image_url)}</span><span class="badge ${p.current_stock > p.min_stock ? 'badge-green' : 'badge-amber'}">${AgroApp.fmtNum(p.current_stock)} ${p.unit_code}</span></div>
                  <div class="pos-name">${AgroApp.esc(p.name)}</div>
                  <div class="muted" style="font-size:11.5px;">${AgroApp.esc(p.grade)} • ${AgroApp.esc(p.barcode)}</div>
                  <div class="pos-price">${AgroApp.fmtMoney(p.sale_price)} / ${p.unit_code}</div>
                </div>`).join('')}
            </div>
          </div>

          <div class="card" style="position:sticky;top:78px;">
            <div class="card-header">
              <h3 class="card-title">Savat (${cart.length} xil)</h3>
              ${cart.length ? `<button class="btn btn-secondary btn-sm" id="pos-clear">Tozalash</button>` : ''}
            </div>
            <div id="pos-cart-items" style="max-height:290px;overflow-y:auto;margin-bottom:12px;">
              ${cart.length ? cart.map((c, idx) => `
                <div style="padding:8px 0;border-bottom:1px solid var(--border);">
                  <div class="between">
                    <strong>${AgroApp.esc(c.image_url)} ${AgroApp.esc(c.name)}</strong>
                    <button class="btn btn-secondary btn-sm" data-rm="${idx}" style="padding:2px 7px;">✕</button>
                  </div>
                  <div class="flex mt-2" style="gap:8px;">
                    <div style="flex:1;"><label style="font-size:11px;" class="muted">Miqdor (kg)</label><input type="number" step="0.1" min="0.1" class="input" data-qty="${idx}" value="${c.quantity}" style="padding:5px 8px;" /></div>
                    <div style="flex:1;"><label style="font-size:11px;" class="muted">Narx (so'm)</label><input type="number" min="0" class="input" data-prc="${idx}" value="${c.sale_price}" style="padding:5px 8px;" /></div>
                    <div style="min-width:95px;text-align:right;"><label style="font-size:11px;" class="muted">Jami</label><div style="font-weight:700;padding-top:6px;">${AgroApp.fmtNum(c.quantity * c.sale_price)}</div></div>
                  </div>
                </div>`).join('') : `<div class="empty-state">Chap tomondan mahsulot tanlang yoki shtrix-kod kiriting</div>`}
            </div>

            <div class="grid grid-2">
              <div class="form-group">
                <label>Mijoz</label>
                <select class="input" id="pos-cust">
                  ${customers.map(c => `<option value="${c.id}">${AgroApp.esc(c.name)} ${c.debt_amount > 0 ? '(Qarz: ' + AgroApp.fmtNum(c.debt_amount) + ')' : ''}</option>`).join('')}
                </select>
              </div>
              <div class="form-group">
                <label>To'lov turi</label>
                <select class="input" id="pos-paytype">
                  <option value="NAQD" ${payType === 'NAQD' ? 'selected' : ''}>Naqd savdo</option>
                  <option value="KARTA" ${payType === 'KARTA' ? 'selected' : ''}>Plastik karta</option>
                  <option value="BANK" ${payType === 'BANK' ? 'selected' : ''}>Bank o'tkazmasi</option>
                  <option value="NASIYA" ${payType === 'NASIYA' ? 'selected' : ''}>Nasiyaga savdo</option>
                  <option value="ARALASH" ${payType === 'ARALASH' ? 'selected' : ''}>Aralash to'lov</option>
                </select>
              </div>
            </div>

            <div id="pos-mixed" style="display:${payType === 'ARALASH' ? 'grid' : 'none'};grid-template-columns:1fr 1fr 1fr;gap:8px;margin-bottom:10px;">
              <div><label style="font-size:11px;">Naqd</label><input type="number" class="input" id="mix-cash" value="0" /></div>
              <div><label style="font-size:11px;">Karta</label><input type="number" class="input" id="mix-card" value="0" /></div>
              <div><label style="font-size:11px;">Bank</label><input type="number" class="input" id="mix-bank" value="0" /></div>
            </div>

            <div class="between mb-3">
              <span class="muted">Chegirma (so'm):</span>
              <input type="number" class="input" id="pos-disc" value="0" style="max-width:140px;text-align:right;padding:6px 10px;" />
            </div>

            <div class="between" style="font-size:18px;font-weight:800;padding:10px 0;border-top:2px solid var(--border);">
              <span>JAMI TO'LOVGA:</span>
              <span id="pos-total" style="color:var(--primary);">${AgroApp.fmtMoney(sub)}</span>
            </div>

            <button class="btn btn-primary" id="pos-checkout" style="width:100%;padding:12px;font-size:15px;">✅ Sotuvni yakunlash va Chek chiqarish</button>
          </div>
        </div>
      `;

      const searchEl = document.getElementById('pos-search');
      searchEl.oninput = (e) => { searchQ = e.target.value; render(); document.getElementById('pos-search').focus(); };
      searchEl.onkeydown = (e) => {
        if (e.key === 'Enter' && searchQ.trim()) {
          const byBar = products.find(p => p.barcode === searchQ.trim());
          if (byBar) { searchQ = ''; addToCart(byBar); }
        }
      };
      document.getElementById('pos-wh').onchange = (e) => { selectedWh = Number(e.target.value); };
      body.querySelectorAll('[data-add]').forEach(el => el.onclick = () => addToCart(products.find(p => p.id === Number(el.dataset.add))));
      const clr = document.getElementById('pos-clear');
      if (clr) clr.onclick = () => { cart = []; render(); };

      body.querySelectorAll('[data-rm]').forEach(el => el.onclick = () => { cart.splice(Number(el.dataset.rm), 1); render(); });
      const recalcTotal = () => {
        const s = cart.reduce((a, c) => a + c.quantity * c.sale_price, 0);
        const d = Number(document.getElementById('pos-disc').value || 0);
        document.getElementById('pos-total').textContent = AgroApp.fmtMoney(Math.max(0, s - d));
      };
      body.querySelectorAll('[data-qty]').forEach(el => el.oninput = (e) => {
        const idx = Number(el.dataset.qty);
        cart[idx].quantity = Number(e.target.value || 0);
        recalcTotal();
      });
      body.querySelectorAll('[data-prc]').forEach(el => el.oninput = (e) => {
        const idx = Number(el.dataset.prc);
        cart[idx].sale_price = Number(e.target.value || 0);
        recalcTotal();
      });
      document.getElementById('pos-disc').oninput = recalcTotal;
      document.getElementById('pos-paytype').onchange = (e) => {
        payType = e.target.value;
        document.getElementById('pos-mixed').style.display = payType === 'ARALASH' ? 'grid' : 'none';
      };

      document.getElementById('pos-checkout').onclick = async () => {
        try {
          const payload = {
            customer_id: Number(document.getElementById('pos-cust').value),
            warehouse_id: selectedWh,
            discount: Number(document.getElementById('pos-disc').value || 0),
            payment_type: payType,
            cash_amount: Number(document.getElementById('mix-cash').value || 0),
            card_amount: Number(document.getElementById('mix-card').value || 0),
            bank_amount: Number(document.getElementById('mix-bank').value || 0),
            items: cart.map(c => ({ product_id: c.product_id, quantity: c.quantity, sale_price: c.sale_price }))
          };
          const receipt = await AgroApp.api('/api/sales', { method: 'POST', body: JSON.stringify(payload) });
          cart = [];
          [products, customers, salesData] = await Promise.all([
            AgroApp.api('/api/products'),
            AgroApp.api('/api/customers'),
            AgroApp.api('/api/sales')
          ]);
          AgroApp.toast('Sotuv muvaffaqiyatli yakunlandi!');
          render();
          AgroExport.printReceipt(receipt);
        } catch (err) { AgroApp.toast(err.message, true); }
      };
    } else if (tab === 'history') {
      body.innerHTML = `<div class="card"><div class="table-wrap"><table>
        <thead><tr><th>Chek raqami</th><th>Sana</th><th>Mijoz</th><th>Ombor</th><th>To'lov</th><th class="num">Summa</th><th class="num">To'langan</th><th class="num">Qarz</th><th class="num">Foyda (FIFO)</th><th>Chek</th></tr></thead>
        <tbody>${salesData.sales.map(s => `
          <tr>
            <td><strong>${AgroApp.esc(s.doc_number)}</strong></td>
            <td>${AgroApp.esc(s.sale_date)}</td>
            <td>${AgroApp.esc(s.customer_name)}</td>
            <td>${AgroApp.esc(s.warehouse_name)}</td>
            <td><span class="badge badge-blue">${AgroApp.esc(s.payment_type)}</span></td>
            <td class="num"><strong>${AgroApp.fmtMoney(s.total_amount)}</strong></td>
            <td class="num">${AgroApp.fmtMoney(s.paid_amount)}</td>
            <td class="num" style="color:${s.debt_amount > 0 ? 'var(--danger)' : 'inherit'};">${AgroApp.fmtMoney(s.debt_amount)}</td>
            <td class="num" style="color:var(--accent);font-weight:700;">${AgroApp.fmtMoney(s.gross_profit)}</td>
            <td><button class="btn btn-secondary btn-sm" data-print="${s.id}">🖨️</button></td>
          </tr>`).join('')}</tbody>
      </table></div></div>`;

      body.querySelectorAll('[data-print]').forEach(btn => btn.onclick = () => {
        const s = salesData.sales.find(x => x.id === Number(btn.dataset.print));
        if (s) AgroExport.printReceipt({ sale: s, customer_name: s.customer_name, warehouse_name: s.warehouse_name, items: s.items });
      });
    } else {
      body.innerHTML = `<div class="card"><div class="table-wrap"><table>
        <thead><tr><th>Hujjat</th><th>Turi</th><th>Mahsulot</th><th>Ombor</th><th class="num">Miqdor</th><th class="num">Summa</th><th>Sabab</th><th>Xodim</th><th>Sana</th></tr></thead>
        <tbody>${salesData.returns.map(r => `
          <tr>
            <td><strong>${AgroApp.esc(r.doc_number)}</strong></td>
            <td><span class="badge ${r.return_type === 'MIJOZDAN' ? 'badge-amber' : 'badge-blue'}">${AgroApp.esc(r.return_type)}</span></td>
            <td>${AgroApp.esc(r.product_name)}</td>
            <td>${AgroApp.esc(r.warehouse_name)}</td>
            <td class="num">${AgroApp.fmtNum(r.quantity)} kg</td>
            <td class="num">${AgroApp.fmtMoney(r.total_amount)}</td>
            <td>${AgroApp.esc(r.reason)}</td>
            <td>${AgroApp.esc(r.user_name)}</td>
            <td>${AgroApp.esc(r.created_at)}</td>
          </tr>`).join('')}</tbody>
      </table></div></div>`;
    }

    container.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; render(); });
    const retBtn = document.getElementById('btn-new-ret');
    if (retBtn) retBtn.onclick = () => {
      AgroApp.openModal("Mahsulot qaytarishni rasmiylashtirish", `
        <div class="grid grid-2">
          <div class="form-group"><label>Qaytarish turi</label>
            <select class="input" id="r-type">
              <option value="MIJOZDAN">Mijozdan qaytgan (omborga qo'shiladi)</option>
              <option value="YETKAZIB_BERUVCHIGA">Yetkazib beruvchiga qaytarish (ombordan ayiriladi)</option>
            </select>
          </div>
          <div class="form-group"><label>Ombor</label><select class="input" id="r-wh">${warehouses.map(w => `<option value="${w.id}">${AgroApp.esc(w.name)}</option>`).join('')}</select></div>
          <div class="form-group"><label>Mahsulot</label><select class="input" id="r-prod">${products.map(p => `<option value="${p.id}">${AgroApp.esc(p.name)}</option>`).join('')}</select></div>
          <div class="form-group"><label>Miqdor (kg)</label><input type="number" step="0.1" class="input" id="r-qty" value="5" /></div>
          <div class="form-group"><label>Birlik narxi (so'm)</label><input type="number" class="input" id="r-prc" value="12000" /></div>
          <div class="form-group"><label>Sabab</label><input class="input" id="r-rsn" value="Sifat yoki ortiqcha miqdor sababli qaytarish" /></div>
        </div>
      `, `<button class="btn btn-secondary" onclick="AgroApp.closeModal()">Bekor qilish</button><button class="btn btn-primary" id="r-save">Saqlash</button>`);
      document.getElementById('r-save').onclick = async () => {
        try {
          await AgroApp.api('/api/returns', {
            method: 'POST',
            body: JSON.stringify({
              return_type: document.getElementById('r-type').value,
              warehouse_id: Number(document.getElementById('r-wh').value),
              product_id: Number(document.getElementById('r-prod').value),
              quantity: Number(document.getElementById('r-qty').value),
              unit_price: Number(document.getElementById('r-prc').value),
              reason: document.getElementById('r-rsn').value
            })
          });
          AgroApp.closeModal();
          salesData = await AgroApp.api('/api/sales');
          products = await AgroApp.api('/api/products');
          tab = 'returns';
          AgroApp.toast('Qaytarish hujjati saqlandi.');
          render();
        } catch (err) { AgroApp.toast(err.message, true); }
      };
    };
  };

  render();
};

// ==================== XARID MODULI ====================
AgroViews.purchases = async function (container) {
  let [purchases, suppliers, products] = await Promise.all([
    AgroApp.api('/api/purchases'),
    AgroApp.api('/api/suppliers'),
    AgroApp.api('/api/products')
  ]);
  const warehouses = AgroApp.state.bootstrap.warehouses;
  const cashboxes = AgroApp.state.bootstrap.cashboxes;

  const render = () => {
    container.innerHTML = `
      <div class="between mb-3">
        <div class="muted">Yetkazib beruvchilardan mahsulot xaridi — tasdiqlanganda yangi FIFO partiya avtomatik yaratiladi.</div>
        ${AgroApp.can('purchases', 'create') ? `<button class="btn btn-primary" id="btn-new-pur">+ Yangi xarid yaratish</button>` : ''}
      </div>
      <div class="card"><div class="table-wrap"><table>
        <thead><tr><th>Hujjat</th><th>Sana</th><th>Yetkazib beruvchi</th><th>Ombor</th><th>Tarkibi</th><th class="num">Jami</th><th class="num">To'langan</th><th class="num">Qarz</th><th>Holat</th><th>Amal</th></tr></thead>
        <tbody>${purchases.map(p => `
          <tr>
            <td><strong>${AgroApp.esc(p.doc_number)}</strong></td>
            <td>${AgroApp.esc(p.purchase_date)}</td>
            <td>${AgroApp.esc(p.supplier_name)}</td>
            <td>${AgroApp.esc(p.warehouse_name)}</td>
            <td>${p.items.map(i => `${AgroApp.esc(i.product_name)} (${AgroApp.fmtNum(i.quantity)} kg)`).join(', ')}</td>
            <td class="num"><strong>${AgroApp.fmtMoney(p.total_amount)}</strong></td>
            <td class="num">${AgroApp.fmtMoney(p.paid_amount)}</td>
            <td class="num" style="color:${p.debt_amount > 0 ? 'var(--danger)' : 'inherit'};">${AgroApp.fmtMoney(p.debt_amount)}</td>
            <td><span class="badge ${p.status === 'TASDIQLANGAN' ? 'badge-green' : 'badge-red'}">${AgroApp.esc(p.status)}</span></td>
            <td>${p.status === 'TASDIQLANGAN' && AgroApp.can('purchases', 'edit') ? `<button class="btn btn-danger btn-sm" data-cancel="${p.id}">Bekor qilish</button>` : '-'}</td>
          </tr>`).join('')}</tbody>
      </table></div></div>
    `;

    const addBtn = document.getElementById('btn-new-pur');
    if (addBtn) addBtn.onclick = openPurchaseModal;

    container.querySelectorAll('[data-cancel]').forEach(b => b.onclick = async () => {
      if (!confirm("Haqiqatan ham ushbu xaridni bekor qilmoqchimisiz? Ombor va moliya qayta hisoblanadi.")) return;
      try {
        await AgroApp.api('/api/purchases/' + b.dataset.cancel + '/cancel', { method: 'POST' });
        purchases = await AgroApp.api('/api/purchases');
        AgroApp.toast('Xarid xavfsiz bekor qilindi.');
        render();
      } catch (err) { AgroApp.toast(err.message, true); }
    });
  };

  const openPurchaseModal = () => {
    let draftItems = [{ product_id: products[0]?.id || 1, quantity: 100, unit_price: products[0]?.purchase_price || 5000 }];

    const renderModalBody = () => {
      const rowsHtml = draftItems.map((it, idx) => `
        <div class="grid" style="grid-template-columns:1.5fr 0.7fr 0.9fr auto;gap:8px;margin-bottom:8px;align-items:end;">
          <div><label style="font-size:11px;">Mahsulot</label><select class="input" data-pi="${idx}">${products.map(p => `<option value="${p.id}" ${p.id === it.product_id ? 'selected' : ''}>${AgroApp.esc(p.name)}</option>`).join('')}</select></div>
          <div><label style="font-size:11px;">Miqdor (kg)</label><input type="number" step="0.1" class="input" data-pq="${idx}" value="${it.quantity}" /></div>
          <div><label style="font-size:11px;">Xarid narxi</label><input type="number" class="input" data-pp="${idx}" value="${it.unit_price}" /></div>
          <button class="btn btn-secondary btn-sm" data-prm="${idx}" style="height:38px;">✕</button>
        </div>`).join('');
      document.getElementById('pur-items-box').innerHTML = rowsHtml;

      document.querySelectorAll('[data-pi]').forEach(el => el.onchange = (e) => {
        const i = Number(el.dataset.pi);
        draftItems[i].product_id = Number(e.target.value);
        const prod = products.find(p => p.id === draftItems[i].product_id);
        if (prod) draftItems[i].unit_price = prod.purchase_price;
        renderModalBody();
        recalcPur();
      });
      document.querySelectorAll('[data-pq]').forEach(el => el.oninput = (e) => { draftItems[Number(el.dataset.pq)].quantity = Number(e.target.value || 0); recalcPur(); });
      document.querySelectorAll('[data-pp]').forEach(el => el.oninput = (e) => { draftItems[Number(el.dataset.pp)].unit_price = Number(e.target.value || 0); recalcPur(); });
      document.querySelectorAll('[data-prm]').forEach(el => el.onclick = () => { if (draftItems.length > 1) { draftItems.splice(Number(el.dataset.prm), 1); renderModalBody(); recalcPur(); } });
    };

    const recalcPur = () => {
      const sub = draftItems.reduce((s, i) => s + i.quantity * i.unit_price, 0);
      const disc = Number(document.getElementById('p-disc').value || 0);
      const tr = Number(document.getElementById('p-tr').value || 0);
      const ex = Number(document.getElementById('p-ex').value || 0);
      const tot = Math.max(0, sub - disc + tr + ex);
      const paid = Number(document.getElementById('p-paid').value || 0);
      document.getElementById('p-tot-lbl').textContent = AgroApp.fmtMoney(tot);
      document.getElementById('p-debt-lbl').textContent = AgroApp.fmtMoney(Math.max(0, tot - paid));
    };

    AgroApp.openModal("Yangi xarid hujjati", `
      <div class="grid grid-3">
        <div class="form-group"><label>Yetkazib beruvchi</label><select class="input" id="p-sup">${suppliers.map(s => `<option value="${s.id}">${AgroApp.esc(s.name)}</option>`).join('')}</select></div>
        <div class="form-group"><label>Qabul qiluvchi ombor</label><select class="input" id="p-wh">${warehouses.map(w => `<option value="${w.id}">${AgroApp.esc(w.name)}</option>`).join('')}</select></div>
        <div class="form-group"><label>Sana</label><input type="date" class="input" id="p-date" value="${new Date().toISOString().slice(0, 10)}" /></div>
      </div>
      <div class="between mb-3"><strong>Mahsulotlar tarkibi</strong><button class="btn btn-secondary btn-sm" id="p-add-row">+ Qator qo'shish</button></div>
      <div id="pur-items-box"></div>
      <div class="grid grid-3 mt-3">
        <div class="form-group"><label>Chegirma (so'm)</label><input type="number" class="input" id="p-disc" value="0" /></div>
        <div class="form-group"><label>Transport xarajati</label><input type="number" class="input" id="p-tr" value="0" /></div>
        <div class="form-group"><label>Qo'shimcha xarajat</label><input type="number" class="input" id="p-ex" value="0" /></div>
        <div class="form-group"><label>To'langan summa</label><input type="number" class="input" id="p-paid" value="0" /></div>
        <div class="form-group"><label>Kassa (to'lov uchun)</label><select class="input" id="p-cb">${cashboxes.map(c => `<option value="${c.id}">${AgroApp.esc(c.name)} (${AgroApp.fmtNum(c.balance)})</option>`).join('')}</select></div>
        <div class="form-group"><label>Izoh</label><input class="input" id="p-note" /></div>
      </div>
      <div class="between" style="padding:10px;background:var(--surface-2);border-radius:8px;">
        <span>Jami summa: <strong id="p-tot-lbl">0</strong></span>
        <span>Qolgan qarz: <strong id="p-debt-lbl" style="color:var(--danger);">0</strong></span>
      </div>
    `, `<button class="btn btn-secondary" onclick="AgroApp.closeModal()">Bekor qilish</button><button class="btn btn-primary" id="p-save">Xaridni tasdiqlash</button>`, true);

    renderModalBody();
    recalcPur();
    ['p-disc', 'p-tr', 'p-ex', 'p-paid'].forEach(id => document.getElementById(id).oninput = recalcPur);
    document.getElementById('p-add-row').onclick = () => { draftItems.push({ product_id: products[0]?.id || 1, quantity: 50, unit_price: products[0]?.purchase_price || 5000 }); renderModalBody(); recalcPur(); };
    document.getElementById('p-save').onclick = async () => {
      try {
        await AgroApp.api('/api/purchases', {
          method: 'POST',
          body: JSON.stringify({
            supplier_id: Number(document.getElementById('p-sup').value),
            warehouse_id: Number(document.getElementById('p-wh').value),
            purchase_date: document.getElementById('p-date').value,
            discount: Number(document.getElementById('p-disc').value || 0),
            transport_cost: Number(document.getElementById('p-tr').value || 0),
            extra_cost: Number(document.getElementById('p-ex').value || 0),
            paid_amount: Number(document.getElementById('p-paid').value || 0),
            cashbox_id: Number(document.getElementById('p-cb').value),
            note: document.getElementById('p-note').value,
            items: draftItems
          })
        });
        AgroApp.closeModal();
        purchases = await AgroApp.api('/api/purchases');
        AgroApp.toast("Xarid tasdiqlandi va omborga qo'shildi!");
        render();
      } catch (err) { AgroApp.toast(err.message, true); }
    };
  };

  render();
};

// ==================== MIJOZLAR MODULI ====================
AgroViews.customers = async function (container) {
  let list = await AgroApp.api('/api/customers');
  const cashboxes = AgroApp.state.bootstrap.cashboxes;

  const render = () => {
    container.innerHTML = `
      <div class="between mb-3">
        <div class="muted">Mijozlar bazasi, STIR, umumiy xaridlar va nasiya qarzdorlik nazorati.</div>
        ${AgroApp.can('customers', 'create') ? `<button class="btn btn-primary" id="btn-add-cust">+ Yangi mijoz</button>` : ''}
      </div>
      <div class="card"><div class="table-wrap"><table>
        <thead><tr><th>Mijoz / Tashkilot</th><th>Telefon</th><th>Manzil</th><th>STIR</th><th class="num">Jami xarid</th><th class="num">To'langan</th><th class="num">Qarzdorlik</th><th>Amal</th></tr></thead>
        <tbody>${list.map(c => `
          <tr>
            <td><strong>${AgroApp.esc(c.name)}</strong></td>
            <td>${AgroApp.esc(c.phone)}</td>
            <td>${AgroApp.esc(c.address)}</td>
            <td><code>${AgroApp.esc(c.inn || '-')}</code></td>
            <td class="num">${AgroApp.fmtMoney(c.total_bought)}</td>
            <td class="num">${AgroApp.fmtMoney(c.total_paid)}</td>
            <td class="num"><span class="badge ${c.debt_amount > 0 ? 'badge-red' : 'badge-green'}">${AgroApp.fmtMoney(c.debt_amount)}</span></td>
            <td>
              <div class="flex" style="gap:6px;">
                ${c.debt_amount > 0 && AgroApp.can('finance', 'create') ? `<button class="btn btn-primary btn-sm" data-pay="${c.id}">Qarz qabul qilish</button>` : ''}
                ${AgroApp.can('customers', 'edit') && c.id !== 1 ? `<button class="btn btn-secondary btn-sm" data-edit="${c.id}">Tahrirlash</button>` : ''}
              </div>
            </td>
          </tr>`).join('')}</tbody>
      </table></div></div>
    `;

    const addBtn = document.getElementById('btn-add-cust');
    if (addBtn) addBtn.onclick = () => openModal(null);
    container.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => openModal(list.find(x => x.id === Number(b.dataset.edit))));
    container.querySelectorAll('[data-pay]').forEach(b => b.onclick = () => openPayModal(list.find(x => x.id === Number(b.dataset.pay))));
  };

  const openModal = (c) => {
    AgroApp.openModal(c ? 'Mijozni tahrirlash' : "Yangi mijoz qo'shish", `
      <div class="form-group"><label>Ism yoki tashkilot nomi *</label><input class="input" id="c-name" value="${AgroApp.esc(c ? c.name : '')}" /></div>
      <div class="grid grid-2">
        <div class="form-group"><label>Telefon</label><input class="input" id="c-phone" value="${AgroApp.esc(c ? c.phone : '')}" /></div>
        <div class="form-group"><label>STIR (INN)</label><input class="input" id="c-inn" value="${AgroApp.esc(c ? c.inn : '')}" /></div>
      </div>
      <div class="form-group"><label>Manzil</label><input class="input" id="c-addr" value="${AgroApp.esc(c ? c.address : '')}" /></div>
    `, `<button class="btn btn-secondary" onclick="AgroApp.closeModal()">Bekor qilish</button><button class="btn btn-primary" id="c-save">Saqlash</button>`);
    document.getElementById('c-save').onclick = async () => {
      try {
        const body = { name: document.getElementById('c-name').value, phone: document.getElementById('c-phone').value, inn: document.getElementById('c-inn').value, address: document.getElementById('c-addr').value };
        if (c) await AgroApp.api('/api/customers/' + c.id, { method: 'PUT', body: JSON.stringify(body) });
        else await AgroApp.api('/api/customers', { method: 'POST', body: JSON.stringify(body) });
        AgroApp.closeModal();
        list = await AgroApp.api('/api/customers');
        AgroApp.toast('Mijoz saqlandi.');
        render();
      } catch (err) { AgroApp.toast(err.message, true); }
    };
  };

  const openPayModal = (c) => {
    AgroApp.openModal(`Mijoz qarzini qabul qilish — ${c.name}`, `
      <div class="mb-3">Joriy qarz: <strong style="color:var(--danger);">${AgroApp.fmtMoney(c.debt_amount)}</strong></div>
      <div class="form-group"><label>To'lov summasi (so'm)</label><input type="number" class="input" id="cp-amt" value="${c.debt_amount}" /></div>
      <div class="form-group"><label>Qaysi kassaga tushadi</label><select class="input" id="cp-cb">${cashboxes.map(cb => `<option value="${cb.id}">${AgroApp.esc(cb.name)}</option>`).join('')}</select></div>
      <div class="form-group"><label>Izoh</label><input class="input" id="cp-note" value="Qisman / to'liq qarz to'lovi" /></div>
    `, `<button class="btn btn-secondary" onclick="AgroApp.closeModal()">Bekor qilish</button><button class="btn btn-primary" id="cp-save">Qabul qilish</button>`);
    document.getElementById('cp-save').onclick = async () => {
      try {
        await AgroApp.api('/api/customers/' + c.id + '/pay', { method: 'POST', body: JSON.stringify({ amount: Number(document.getElementById('cp-amt').value), cashbox_id: Number(document.getElementById('cp-cb').value), note: document.getElementById('cp-note').value }) });
        AgroApp.closeModal();
        list = await AgroApp.api('/api/customers');
        AgroApp.toast("To'lov qabul qilindi.");
        render();
      } catch (err) { AgroApp.toast(err.message, true); }
    };
  };

  render();
};

// ==================== YETKAZIB BERUVCHILAR MODULI ====================
AgroViews.suppliers = async function (container) {
  let list = await AgroApp.api('/api/suppliers');
  const cashboxes = AgroApp.state.bootstrap.cashboxes;

  const render = () => {
    container.innerHTML = `
      <div class="between mb-3">
        <div class="muted">Yetkazib beruvchilar, xaridlar hajmi va korxona qarzdorligi nazorati.</div>
        ${AgroApp.can('suppliers', 'create') ? `<button class="btn btn-primary" id="btn-add-sup">+ Yangi yetkazib beruvchi</button>` : ''}
      </div>
      <div class="card"><div class="table-wrap"><table>
        <thead><tr><th>Tashkilot / Shaxs</th><th>Telefon</th><th>Manzil</th><th>Mas'ul shaxs</th><th class="num">Jami xarid</th><th class="num">To'langan</th><th class="num">Qarz</th><th>Amal</th></tr></thead>
        <tbody>${list.map(s => `
          <tr>
            <td><strong>${AgroApp.esc(s.name)}</strong></td>
            <td>${AgroApp.esc(s.phone)}</td>
            <td>${AgroApp.esc(s.address)}</td>
            <td>${AgroApp.esc(s.contact_person)}</td>
            <td class="num">${AgroApp.fmtMoney(s.total_purchased)}</td>
            <td class="num">${AgroApp.fmtMoney(s.total_paid)}</td>
            <td class="num"><span class="badge ${s.debt_amount > 0 ? 'badge-red' : 'badge-green'}">${AgroApp.fmtMoney(s.debt_amount)}</span></td>
            <td>
              <div class="flex" style="gap:6px;">
                ${s.debt_amount > 0 && AgroApp.can('finance', 'create') ? `<button class="btn btn-warning btn-sm" data-pay="${s.id}">Qarz to'lash</button>` : ''}
                ${AgroApp.can('suppliers', 'edit') ? `<button class="btn btn-secondary btn-sm" data-edit="${s.id}">Tahrirlash</button>` : ''}
              </div>
            </td>
          </tr>`).join('')}</tbody>
      </table></div></div>
    `;

    const addBtn = document.getElementById('btn-add-sup');
    if (addBtn) addBtn.onclick = () => openModal(null);
    container.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => openModal(list.find(x => x.id === Number(b.dataset.edit))));
    container.querySelectorAll('[data-pay]').forEach(b => b.onclick = () => openPayModal(list.find(x => x.id === Number(b.dataset.pay))));
  };

  const openModal = (s) => {
    AgroApp.openModal(s ? 'Yetkazib beruvchini tahrirlash' : 'Yangi yetkazib beruvchi', `
      <div class="form-group"><label>Tashkilot yoki shaxs nomi *</label><input class="input" id="s-name" value="${AgroApp.esc(s ? s.name : '')}" /></div>
      <div class="grid grid-2">
        <div class="form-group"><label>Telefon</label><input class="input" id="s-phone" value="${AgroApp.esc(s ? s.phone : '')}" /></div>
        <div class="form-group"><label>Mas'ul shaxs</label><input class="input" id="s-cp" value="${AgroApp.esc(s ? s.contact_person : '')}" /></div>
      </div>
      <div class="form-group"><label>Manzil</label><input class="input" id="s-addr" value="${AgroApp.esc(s ? s.address : '')}" /></div>
    `, `<button class="btn btn-secondary" onclick="AgroApp.closeModal()">Bekor qilish</button><button class="btn btn-primary" id="s-save">Saqlash</button>`);
    document.getElementById('s-save').onclick = async () => {
      try {
        const body = { name: document.getElementById('s-name').value, phone: document.getElementById('s-phone').value, contact_person: document.getElementById('s-cp').value, address: document.getElementById('s-addr').value };
        if (s) await AgroApp.api('/api/suppliers/' + s.id, { method: 'PUT', body: JSON.stringify(body) });
        else await AgroApp.api('/api/suppliers', { method: 'POST', body: JSON.stringify(body) });
        AgroApp.closeModal();
        list = await AgroApp.api('/api/suppliers');
        AgroApp.toast('Yetkazib beruvchi saqlandi.');
        render();
      } catch (err) { AgroApp.toast(err.message, true); }
    };
  };

  const openPayModal = (s) => {
    AgroApp.openModal(`Yetkazib beruvchiga qarz to'lash — ${s.name}`, `
      <div class="mb-3">Qolgan qarz: <strong style="color:var(--danger);">${AgroApp.fmtMoney(s.debt_amount)}</strong></div>
      <div class="form-group"><label>To'lov summasi (so'm)</label><input type="number" class="input" id="sp-amt" value="${s.debt_amount}" /></div>
      <div class="form-group"><label>Qaysi kassadan to'lanadi</label><select class="input" id="sp-cb">${cashboxes.map(cb => `<option value="${cb.id}">${AgroApp.esc(cb.name)} (${AgroApp.fmtNum(cb.balance)})</option>`).join('')}</select></div>
      <div class="form-group"><label>Izoh</label><input class="input" id="sp-note" value="Yetkazib beruvchi qarzi to'lovi" /></div>
    `, `<button class="btn btn-secondary" onclick="AgroApp.closeModal()">Bekor qilish</button><button class="btn btn-primary" id="sp-save">To'lash</button>`);
    document.getElementById('sp-save').onclick = async () => {
      try {
        await AgroApp.api('/api/suppliers/' + s.id + '/pay', { method: 'POST', body: JSON.stringify({ amount: Number(document.getElementById('sp-amt').value), cashbox_id: Number(document.getElementById('sp-cb').value), note: document.getElementById('sp-note').value }) });
        AgroApp.closeModal();
        list = await AgroApp.api('/api/suppliers');
        AgroApp.toast("To'lov amalga oshirildi.");
        render();
      } catch (err) { AgroApp.toast(err.message, true); }
    };
  };

  render();
};
