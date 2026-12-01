// Browser localStorage backend mirroring AgroBaza C# API for GitHub Pages / static hosting
(function () {
  const DB_KEY = 'agrobaza_local_db_v1';
  const SESS_KEY = 'agrobaza_local_sessions_v1';
  const BACKUP_KEY = 'agrobaza_local_backups_v1';

  function ApiError(status, message) {
    const err = new Error(message);
    err.status = status;
    return err;
  }

  // Pure-JS SHA-256 (works on https://, http://localhost, and file://)
  function sha256(ascii) {
    function rightRotate(value, amount) {
      return (value >>> amount) | (value << (32 - amount));
    }
    const mathPow = Math.pow;
    const maxWord = mathPow(2, 32);
    const lengthProperty = 'length';
    let i, j;
    let result = '';
    const words = [];
    const utf8 = unescape(encodeURIComponent(ascii));
    const asciiBitLength = utf8[lengthProperty] * 8;
    const hash = sha256.h = sha256.h || [];
    const k = sha256.k = sha256.k || [];
    let primeCounter = k[lengthProperty];
    const isComposite = {};
    for (let candidate = 2; primeCounter < 64; candidate++) {
      if (!isComposite[candidate]) {
        for (i = 0; i < 313; i += candidate) isComposite[i] = candidate;
        hash[primeCounter] = (mathPow(candidate, 0.5) * maxWord) | 0;
        k[primeCounter++] = (mathPow(candidate, 1 / 3) * maxWord) | 0;
      }
    }
    let msg = utf8 + '\x80';
    while ((msg[lengthProperty] % 64) - 56) msg += '\x00';
    for (i = 0; i < msg[lengthProperty]; i++) {
      j = msg.charCodeAt(i);
      if (j >> 8) return '';
      words[i >> 2] |= j << (((3 - i) % 4) * 8);
    }
    words[words[lengthProperty]] = ((asciiBitLength / maxWord) | 0);
    words[words[lengthProperty]] = asciiBitLength;

    const H = hash.slice(0, 8);
    for (j = 0; j < words[lengthProperty];) {
      const w = words.slice(j, j += 16);
      const oldHash = H.slice(0);
      for (i = 0; i < 64; i++) {
        const w15 = w[i - 15], w2 = w[i - 2];
        const a = H[0], e = H[4];
        const temp1 = H[7]
          + (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25))
          + ((e & H[5]) ^ ((~e) & H[6]))
          + k[i]
          + (w[i] = (i < 16) ? w[i] : (
            w[i - 16]
            + (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3))
            + w[i - 7]
            + (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))
          ) | 0);
        const temp2 = (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22))
          + ((a & H[1]) ^ (a & H[2]) ^ (H[1] & H[2]));
        H.unshift((temp1 + temp2) | 0);
        H.pop();
        H[4] = (H[4] + temp1) | 0;
      }
      for (i = 0; i < 8; i++) H[i] = (H[i] + oldHash[i]) | 0;
    }
    for (i = 0; i < 8; i++) {
      for (j = 3; j + 1; j--) {
        const b = (H[i] >> (j * 8)) & 255;
        result += ((b < 16) ? 0 : '') + b.toString(16);
      }
    }
    return result;
  }

  function hashPassword(password) {
    const salt = Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
    return salt + ':' + sha256(salt + password);
  }

  function verifyPassword(password, stored) {
    if (!stored || !stored.includes(':')) return false;
    const idx = stored.indexOf(':');
    const salt = stored.slice(0, idx);
    const hash = stored.slice(idx + 1);
    return sha256(salt + password) === hash;
  }

  function pad2(n) { return n < 10 ? '0' + n : '' + n; }
  function pad3(n) { return n < 10 ? '00' + n : (n < 100 ? '0' + n : '' + n); }

  function fmtDate(d) {
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }

  function fmtDateTime(d) {
    return fmtDate(d) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ':' + pad2(d.getSeconds());
  }

  function fmtStamp(d) {
    return d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate()) + '_' + pad2(d.getHours()) + pad2(d.getMinutes()) + pad2(d.getSeconds());
  }

  function addDays(d, days) {
    const copy = new Date(d.getTime());
    copy.setDate(copy.getDate() + days);
    return copy;
  }

  function round2(n) {
    return Math.round((Number(n) || 0) * 100) / 100;
  }

  function num(v, def = 0) {
    if (v === null || v === undefined || v === '') return def;
    const n = Number(v);
    return Number.isFinite(n) ? n : def;
  }

  function intVal(v, def = 0) {
    if (v === null || v === undefined || v === '') return def;
    const n = parseInt(v, 10);
    return Number.isFinite(n) ? n : def;
  }

  function nullableInt(v) {
    if (v === null || v === undefined || String(v).trim() === '') return null;
    const n = parseInt(v, 10);
    return Number.isFinite(n) ? n : null;
  }

  function strVal(v, def = '') {
    if (v === null || v === undefined) return def;
    return String(v);
  }

  function boolVal(v, def = false) {
    if (v === null || v === undefined) return def;
    if (typeof v === 'boolean') return v;
    const s = String(v).toLowerCase();
    if (s === 'true') return true;
    if (s === 'false') return false;
    return def;
  }

  function nextId(arr) {
    return arr.length === 0 ? 1 : Math.max(...arr.map(x => x.id || 0)) + 1;
  }

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function createEmptyState() {
    return {
      version: 1,
      roles: [],
      permissions: [],
      users: [],
      categories: [],
      units: [],
      products: [],
      warehouses: [],
      stock_batches: [],
      stock_movements: [],
      purchases: [],
      purchase_items: [],
      sales: [],
      sale_items: [],
      customers: [],
      suppliers: [],
      cashboxes: [],
      payments: [],
      expenses: [],
      returns: [],
      write_offs: [],
      inventory_checks: [],
      audit_logs: []
    };
  }

  function getProductStock(state, productId, warehouseId) {
    return state.stock_batches
      .filter(b => b.product_id === productId && (warehouseId == null || b.warehouse_id === warehouseId) && b.remaining_qty > 0)
      .reduce((sum, b) => sum + b.remaining_qty, 0);
  }

  function getProductStockValue(state, productId, warehouseId) {
    return state.stock_batches
      .filter(b => b.product_id === productId && (warehouseId == null || b.warehouse_id === warehouseId) && b.remaining_qty > 0)
      .reduce((sum, b) => sum + b.remaining_qty * b.cost_price, 0);
  }

  function logAudit(state, user, action, moduleName, details) {
    state.audit_logs.unshift({
      id: nextId(state.audit_logs),
      user_id: user ? user.id : null,
      user_name: user ? user.full_name : 'Tizim',
      action,
      module: moduleName,
      details,
      created_at: fmtDateTime(new Date())
    });
    if (state.audit_logs.length > 500) state.audit_logs.length = 500;
  }

  function addBatch(state, productId, warehouseId, purchaseId, qty, costPrice, docNumber, movementType, reason, userId, receivedAtOverride) {
    const id = nextId(state.stock_batches);
    const code = 'P-' + pad3(id);
    const recAt = receivedAtOverride || fmtDateTime(new Date());
    const batch = {
      id,
      batch_code: code,
      product_id: productId,
      warehouse_id: warehouseId,
      purchase_id: purchaseId,
      initial_qty: qty,
      remaining_qty: qty,
      cost_price: costPrice,
      received_at: recAt
    };
    state.stock_batches.push(batch);
    state.stock_movements.unshift({
      id: nextId(state.stock_movements),
      movement_type: movementType,
      doc_number: docNumber,
      product_id: productId,
      warehouse_id: warehouseId,
      batch_id: batch.id,
      quantity_delta: qty,
      unit_cost: costPrice,
      reason: reason + ' (Partiya: ' + code + ')',
      user_id: userId,
      created_at: recAt
    });
    return batch;
  }

  function consumeFifo(state, productId, warehouseId, qty, movementType, docNumber, reason, userId) {
    if (qty <= 0) throw new ApiError(400, "Miqdor 0 dan katta bo'lishi kerak.");

    const availableBatches = state.stock_batches
      .filter(b => b.product_id === productId && b.warehouse_id === warehouseId && b.remaining_qty > 0)
      .sort((a, b) => {
        if (a.received_at < b.received_at) return -1;
        if (a.received_at > b.received_at) return 1;
        return a.id - b.id;
      });

    const totalAvail = availableBatches.reduce((s, b) => s + b.remaining_qty, 0);
    if (totalAvail < qty) {
      const prod = state.products.find(p => p.id === productId);
      const pname = prod ? prod.name : ('#' + productId);
      throw new ApiError(400, `Omborda '${pname}' yetarli emas! Mavjud: ${round2(totalAvail)} kg, so'ralgan: ${round2(qty)} kg.`);
    }

    let left = qty;
    let totalCost = 0;
    let nextMoveId = nextId(state.stock_movements);
    const nowStr = fmtDateTime(new Date());

    for (const batch of availableBatches) {
      if (left <= 0) break;
      const take = Math.min(batch.remaining_qty, left);
      batch.remaining_qty = round2(batch.remaining_qty - take);
      left = round2(left - take);
      totalCost += take * batch.cost_price;

      state.stock_movements.unshift({
        id: nextMoveId++,
        movement_type: movementType,
        doc_number: docNumber,
        product_id: productId,
        warehouse_id: warehouseId,
        batch_id: batch.id,
        quantity_delta: -take,
        unit_cost: batch.cost_price,
        reason: reason + ' (Partiya: ' + batch.batch_code + ')',
        user_id: userId,
        created_at: nowStr
      });
    }

    return round2(totalCost);
  }

  function seedInitialData() {
    const state = createEmptyState();
    const now = new Date();
    const today = fmtDate(now);
    const nowStr = fmtDateTime(now);

    state.roles = [
      { id: 1, code: 'admin', name: 'Administrator', description: "Tizimni to'liq boshqarish" },
      { id: 2, code: 'director', name: 'Direktor', description: 'Umumiy hisobot va nazorat' },
      { id: 3, code: 'warehouse', name: 'Omborchi', description: 'Mahsulotlarni qabul qilish va chiqarish' },
      { id: 4, code: 'cashier', name: 'Kassir', description: "Savdo va to'lovlarni amalga oshirish" },
      { id: 5, code: 'seller', name: 'Sotuvchi', description: 'Mahsulotlarni sotish' },
      { id: 6, code: 'accountant', name: 'Buxgalter', description: 'Moliyaviy hisob-kitob' },
      { id: 7, code: 'manager', name: 'Menejer', description: 'Xaridlar, mijozlar va yetkazib beruvchilar' }
    ];

    const modules = ['dashboard', 'products', 'warehouses', 'purchases', 'sales', 'customers', 'suppliers', 'finance', 'write_offs', 'reports', 'users', 'backup'];
    let pid = 1;
    for (const r of state.roles) {
      for (const m of modules) {
        let v = false, c = false, e = false, d = false;
        if (r.id === 1) { v = c = e = d = true; }
        else if (r.id === 2) { v = true; c = (m === 'reports'); }
        else if (r.id === 3) {
          v = ['dashboard', 'products', 'warehouses', 'purchases', 'write_offs', 'reports'].includes(m);
          c = ['warehouses', 'write_offs', 'products'].includes(m);
          e = ['warehouses', 'products'].includes(m);
        } else if (r.id === 4) {
          v = ['dashboard', 'sales', 'customers', 'finance', 'reports'].includes(m);
          c = ['sales', 'finance', 'customers'].includes(m);
          e = (m === 'customers');
        } else if (r.id === 5) {
          v = ['dashboard', 'products', 'sales', 'customers'].includes(m);
          c = ['sales', 'customers'].includes(m);
        } else if (r.id === 6) {
          v = ['dashboard', 'purchases', 'sales', 'customers', 'suppliers', 'finance', 'write_offs', 'reports'].includes(m);
          c = ['finance', 'reports'].includes(m);
          e = (m === 'finance');
        } else if (r.id === 7) {
          v = ['dashboard', 'products', 'warehouses', 'purchases', 'customers', 'suppliers', 'reports'].includes(m);
          c = ['products', 'purchases', 'customers', 'suppliers'].includes(m);
          e = ['products', 'customers', 'suppliers'].includes(m);
        }
        state.permissions.push({ id: pid++, role_id: r.id, module_key: m, can_view: v, can_create: c, can_edit: e, can_delete: d });
      }
    }

    state.users = [
      { id: 1, full_name: 'Munisa Karimova', username: 'admin', password_hash: hashPassword('admin123'), phone: '+998 90 100-01-01', role_id: 1, is_active: true, last_login_at: '', created_at: nowStr },
      { id: 2, full_name: 'Azizbek Tursunov', username: 'direktor', password_hash: hashPassword('123456'), phone: '+998 90 200-02-02', role_id: 2, is_active: true, last_login_at: '', created_at: nowStr },
      { id: 3, full_name: 'Sardor Alimov', username: 'omborchi', password_hash: hashPassword('123456'), phone: '+998 91 300-03-03', role_id: 3, is_active: true, last_login_at: '', created_at: nowStr },
      { id: 4, full_name: 'Madina Yusupova', username: 'kassir', password_hash: hashPassword('123456'), phone: '+998 93 400-04-04', role_id: 4, is_active: true, last_login_at: '', created_at: nowStr },
      { id: 5, full_name: 'Javohir Qodirov', username: 'sotuvchi', password_hash: hashPassword('123456'), phone: '+998 94 500-05-05', role_id: 5, is_active: true, last_login_at: '', created_at: nowStr },
      { id: 6, full_name: 'Dilnoza Rahimova', username: 'buxgalter', password_hash: hashPassword('123456'), phone: '+998 97 600-06-06', role_id: 6, is_active: true, last_login_at: '', created_at: nowStr },
      { id: 7, full_name: 'Bekzod Nazarov', username: 'menejer', password_hash: hashPassword('123456'), phone: '+998 99 700-07-07', role_id: 7, is_active: true, last_login_at: '', created_at: nowStr }
    ];

    state.categories = [
      { id: 1, name: 'Mevalar', description: "Yangi uzilgan bog' mevalari va sitruslar" },
      { id: 2, name: 'Sabzavotlar', description: 'Kundalik oshxona sabzavotlari' },
      { id: 3, name: 'Poliz mahsulotlari', description: 'Qovun, tarvuz va qovoqlar' },
      { id: 4, name: 'Quruq mevalar', description: "Mayiz, turshak, yong'oq va bodom" },
      { id: 5, name: 'Boshqa mahsulotlar', description: "Ko'katlar, ziravorlar va qadoqlangan mahsulotlar" }
    ];

    state.units = [
      { id: 1, code: 'kg', name: 'Kilogramm' },
      { id: 2, code: 'dona', name: 'Dona' },
      { id: 3, code: 'quti', name: 'Quti (Yashik)' },
      { id: 4, code: 'qop', name: 'Qop' }
    ];

    state.warehouses = [
      { id: 1, name: 'Markaziy sovutkichli ombor', address: 'Toshkent sh., Sergeli tumani, Agrologistika markazi 14-uy', responsible_user_id: 3, is_active: true, created_at: nowStr },
      { id: 2, name: 'Chorsu ulgurji ombori', address: 'Toshkent sh., Shayxontohur tumani, Chorsu bozori 4-pavilon', responsible_user_id: 3, is_active: true, created_at: nowStr }
    ];

    state.products = [
      { id: 1, name: 'Olma (Semerenko)', category_id: 1, grade: 'Oliy nav', unit_id: 1, barcode: '478000100001', purchase_price: 8000, sale_price: 12000, min_stock: 150, image_url: '🍏', note: "Farg'ona bog'laridan sara ko'k olma", is_active: true, created_at: nowStr },
      { id: 2, name: 'Kartoshka (Yangi hosil)', category_id: 2, grade: '1-nav', unit_id: 1, barcode: '478000100002', purchase_price: 3800, sale_price: 5000, min_stock: 300, image_url: '🥔', note: 'Tozalangan, yirik kartoshka', is_active: true, created_at: nowStr },
      { id: 3, name: 'Sariq Piyoz', category_id: 2, grade: 'Oliy nav', unit_id: 1, barcode: '478000100003', purchase_price: 2800, sale_price: 4000, min_stock: 250, image_url: '🧅', note: "Quruq po'stli saqlashga chidamli piyoz", is_active: true, created_at: nowStr },
      { id: 4, name: 'Qizil Sabzi', category_id: 2, grade: '1-nav', unit_id: 1, barcode: '478000100004', purchase_price: 3200, sale_price: 4800, min_stock: 200, image_url: '🥕', note: 'Palovbop shirin sabzi', is_active: true, created_at: nowStr },
      { id: 5, name: 'Banan (Ekvador)', category_id: 1, grade: 'Ekstra', unit_id: 1, barcode: '478000100005', purchase_price: 17500, sale_price: 23000, min_stock: 100, image_url: '🍌', note: '18 kg karobkada saqlanadi', is_active: true, created_at: nowStr },
      { id: 6, name: 'Anor (Quva)', category_id: 1, grade: 'Oliy nav', unit_id: 1, barcode: '478000100006', purchase_price: 14000, sale_price: 20000, min_stock: 120, image_url: '🍎', note: 'Yirik, qizil Quva anori', is_active: true, created_at: nowStr },
      { id: 7, name: 'Uzum (Xusayni)', category_id: 1, grade: 'Oliy nav', unit_id: 1, barcode: '478000100007', purchase_price: 15000, sale_price: 22000, min_stock: 80, image_url: '🍇', note: 'Sovutkichda saqlanuvchi kelin barmoq uzum', is_active: true, created_at: nowStr },
      { id: 8, name: 'Pomidor (Pushti)', category_id: 2, grade: 'Oliy nav', unit_id: 1, barcode: '478000100008', purchase_price: 12000, sale_price: 17000, min_stock: 90, image_url: '🍅', note: 'Issiqxona pushti pomidori', is_active: true, created_at: nowStr },
      { id: 9, name: "Qovun (Mirzacho'l)", category_id: 3, grade: 'Oliy nav', unit_id: 1, barcode: '478000100009', purchase_price: 6500, sale_price: 10000, min_stock: 100, image_url: '🍈', note: 'Kuzgi saqlanadigan shirin qovun', is_active: true, created_at: nowStr },
      { id: 10, name: 'Tarvuz', category_id: 3, grade: '1-nav', unit_id: 1, barcode: '478000100010', purchase_price: 3000, sale_price: 5500, min_stock: 150, image_url: '🍉', note: 'Surxondaryo tarvuzi', is_active: true, created_at: nowStr },
      { id: 11, name: 'Mayiz (Sariq soya)', category_id: 4, grade: 'Oliy nav', unit_id: 1, barcode: '478000100011', purchase_price: 32000, sale_price: 44000, min_stock: 40, image_url: '🫘', note: 'Samarqand soya mayizi', is_active: true, created_at: nowStr },
      { id: 12, name: "Ko'katlar to'plami", category_id: 5, grade: '1-nav', unit_id: 1, barcode: '478000100012', purchase_price: 10000, sale_price: 15000, min_stock: 50, image_url: '🥬', note: 'Ukrop, kashnich va petrushka', is_active: true, created_at: nowStr }
    ];

    state.suppliers = [
      { id: 1, name: "Farg'ona Bog'lari FX", phone: '+998 90 555-11-22', address: "Farg'ona vil., Quva tumani", contact_person: 'Rustamjon Aka', total_purchased: 0, total_paid: 0, debt_amount: 0, created_at: nowStr },
      { id: 2, name: 'Toshkent Agro Eksport', phone: '+998 97 777-33-44', address: 'Toshkent vil., Zangiota tumani', contact_person: 'Otabek Mirzayev', total_purchased: 0, total_paid: 0, debt_amount: 0, created_at: nowStr },
      { id: 3, name: 'Samarqand Meva-Sabzavot', phone: '+998 93 666-88-99', address: 'Samarqand vil., Urgut tumani', contact_person: 'Shuhrat Sobirov', total_purchased: 0, total_paid: 0, debt_amount: 0, created_at: nowStr },
      { id: 4, name: 'Surxon Poliz Klasteri', phone: '+998 91 444-55-66', address: 'Surxondaryo vil., Termiz', contact_person: "Botir Jo'rayev", total_purchased: 0, total_paid: 0, debt_amount: 0, created_at: nowStr }
    ];

    state.customers = [
      { id: 1, name: 'Naqd Mijoz (Chakana)', phone: '-', address: 'Savdo nuqtasi', inn: '-', total_bought: 0, total_paid: 0, debt_amount: 0, created_at: nowStr },
      { id: 2, name: 'Chorsu Supermarket MChJ', phone: '+998 71 244-12-34', address: "Toshkent sh., Beruniy ko'chasi 12", inn: '305412891', total_bought: 0, total_paid: 0, debt_amount: 0, created_at: nowStr },
      { id: 3, name: "Baraka Savdo Tarmog'i", phone: '+998 90 912-45-78', address: 'Toshkent sh., Yunusobod 11-mavze', inn: '308941220', total_bought: 0, total_paid: 0, debt_amount: 0, created_at: nowStr },
      { id: 4, name: 'Dilshod Ulgurji Savdo', phone: '+998 93 321-77-00', address: "Toshkent sh., Qo'yliq bozori", inn: '204819512', total_bought: 0, total_paid: 0, debt_amount: 0, created_at: nowStr }
    ];

    state.cashboxes = [
      { id: 1, name: 'Asosiy kassa (Naqd)', type: 'NAQD', balance: 18500000, created_at: nowStr },
      { id: 2, name: 'Terminal / Plastik karta', type: 'KARTA', balance: 12400000, created_at: nowStr },
      { id: 3, name: 'Bank hisob raqami (MChJ)', type: 'BANK', balance: 42000000, created_at: nowStr }
    ];

    function seedPurchase(id, docNum, date, supplierId, warehouseId, userId, items, discount, transport, extra, paid, note) {
      let sub = 0;
      let itemId = state.purchase_items.length + 1;
      for (const [prodId, qty, price] of items) {
        const lt = qty * price;
        sub += lt;
        state.purchase_items.push({ id: itemId++, purchase_id: id, product_id: prodId, quantity: qty, unit_price: price, line_total: lt });
        addBatch(state, prodId, warehouseId, id, qty, price, docNum, 'KIRIM', 'Xarid hujjati: ' + docNum, userId, date + ' 09:00:00');
      }
      const total = sub - discount + transport + extra;
      const debt = Math.max(0, total - paid);
      state.purchases.push({
        id, doc_number: docNum, purchase_date: date, supplier_id: supplierId, warehouse_id: warehouseId, user_id: userId,
        subtotal: sub, discount, transport_cost: transport, extra_cost: extra, total_amount: total,
        paid_amount: paid, debt_amount: debt, status: 'TASDIQLANGAN', note, created_at: date + ' 09:00:00'
      });
      const sup = state.suppliers.find(s => s.id === supplierId);
      sup.total_purchased += total;
      sup.total_paid += paid;
      sup.debt_amount += debt;
      if (paid > 0) {
        state.payments.push({
          id: state.payments.length + 1, direction: 'CHIQIM', entity_type: 'YETKAZIB_BERUVCHI', entity_id: supplierId,
          cashbox_id: 3, target_cashbox_id: null, amount: paid, payment_method: 'BANK', doc_ref: docNum,
          note: "Xarid to'lovi: " + docNum, user_id: userId, paid_at: date + ' 09:10:00'
        });
      }
    }

    function seedSale(docNum, dateTime, customerId, warehouseId, userId, items, discount, paid, payType) {
      const id = state.sales.length + 1;
      let sub = 0;
      let cogs = 0;
      let itemId = state.sale_items.length + 1;
      for (const [prodId, qty, price] of items) {
        const lt = qty * price;
        sub += lt;
        const itemCogs = consumeFifo(state, prodId, warehouseId, qty, 'SOTUV', docNum, 'Sotuv: ' + docNum, userId);
        cogs += itemCogs;
        state.sale_items.push({ id: itemId++, sale_id: id, product_id: prodId, quantity: qty, sale_price: price, cogs_total: itemCogs, line_total: lt });
      }
      const total = Math.max(0, sub - discount);
      const debt = Math.max(0, total - paid);
      const gross = total - cogs;
      state.sales.push({
        id, doc_number: docNum, sale_date: dateTime, customer_id: customerId, warehouse_id: warehouseId, user_id: userId,
        subtotal: sub, discount, total_amount: total, paid_amount: paid, debt_amount: debt,
        cogs_amount: cogs, gross_profit: gross, payment_type: payType, status: 'YAKUNLANGAN', created_at: dateTime
      });
      const cust = state.customers.find(c => c.id === customerId);
      cust.total_bought += total;
      cust.total_paid += paid;
      cust.debt_amount += debt;
      if (paid > 0) {
        const cbId = payType === 'KARTA' ? 2 : (payType === 'BANK' ? 3 : 1);
        state.payments.push({
          id: state.payments.length + 1, direction: 'KIRIM', entity_type: 'MIJOZ', entity_id: customerId,
          cashbox_id: cbId, target_cashbox_id: null, amount: paid, payment_method: payType, doc_ref: docNum,
          note: 'Sotuv tushumi: ' + docNum, user_id: userId, paid_at: dateTime
        });
      }
    }

    seedPurchase(1, 'XRD-2026-001', fmtDate(addDays(now, -14)), 1, 1, 7, [[1, 500, 8000], [6, 350, 14000]], 0, 250000, 0, 6000000, 'Birinchi katta olma va anor partiyasi');
    seedPurchase(2, 'XRD-2026-002', fmtDate(addDays(now, -10)), 2, 1, 7, [[2, 1200, 3800], [3, 900, 2800], [4, 650, 3200]], 100000, 300000, 0, 8000000, 'Kuzgi kartoshka, piyoz va sabzi xaridi');
    seedPurchase(3, 'XRD-2026-003', fmtDate(addDays(now, -6)), 1, 1, 7, [[1, 300, 9000], [5, 220, 17500], [8, 240, 12000]], 0, 180000, 50000, 9660000, 'Olma 2-partiya + Banan va Pomidor');
    seedPurchase(4, 'XRD-2026-004', fmtDate(addDays(now, -2)), 3, 2, 7, [[1, 200, 7500], [7, 180, 15000], [11, 120, 32000]], 0, 200000, 0, 6500000, 'Chorsu omboriga olma, uzum va mayiz');
    seedPurchase(5, 'XRD-2026-005', today, 4, 1, 7, [[9, 250, 6500], [10, 400, 3000], [12, 65, 10000]], 0, 150000, 0, 3625000, "Bugungi poliz va ko'kat xaridi");

    seedSale('STV-2026-001', fmtDate(addDays(now, -5)) + ' 11:20:00', 2, 1, 5, [[1, 120, 12000], [2, 200, 5000]], 0, 2000000, 'BANK');
    seedSale('STV-2026-002', fmtDate(addDays(now, -4)) + ' 14:10:00', 3, 1, 4, [[5, 80, 23000], [6, 100, 20000]], 40000, 3800000, 'KARTA');
    seedSale('STV-2026-003', fmtDate(addDays(now, -3)) + ' 16:40:00', 4, 1, 5, [[3, 180, 4000], [4, 150, 4800], [8, 70, 17000]], 0, 1500000, 'NASIYA');
    seedSale('STV-2026-004', fmtDate(addDays(now, -2)) + ' 10:15:00', 2, 2, 4, [[7, 65, 22000], [11, 35, 44000]], 20000, 2950000, 'BANK');
    seedSale('STV-2026-005', fmtDate(addDays(now, -1)) + ' 15:30:00', 3, 1, 5, [[1, 150, 12000], [2, 300, 5000], [5, 55, 23000]], 65000, 4500000, 'NAQD');
    seedSale('STV-2026-006', today + ' 09:15:00', 1, 1, 4, [[1, 20, 12000], [2, 50, 5000], [3, 30, 4000]], 0, 610000, 'NAQD');
    seedSale('STV-2026-007', today + ' 11:45:00', 4, 1, 5, [[6, 45, 20000], [8, 50, 17000], [9, 80, 10000]], 50000, 1800000, 'ARALASH');

    state.expenses.push(
      { id: 1, category: 'Transport', amount: 450000, cashbox_id: 1, expense_date: fmtDate(addDays(now, -3)), note: "Farg'ona reysi yuk mashinasi xarajati", user_id: 6, created_at: fmtDate(addDays(now, -3)) + ' 12:00:00' },
      { id: 2, category: 'Ijara', amount: 3500000, cashbox_id: 3, expense_date: fmtDate(addDays(now, -2)), note: 'Markaziy sovutkichli ombor oylik ijarasi', user_id: 6, created_at: fmtDate(addDays(now, -2)) + ' 09:30:00' },
      { id: 3, category: 'Yuklash va tushirish', amount: 180000, cashbox_id: 1, expense_date: today, note: 'Bugungi yangi partiyani tushirish xizmati', user_id: 3, created_at: today + ' 08:40:00' },
      { id: 4, category: 'Kommunal xizmatlar', amount: 120000, cashbox_id: 1, expense_date: today, note: 'Sovutkich elektr energiyasi avansi', user_id: 6, created_at: today + ' 10:00:00' }
    );

    const lossCogs1 = consumeFifo(state, 8, 1, 12, 'YOQOTISH', 'YQT-2026-001', 'Buzilgan mahsulot', 3);
    state.write_offs.push({ id: 1, doc_number: 'YQT-2026-001', product_id: 8, warehouse_id: 1, quantity: 12, loss_value: lossCogs1, reason_type: 'Buzilgan mahsulot', note: 'Issiqxona pomidorining ezilgan qismi', user_id: 3, created_at: today + ' 09:50:00' });

    const lossCogs2 = consumeFifo(state, 3, 1, 15, 'YOQOTISH', 'YQT-2026-002', 'Qurish (vazn kamayishi)', 3);
    state.write_offs.push({ id: 2, doc_number: 'YQT-2026-002', product_id: 3, warehouse_id: 1, quantity: 15, loss_value: lossCogs2, reason_type: 'Qurish (vazn kamayishi)', note: "Saqlash davomida namlik yo'qotilishi", user_id: 3, created_at: fmtDate(addDays(now, -1)) + ' 17:00:00' });

    state.returns.push({
      id: 1, doc_number: 'QYT-2026-001', return_type: 'MIJOZDAN', ref_doc_id: 2, product_id: 5, warehouse_id: 1,
      quantity: 5, unit_price: 23000, total_amount: 115000, reason: 'Mijoz ortiqcha olgan 5 kg bananni qaytardi',
      user_id: 4, created_at: fmtDate(addDays(now, -2)) + ' 16:00:00'
    });
    addBatch(state, 5, 1, null, 5, 17500, 'QYT-2026-001', 'QAYTARISH', 'Mijozdan qaytarilgan banan', 4, fmtDate(addDays(now, -2)) + ' 16:00:00');

    const kartoshkaSys = getProductStock(state, 2, 1);
    state.inventory_checks.push({
      id: 1, doc_number: 'INV-2026-001', warehouse_id: 1, product_id: 2, system_qty: kartoshkaSys, actual_qty: kartoshkaSys,
      diff_qty: 0, note: "Rejali oylik nazorat - qoldiq to'liq mos keldi", user_id: 3, checked_at: fmtDate(addDays(now, -1)) + ' 18:00:00'
    });

    logAudit(state, state.users[0], 'Tizim ishga tushirildi', 'Tizim', "Boshlang'ich ma'lumotlar va demo baza muvaffaqiyatli yaratildi.");
    return state;
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(DB_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.roles) && parsed.roles.length > 0) return parsed;
      }
    } catch {}
    const seeded = seedInitialData();
    saveState(seeded);
    return seeded;
  }

  function saveState(state) {
    localStorage.setItem(DB_KEY, JSON.stringify(state));
  }

  function loadSessions() {
    try { return JSON.parse(localStorage.getItem(SESS_KEY) || '{}') || {}; } catch { return {}; }
  }

  function saveSessions(sessions) {
    localStorage.setItem(SESS_KEY, JSON.stringify(sessions));
  }

  function loadBackups() {
    try { return JSON.parse(localStorage.getItem(BACKUP_KEY) || '[]') || []; } catch { return []; }
  }

  function saveBackups(list) {
    localStorage.setItem(BACKUP_KEY, JSON.stringify(list));
  }

  function hasPermission(state, roleId, moduleKey, action) {
    const p = state.permissions.find(x => x.role_id === roleId && x.module_key === moduleKey);
    if (!p) return false;
    if (action === 'view') return !!p.can_view;
    if (action === 'create') return !!p.can_create;
    if (action === 'edit') return !!p.can_edit;
    if (action === 'delete') return !!p.can_delete;
    return !!p.can_view;
  }

  function requireAuth(state, token) {
    const sessions = loadSessions();
    const userId = token ? sessions[token] : null;
    if (!userId) throw new ApiError(401, 'Tizimga qayta kiring (sessiya tugagan).');
    const user = state.users.find(u => u.id === userId && u.is_active);
    if (!user) throw new ApiError(401, 'Foydalanuvchi faol emas.');
    return user;
  }

  function requirePerm(state, user, moduleKey, action) {
    if (!hasPermission(state, user.role_id, moduleKey, action)) {
      throw new ApiError(403, `Sizda ushbu amal uchun ruxsat mavjud emas (${moduleKey}).`);
    }
  }

  function makeLookups(s) {
    const userName = id => (s.users.find(u => u.id === id) || {}).full_name || '-';
    const prodName = id => (s.products.find(p => p.id === id) || {}).name || '';
    const whName = id => (s.warehouses.find(w => w.id === id) || {}).name || '';
    const custName = id => id == null ? 'Naqd mijoz' : ((s.customers.find(c => c.id === id) || {}).name || '-');
    const supName = id => (s.suppliers.find(x => x.id === id) || {}).name || '';
    const catName = id => (s.categories.find(c => c.id === id) || {}).name || '';
    const cashName = id => id == null ? '' : ((s.cashboxes.find(c => c.id === id) || {}).name || '');
    const roleName = id => (s.roles.find(r => r.id === id) || {}).name || '';
    return { userName, prodName, whName, custName, supName, catName, cashName, roleName };
  }

  function getBootstrap(s, user) {
    const { userName } = makeLookups(s);
    const role = s.roles.find(r => r.id === user.role_id);
    const perms = s.permissions.filter(p => p.role_id === user.role_id);
    return {
      user: {
        id: user.id,
        full_name: user.full_name,
        username: user.username,
        phone: user.phone,
        role_id: user.role_id,
        role_name: role ? role.name : '',
        role_code: role ? role.code : ''
      },
      permissions: perms,
      roles: s.roles,
      categories: s.categories,
      units: s.units,
      warehouses: s.warehouses.map(w => ({
        id: w.id,
        name: w.name,
        address: w.address,
        responsible_user_id: w.responsible_user_id,
        responsible_name: userName(w.responsible_user_id),
        is_active: w.is_active
      })),
      cashboxes: s.cashboxes
    };
  }

  function getDashboard(s) {
    const { custName } = makeLookups(s);
    const now = new Date();
    const today = fmtDate(now);

    const todaySales = s.sales.filter(x => x.sale_date.startsWith(today));
    const todayPurchases = s.purchases.filter(x => x.status === 'TASDIQLANGAN' && x.purchase_date.startsWith(today));
    const todayExpenses = s.expenses.filter(x => x.expense_date.startsWith(today));
    const todayWriteOffs = s.write_offs.filter(x => x.created_at.startsWith(today));

    const todaySalesSum = todaySales.reduce((a, x) => a + x.total_amount, 0);
    const todayPurchasesSum = todayPurchases.reduce((a, x) => a + x.total_amount, 0);
    const todayGrossProfit = todaySales.reduce((a, x) => a + x.gross_profit, 0);
    const todayExpensesSum = todayExpenses.reduce((a, x) => a + x.amount, 0);
    const todayWriteOffsSum = todayWriteOffs.reduce((a, x) => a + x.loss_value, 0);
    const todayNetProfit = todayGrossProfit - todayExpensesSum;

    let totalStockQty = 0;
    let totalStockValue = 0;
    let activeProductInStockCount = 0;
    const lowStockProducts = [];

    for (const p of s.products.filter(x => x.is_active)) {
      const qty = getProductStock(s, p.id, null);
      const val = getProductStockValue(s, p.id, null);
      totalStockQty += qty;
      totalStockValue += val;
      if (qty > 0) activeProductInStockCount++;
      if (qty <= p.min_stock) {
        lowStockProducts.push({ id: p.id, name: p.name, image_url: p.image_url, qty, min_stock: p.min_stock });
      }
    }

    const customerDebtTotal = s.customers.reduce((a, c) => a + c.debt_amount, 0);
    const supplierDebtTotal = s.suppliers.reduce((a, sup) => a + sup.debt_amount, 0);
    const allWriteOffsValue = s.write_offs.reduce((a, w) => a + w.loss_value, 0);

    const dailySalesChart = [];
    for (let i = 6; i >= 0; i--) {
      const dt = addDays(now, -i);
      const d = fmtDate(dt);
      const label = pad2(dt.getDate()) + '.' + pad2(dt.getMonth() + 1);
      const sal = s.sales.filter(x => x.sale_date.startsWith(d)).reduce((a, x) => a + x.total_amount, 0);
      const pur = s.purchases.filter(x => x.status === 'TASDIQLANGAN' && x.purchase_date.startsWith(d)).reduce((a, x) => a + x.total_amount, 0);
      const prof = s.sales.filter(x => x.sale_date.startsWith(d)).reduce((a, x) => a + x.gross_profit, 0);
      dailySalesChart.push({ date: d, label, sales: sal, purchases: pur, profit: prof });
    }

    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const monthlyChart = [];
    for (let m = 5; m >= 0; m--) {
      const dt = new Date(now.getFullYear(), now.getMonth() - m, 1);
      const ym = dt.getFullYear() + '-' + pad2(dt.getMonth() + 1);
      const label = monthNames[dt.getMonth()] + ' ' + dt.getFullYear();
      const sal = s.sales.filter(x => x.sale_date.startsWith(ym)).reduce((a, x) => a + x.total_amount, 0);
      const pur = s.purchases.filter(x => x.status === 'TASDIQLANGAN' && x.purchase_date.startsWith(ym)).reduce((a, x) => a + x.total_amount, 0);
      monthlyChart.push({ month: ym, label, sales: sal, purchases: pur });
    }

    const grouped = {};
    for (const si of s.sale_items) {
      if (!grouped[si.product_id]) grouped[si.product_id] = { qty: 0, rev: 0, cogs: 0 };
      grouped[si.product_id].qty += si.quantity;
      grouped[si.product_id].rev += si.line_total;
      grouped[si.product_id].cogs += si.cogs_total;
    }
    const productStats = Object.keys(grouped).map(k => {
      const gid = Number(k);
      const prod = s.products.find(p => p.id === gid);
      const g = grouped[k];
      return {
        product_id: gid,
        name: prod ? prod.name : ('#' + gid),
        image_url: prod ? prod.image_url : '📦',
        qty: g.qty,
        revenue: g.rev,
        profit: g.rev - g.cogs
      };
    }).sort((a, b) => b.revenue - a.revenue);

    const warehouseStocks = s.warehouses.map(w => {
      const batches = s.stock_batches.filter(b => b.warehouse_id === w.id && b.remaining_qty > 0);
      return {
        id: w.id,
        name: w.name,
        qty: batches.reduce((a, b) => a + b.remaining_qty, 0),
        value: batches.reduce((a, b) => a + b.remaining_qty * b.cost_price, 0)
      };
    });

    return {
      kpis: {
        today_sales: todaySalesSum,
        today_purchases: todayPurchasesSum,
        today_gross_profit: todayGrossProfit,
        today_net_profit: todayNetProfit,
        stock_product_count: activeProductInStockCount,
        total_stock_qty: totalStockQty,
        total_stock_value: totalStockValue,
        customer_debt: customerDebtTotal,
        supplier_debt: supplierDebtTotal,
        today_expenses: todayExpensesSum,
        low_stock_count: lowStockProducts.length,
        today_write_offs: todayWriteOffsSum,
        total_write_offs: allWriteOffsValue
      },
      low_stock_products: lowStockProducts,
      charts: {
        daily_sales: dailySalesChart,
        monthly_sales: monthlyChart,
        top_products: productStats.slice(0, 6),
        product_profits: [...productStats].sort((a, b) => b.profit - a.profit).slice(0, 6),
        warehouse_stocks: warehouseStocks
      },
      recent_sales: [...s.sales].sort((a, b) => b.id - a.id).slice(0, 5).map(x => ({
        id: x.id,
        doc_number: x.doc_number,
        sale_date: x.sale_date,
        customer_name: custName(x.customer_id),
        total_amount: x.total_amount,
        gross_profit: x.gross_profit,
        payment_type: x.payment_type
      }))
    };
  }

  function getProducts(s) {
    return [...s.products].sort((a, b) => a.id - b.id).map(p => {
      const cat = s.categories.find(c => c.id === p.category_id);
      const unit = s.units.find(u => u.id === p.unit_id);
      return {
        id: p.id,
        name: p.name,
        category_id: p.category_id,
        category_name: cat ? cat.name : '',
        grade: p.grade,
        unit_id: p.unit_id,
        unit_code: unit ? unit.code : 'kg',
        barcode: p.barcode,
        purchase_price: p.purchase_price,
        sale_price: p.sale_price,
        min_stock: p.min_stock,
        image_url: p.image_url,
        note: p.note,
        is_active: p.is_active,
        current_stock: getProductStock(s, p.id, null),
        stock_value: getProductStockValue(s, p.id, null),
        created_at: p.created_at
      };
    });
  }

  function getReport(s, type, from, to) {
    const { prodName, whName, supName, catName, cashName, userName, roleName } = makeLookups(s);
    const inRange = dt => {
      if (!dt) return true;
      const day = dt.length >= 10 ? dt.slice(0, 10) : dt;
      if (from && day < from) return false;
      if (to && day > to) return false;
      return true;
    };

    if (type === 'daily_sales' || type === 'monthly_sales' || type === 'yearly_sales') {
      const keyLen = type === 'daily_sales' ? 10 : (type === 'monthly_sales' ? 7 : 4);
      const groups = {};
      for (const x of s.sales.filter(sl => inRange(sl.sale_date))) {
        const key = x.sale_date.slice(0, Math.min(keyLen, x.sale_date.length));
        if (!groups[key]) groups[key] = [];
        groups[key].push(x);
      }
      const rows = Object.keys(groups).sort((a, b) => (a < b ? 1 : -1)).map(k => {
        const arr = groups[k];
        return {
          davr: k,
          sotuvlar_soni: arr.length,
          jami_savdo: arr.reduce((a, x) => a + x.total_amount, 0),
          tolangan: arr.reduce((a, x) => a + x.paid_amount, 0),
          qarz: arr.reduce((a, x) => a + x.debt_amount, 0),
          tannarx: arr.reduce((a, x) => a + x.cogs_amount, 0),
          yalpi_foyda: arr.reduce((a, x) => a + x.gross_profit, 0)
        };
      });
      const title = type === 'daily_sales' ? 'Kunlik savdo hisoboti' : (type === 'monthly_sales' ? 'Oylik savdo hisoboti' : 'Yillik savdo hisoboti');
      return { title, rows };
    }
    if (type === 'purchases') {
      const rows = s.purchases.filter(p => p.status === 'TASDIQLANGAN' && inRange(p.purchase_date))
        .sort((a, b) => b.id - a.id)
        .map(p => ({
          hujjat: p.doc_number,
          sana: p.purchase_date,
          yetkazib_beruvchi: supName(p.supplier_id),
          ombor: whName(p.warehouse_id),
          jami_summa: p.total_amount,
          tolangan: p.paid_amount,
          qarz: p.debt_amount
        }));
      return { title: 'Xaridlar hisoboti', rows };
    }
    if (type === 'stock') {
      const rows = s.products.map(p => ({
        mahsulot: p.name,
        kategoriya: catName(p.category_id),
        nav: p.grade,
        qoldiq_kg: getProductStock(s, p.id, null),
        min_qoldiq: p.min_stock,
        ombor_qiymati: getProductStockValue(s, p.id, null),
        sotuv_narxi: p.sale_price
      }));
      return { title: "Ombor qoldig'i hisoboti", rows };
    }
    if (type === 'product_profit') {
      const grouped = {};
      for (const si of s.sale_items) {
        if (!grouped[si.product_id]) grouped[si.product_id] = { qty: 0, rev: 0, cogs: 0 };
        grouped[si.product_id].qty += si.quantity;
        grouped[si.product_id].rev += si.line_total;
        grouped[si.product_id].cogs += si.cogs_total;
      }
      const rows = Object.keys(grouped).map(k => {
        const pid = Number(k);
        const prod = s.products.find(p => p.id === pid);
        const g = grouped[k];
        return {
          mahsulot: prod ? prod.name : ('#' + pid),
          sotilgan_miqdor: g.qty,
          savdo_tushumi: g.rev,
          fifo_tannarx: g.cogs,
          yalpi_foyda: g.rev - g.cogs
        };
      }).sort((a, b) => b.yalpi_foyda - a.yalpi_foyda);
      return { title: "Mahsulotlar bo'yicha foyda hisoboti", rows };
    }
    if (type === 'expenses') {
      const rows = s.expenses.filter(e => inRange(e.expense_date))
        .sort((a, b) => b.id - a.id)
        .map(e => ({
          sana: e.expense_date,
          kategoriya: e.category,
          kassa: cashName(e.cashbox_id),
          summa: e.amount,
          izoh: e.note,
          masul: userName(e.user_id)
        }));
      return { title: 'Xarajatlar hisoboti', rows };
    }
    if (type === 'customer_debts') {
      const rows = s.customers.filter(c => c.id !== 1).map(c => ({
        mijoz: c.name,
        telefon: c.phone,
        jami_xarid: c.total_bought,
        tolangan: c.total_paid,
        qarzdorlik: c.debt_amount
      })).sort((a, b) => b.qarzdorlik - a.qarzdorlik);
      return { title: 'Mijozlar qarzdorligi hisoboti', rows };
    }
    if (type === 'supplier_debts') {
      const rows = s.suppliers.map(sup => ({
        yetkazib_beruvchi: sup.name,
        telefon: sup.phone,
        jami_xarid: sup.total_purchased,
        tolangan: sup.total_paid,
        qarzdorlik: sup.debt_amount
      })).sort((a, b) => b.qarzdorlik - a.qarzdorlik);
      return { title: 'Yetkazib beruvchilar qarzdorligi hisoboti', rows };
    }
    if (type === 'write_offs') {
      const rows = s.write_offs.filter(w => inRange(w.created_at))
        .sort((a, b) => b.id - a.id)
        .map(w => ({
          hujjat: w.doc_number,
          sana: w.created_at,
          mahsulot: prodName(w.product_id),
          miqdor_kg: w.quantity,
          zarar_qiymati: w.loss_value,
          sabab: w.reason_type,
          masul: userName(w.user_id)
        }));
      return { title: "Mahsulot yo'qotilishi hisoboti", rows };
    }
    if (type === 'cashbox') {
      const rows = s.payments.filter(p => inRange(p.paid_at))
        .sort((a, b) => b.id - a.id)
        .map(p => ({
          sana: p.paid_at,
          yonalish: p.direction,
          kassa: cashName(p.cashbox_id),
          usul: p.payment_method,
          summa: p.amount,
          hujjat: p.doc_ref,
          izoh: p.note
        }));
      return { title: 'Kassa hisoboti', rows };
    }
    if (type === 'staff') {
      const rows = s.users.map(u => {
        const uSales = s.sales.filter(sl => sl.user_id === u.id && inRange(sl.sale_date));
        const uPur = s.purchases.filter(pr => pr.user_id === u.id && pr.status === 'TASDIQLANGAN' && inRange(pr.purchase_date));
        return {
          xodim: u.full_name,
          rol: roleName(u.role_id),
          sotuvlar_soni: uSales.length,
          sotuv_summasi: uSales.reduce((a, x) => a + x.total_amount, 0),
          xaridlar_soni: uPur.length,
          xarid_summasi: uPur.reduce((a, x) => a + x.total_amount, 0)
        };
      });
      return { title: 'Xodimlar faoliyati hisoboti', rows };
    }
    throw new ApiError(400, "Noma'lum hisobot turi.");
  }

  function parseIdSegment(path, index) {
    const segs = path.split('/').filter(Boolean);
    const id = parseInt(segs[index - 1], 10);
    if (!Number.isFinite(id)) throw new ApiError(400, "Noto'g'ri ID parametri.");
    return id;
  }

  async function handle(rawPath, options = {}, token = '') {
    const method = (options.method || 'GET').toUpperCase();
    const url = new URL(rawPath, 'http://localhost');
    const path = url.pathname;
    const body = options.body ? (typeof options.body === 'string' ? JSON.parse(options.body) : options.body) : {};

    const s = loadState();
    const { userName, prodName, whName, cashName, roleName } = makeLookups(s);

    // Public auth endpoints
    if (path === '/api/auth/login' && method === 'POST') {
      const uname = strVal(body.username).trim().toLowerCase();
      const pass = strVal(body.password);
      const found = s.users.find(u => u.username.toLowerCase() === uname);
      if (!found || !found.is_active || !verifyPassword(pass, found.password_hash)) {
        throw new ApiError(401, "Login yoki parol noto'g'ri (yoki hisob faolsizlantirilgan).");
      }
      found.last_login_at = fmtDateTime(new Date());
      logAudit(s, found, 'Tizimga kirdi', 'Autentifikatsiya', found.username);
      saveState(s);

      const newToken = 'local_' + Math.random().toString(36).slice(2) + Date.now().toString(36);
      const sessions = loadSessions();
      sessions[newToken] = found.id;
      saveSessions(sessions);
      return clone({ token: newToken, bootstrap: getBootstrap(s, found) });
    }

    if (path === '/api/auth/logout' && method === 'POST') {
      if (token) {
        const sessions = loadSessions();
        delete sessions[token];
        saveSessions(sessions);
      }
      return { ok: true };
    }

    // Authenticated endpoints
    const user = requireAuth(s, token);

    if (path === '/api/bootstrap' && method === 'GET') {
      return clone(getBootstrap(s, user));
    }

    if (path === '/api/dashboard' && method === 'GET') {
      requirePerm(s, user, 'dashboard', 'view');
      return clone(getDashboard(s));
    }

    // Products
    if (path === '/api/products' && method === 'GET') {
      requirePerm(s, user, 'products', 'view');
      return clone(getProducts(s));
    }
    if (path === '/api/products' && method === 'POST') {
      requirePerm(s, user, 'products', 'create');
      const name = strVal(body.name).trim();
      if (!name) throw new ApiError(400, 'Mahsulot nomi kiritilishi shart.');
      let barcode = strVal(body.barcode).trim();
      if (!barcode) barcode = '4780001' + String(s.products.length + 100).padStart(5, '0');
      if (s.products.some(p => p.barcode === barcode)) throw new ApiError(400, 'Bu shtrix-kod boshqa mahsulotda band.');
      const prod = {
        id: nextId(s.products),
        name,
        category_id: intVal(body.category_id, 1),
        grade: strVal(body.grade, 'Oliy nav'),
        unit_id: intVal(body.unit_id, 1),
        barcode,
        purchase_price: num(body.purchase_price, 0),
        sale_price: num(body.sale_price, 0),
        min_stock: num(body.min_stock, 50),
        image_url: strVal(body.image_url, '🥬'),
        note: strVal(body.note, ''),
        is_active: true,
        created_at: fmtDateTime(new Date())
      };
      s.products.push(prod);
      logAudit(s, user, "Yangi mahsulot qo'shildi", 'Mahsulotlar', prod.name);
      saveState(s);
      return clone(prod);
    }
    if (path.startsWith('/api/products/') && path.endsWith('/history') && method === 'GET') {
      requirePerm(s, user, 'products', 'view');
      const id = parseIdSegment(path, 3);
      const prod = s.products.find(p => p.id === id);
      if (!prod) throw new ApiError(404, 'Mahsulot topilmadi.');
      const batches = s.stock_batches
        .filter(b => b.product_id === id)
        .sort((a, b) => (a.received_at < b.received_at ? -1 : 1))
        .map(b => ({
          id: b.id,
          batch_code: b.batch_code,
          warehouse_name: whName(b.warehouse_id),
          initial_qty: b.initial_qty,
          remaining_qty: b.remaining_qty,
          cost_price: b.cost_price,
          received_at: b.received_at
        }));
      const movements = s.stock_movements
        .filter(m => m.product_id === id)
        .sort((a, b) => b.id - a.id)
        .slice(0, 60)
        .map(m => ({
          id: m.id,
          movement_type: m.movement_type,
          doc_number: m.doc_number,
          warehouse_name: whName(m.warehouse_id),
          quantity_delta: m.quantity_delta,
          unit_cost: m.unit_cost,
          reason: m.reason,
          user_name: userName(m.user_id),
          created_at: m.created_at
        }));
      return clone({ product: prod, batches, movements });
    }
    if (path.startsWith('/api/products/') && path.endsWith('/toggle') && method === 'POST') {
      requirePerm(s, user, 'products', 'edit');
      const id = parseIdSegment(path, 3);
      const prod = s.products.find(p => p.id === id);
      if (!prod) throw new ApiError(404, 'Mahsulot topilmadi.');
      prod.is_active = !prod.is_active;
      logAudit(s, user, prod.is_active ? 'Mahsulot faollashtirildi' : 'Mahsulot faolsizlantirildi', 'Mahsulotlar', prod.name);
      saveState(s);
      return clone(prod);
    }
    if (path.startsWith('/api/products/') && method === 'PUT') {
      requirePerm(s, user, 'products', 'edit');
      const id = parseIdSegment(path, 3);
      const prod = s.products.find(p => p.id === id);
      if (!prod) throw new ApiError(404, 'Mahsulot topilmadi.');
      const name = strVal(body.name).trim();
      if (!name) throw new ApiError(400, 'Mahsulot nomi kiritilishi shart.');
      let barcode = strVal(body.barcode).trim();
      if (!barcode) barcode = '4780001' + String(s.products.length + 100).padStart(5, '0');
      if (s.products.some(p => p.barcode === barcode && p.id !== id)) throw new ApiError(400, 'Bu shtrix-kod boshqa mahsulotda band.');
      prod.name = name;
      prod.category_id = intVal(body.category_id, 1);
      prod.grade = strVal(body.grade, prod.grade);
      prod.unit_id = intVal(body.unit_id, 1);
      prod.barcode = barcode;
      prod.purchase_price = num(body.purchase_price, prod.purchase_price);
      prod.sale_price = num(body.sale_price, prod.sale_price);
      prod.min_stock = num(body.min_stock, prod.min_stock);
      prod.image_url = strVal(body.image_url, prod.image_url);
      prod.note = strVal(body.note, prod.note);
      if ('is_active' in body) prod.is_active = boolVal(body.is_active, prod.is_active);
      logAudit(s, user, 'Mahsulot tahrirlandi', 'Mahsulotlar', prod.name);
      saveState(s);
      return clone(prod);
    }

    // Warehouses & Inventory
    if (path === '/api/warehouses/overview' && method === 'GET') {
      requirePerm(s, user, 'warehouses', 'view');
      const warehouses = s.warehouses.map(w => {
        const batches = s.stock_batches.filter(b => b.warehouse_id === w.id && b.remaining_qty > 0);
        const byProd = {};
        for (const b of batches) {
          if (!byProd[b.product_id]) byProd[b.product_id] = { qty: 0, value: 0 };
          byProd[b.product_id].qty += b.remaining_qty;
          byProd[b.product_id].value += b.remaining_qty * b.cost_price;
        }
        const items = Object.keys(byProd).map(k => {
          const pid = Number(k);
          const p = s.products.find(x => x.id === pid);
          return {
            product_id: pid,
            product_name: p ? p.name : ('#' + pid),
            image_url: p ? p.image_url : '📦',
            qty: byProd[k].qty,
            value: byProd[k].value
          };
        });
        return {
          id: w.id,
          name: w.name,
          address: w.address,
          responsible_user_id: w.responsible_user_id,
          responsible_name: userName(w.responsible_user_id),
          total_qty: batches.reduce((a, b) => a + b.remaining_qty, 0),
          total_value: batches.reduce((a, b) => a + b.remaining_qty * b.cost_price, 0),
          product_count: items.length,
          items
        };
      });
      const batches = [...s.stock_batches].sort((a, b) => b.id - a.id).map(b => ({
        id: b.id,
        batch_code: b.batch_code,
        product_id: b.product_id,
        product_name: prodName(b.product_id),
        warehouse_id: b.warehouse_id,
        warehouse_name: whName(b.warehouse_id),
        initial_qty: b.initial_qty,
        remaining_qty: b.remaining_qty,
        cost_price: b.cost_price,
        stock_value: b.remaining_qty * b.cost_price,
        received_at: b.received_at
      }));
      const movements = [...s.stock_movements].sort((a, b) => b.id - a.id).slice(0, 120).map(m => ({
        id: m.id,
        movement_type: m.movement_type,
        doc_number: m.doc_number,
        product_name: prodName(m.product_id),
        warehouse_name: whName(m.warehouse_id),
        quantity_delta: m.quantity_delta,
        unit_cost: m.unit_cost,
        reason: m.reason,
        user_name: userName(m.user_id),
        created_at: m.created_at
      }));
      const inventory_checks = [...s.inventory_checks].sort((a, b) => b.id - a.id).map(i => ({
        id: i.id,
        doc_number: i.doc_number,
        warehouse_name: whName(i.warehouse_id),
        product_name: prodName(i.product_id),
        system_qty: i.system_qty,
        actual_qty: i.actual_qty,
        diff_qty: i.diff_qty,
        note: i.note,
        user_name: userName(i.user_id),
        checked_at: i.checked_at
      }));
      return clone({ warehouses, batches, movements, inventory_checks });
    }
    if (path === '/api/warehouses' && method === 'POST') {
      requirePerm(s, user, 'warehouses', 'create');
      const name = strVal(body.name).trim();
      if (!name) throw new ApiError(400, 'Ombor nomi kiritilishi shart.');
      const w = {
        id: nextId(s.warehouses),
        name,
        address: strVal(body.address, ''),
        responsible_user_id: intVal(body.responsible_user_id, user.id),
        is_active: true,
        created_at: fmtDateTime(new Date())
      };
      s.warehouses.push(w);
      logAudit(s, user, 'Yangi ombor yaratildi', 'Ombor', w.name);
      saveState(s);
      return clone(w);
    }
    if (path === '/api/warehouses/transfer' && method === 'POST') {
      requirePerm(s, user, 'warehouses', 'create');
      const fromW = intVal(body.from_warehouse_id);
      const toW = intVal(body.to_warehouse_id);
      const prodId = intVal(body.product_id);
      const qty = num(body.quantity);
      const note = strVal(body.note, "Omborlararo ko'chirish");
      if (fromW === toW) throw new ApiError(400, "Manba va qabul qiluvchi ombor bir xil bo'lishi mumkin emas.");
      if (qty <= 0) throw new ApiError(400, "Miqdor 0 dan katta bo'lishi kerak.");
      const docNum = 'KCH-' + fmtStamp(new Date()).replace('_', '-');
      const cogs = consumeFifo(s, prodId, fromW, qty, 'KOCHIRISH', docNum, note, user.id);
      const avgCost = round2(cogs / qty);
      addBatch(s, prodId, toW, null, qty, avgCost, docNum, 'KOCHIRISH', note, user.id);
      logAudit(s, user, "Omborlararo ko'chirish", 'Ombor', `${docNum}: ${qty} kg ko'chirildi`);
      saveState(s);
      return { ok: true, doc_number: docNum, cogs };
    }
    if (path === '/api/inventory' && method === 'POST') {
      requirePerm(s, user, 'warehouses', 'create');
      const wId = intVal(body.warehouse_id);
      const prodId = intVal(body.product_id);
      const actualQty = num(body.actual_qty);
      const note = strVal(body.note, 'Inventarizatsiya tekshiruvi');
      if (actualQty < 0) throw new ApiError(400, "Haqiqiy miqdor manfiy bo'lishi mumkin emas.");
      const sysQty = getProductStock(s, prodId, wId);
      const diff = actualQty - sysQty;
      const docNum = 'INV-' + fmtStamp(new Date()).replace('_', '-');
      if (diff > 0) {
        const prod = s.products.find(p => p.id === prodId);
        const cost = prod ? prod.purchase_price : 0;
        addBatch(s, prodId, wId, null, diff, cost, docNum, 'INVENTARIZATSIYA', 'Inventarizatsiya ortiqchasi: ' + note, user.id);
      } else if (diff < 0) {
        consumeFifo(s, prodId, wId, Math.abs(diff), 'INVENTARIZATSIYA', docNum, 'Inventarizatsiya kamomadi: ' + note, user.id);
      }
      const rec = {
        id: nextId(s.inventory_checks),
        doc_number: docNum,
        warehouse_id: wId,
        product_id: prodId,
        system_qty: sysQty,
        actual_qty: actualQty,
        diff_qty: diff,
        note,
        user_id: user.id,
        checked_at: fmtDateTime(new Date())
      };
      s.inventory_checks.unshift(rec);
      logAudit(s, user, "Inventarizatsiya o'tkazildi", 'Ombor', `${docNum}: Farq ${round2(diff)} kg`);
      saveState(s);
      return clone(rec);
    }

    // Purchases
    if (path === '/api/purchases' && method === 'GET') {
      requirePerm(s, user, 'purchases', 'view');
      return clone([...s.purchases].sort((a, b) => b.id - a.id).map(p => {
        const sup = s.suppliers.find(x => x.id === p.supplier_id);
        const wh = s.warehouses.find(x => x.id === p.warehouse_id);
        const items = s.purchase_items.filter(i => i.purchase_id === p.id).map(i => ({
          id: i.id,
          product_id: i.product_id,
          product_name: prodName(i.product_id),
          quantity: i.quantity,
          unit_price: i.unit_price,
          line_total: i.line_total
        }));
        return {
          id: p.id,
          doc_number: p.doc_number,
          purchase_date: p.purchase_date,
          supplier_id: p.supplier_id,
          supplier_name: sup ? sup.name : '',
          warehouse_id: p.warehouse_id,
          warehouse_name: wh ? wh.name : '',
          user_name: userName(p.user_id),
          subtotal: p.subtotal,
          discount: p.discount,
          transport_cost: p.transport_cost,
          extra_cost: p.extra_cost,
          total_amount: p.total_amount,
          paid_amount: p.paid_amount,
          debt_amount: p.debt_amount,
          status: p.status,
          note: p.note,
          items
        };
      }));
    }
    if (path === '/api/purchases' && method === 'POST') {
      requirePerm(s, user, 'purchases', 'create');
      const supId = intVal(body.supplier_id);
      const whId = intVal(body.warehouse_id);
      const date = strVal(body.purchase_date, fmtDate(new Date()));
      const discount = num(body.discount, 0);
      const transport = num(body.transport_cost, 0);
      const extra = num(body.extra_cost, 0);
      let paid = num(body.paid_amount, 0);
      const cashboxId = intVal(body.cashbox_id, 1);
      const note = strVal(body.note, '');
      const itemsList = Array.isArray(body.items) ? body.items : [];

      const sup = s.suppliers.find(x => x.id === supId);
      if (!sup) throw new ApiError(400, 'Yetkazib beruvchi tanlanmagan.');
      if (itemsList.length === 0) throw new ApiError(400, "Kamida 1 ta mahsulot qo'shing.");

      const purId = nextId(s.purchases);
      const docNum = `XRD-${new Date().getFullYear()}-${pad3(purId)}`;
      let sub = 0;
      const createdItems = [];
      let nextItemId = nextId(s.purchase_items);
      for (const it of itemsList) {
        const prodId = intVal(it.product_id);
        const qty = num(it.quantity);
        const price = num(it.unit_price);
        if (qty <= 0 || price < 0) throw new ApiError(400, "Miqdor va narx to'g'ri kiritilishi shart.");
        const lt = round2(qty * price);
        sub += lt;
        createdItems.push({ id: nextItemId++, purchase_id: purId, product_id: prodId, quantity: qty, unit_price: price, line_total: lt });
      }
      const total = Math.max(0, sub - discount + transport + extra);
      if (paid > total) paid = total;
      const debt = total - paid;

      const cb = s.cashboxes.find(c => c.id === cashboxId);
      if (paid > 0 && cb) {
        if (cb.balance < paid) throw new ApiError(400, `'${cb.name}' kassasida mablag' yetarli emas! Mavjud: ${Math.round(cb.balance).toLocaleString('en-US')} so'm.`);
        cb.balance -= paid;
      }

      const pur = {
        id: purId, doc_number: docNum, purchase_date: date, supplier_id: supId, warehouse_id: whId, user_id: user.id,
        subtotal: sub, discount, transport_cost: transport, extra_cost: extra, total_amount: total,
        paid_amount: paid, debt_amount: debt, status: 'TASDIQLANGAN', note, created_at: fmtDateTime(new Date())
      };
      s.purchases.push(pur);
      s.purchase_items.push(...createdItems);
      for (const ci of createdItems) {
        addBatch(s, ci.product_id, whId, pur.id, ci.quantity, ci.unit_price, docNum, 'KIRIM', 'Xarid hujjati: ' + docNum, user.id);
        const prod = s.products.find(p => p.id === ci.product_id);
        if (prod) prod.purchase_price = ci.unit_price;
      }
      sup.total_purchased += total;
      sup.total_paid += paid;
      sup.debt_amount += debt;

      if (paid > 0 && cb) {
        s.payments.unshift({
          id: nextId(s.payments), direction: 'CHIQIM', entity_type: 'YETKAZIB_BERUVCHI', entity_id: supId,
          cashbox_id: cb.id, target_cashbox_id: null, amount: paid, payment_method: cb.type,
          doc_ref: docNum, note: "Xarid uchun to'lov: " + docNum, user_id: user.id, paid_at: fmtDateTime(new Date())
        });
      }
      logAudit(s, user, 'Xarid tasdiqlandi', 'Xarid', `${docNum} | Jami: ${Math.round(total).toLocaleString('en-US')} so'm`);
      saveState(s);
      return clone(pur);
    }
    if (path.startsWith('/api/purchases/') && path.endsWith('/cancel') && method === 'POST') {
      requirePerm(s, user, 'purchases', 'edit');
      const id = parseIdSegment(path, 3);
      const pur = s.purchases.find(p => p.id === id);
      if (!pur) throw new ApiError(404, 'Xarid topilmadi.');
      if (pur.status === 'BEKOR_QILINGAN') throw new ApiError(400, 'Bu xarid allaqachon bekor qilingan.');
      const batches = s.stock_batches.filter(b => b.purchase_id === pur.id);
      if (batches.some(b => b.remaining_qty < b.initial_qty)) {
        throw new ApiError(400, "Ushbu xarid partiyasidan mahsulot allaqachon sotilgan yoki chiqarilgan, bekor qilib bo'lmaydi.");
      }
      const nowStr = fmtDateTime(new Date());
      for (const b of batches) {
        const rem = b.remaining_qty;
        b.remaining_qty = 0;
        s.stock_movements.unshift({
          id: nextId(s.stock_movements), movement_type: 'KIRIM', doc_number: pur.doc_number + '-BEKOR',
          product_id: b.product_id, warehouse_id: b.warehouse_id, batch_id: b.id, quantity_delta: -rem,
          unit_cost: b.cost_price, reason: 'Xarid bekor qilindi: ' + pur.doc_number, user_id: user.id, created_at: nowStr
        });
      }
      const sup = s.suppliers.find(x => x.id === pur.supplier_id);
      if (sup) {
        sup.total_purchased = Math.max(0, sup.total_purchased - pur.total_amount);
        sup.total_paid = Math.max(0, sup.total_paid - pur.paid_amount);
        sup.debt_amount = Math.max(0, sup.debt_amount - pur.debt_amount);
      }
      if (pur.paid_amount > 0) {
        const cb = s.cashboxes.find(c => c.id === 3) || s.cashboxes[0];
        if (cb) {
          cb.balance += pur.paid_amount;
          s.payments.unshift({
            id: nextId(s.payments), direction: 'KIRIM', entity_type: 'YETKAZIB_BERUVCHI', entity_id: pur.supplier_id,
            cashbox_id: cb.id, target_cashbox_id: null, amount: pur.paid_amount, payment_method: cb.type,
            doc_ref: pur.doc_number + '-BEKOR', note: "Bekor qilingan xarid mablag'i qaytarildi", user_id: user.id, paid_at: nowStr
          });
        }
      }
      pur.status = 'BEKOR_QILINGAN';
      logAudit(s, user, 'Xarid bekor qilindi', 'Xarid', pur.doc_number);
      saveState(s);
      return clone(pur);
    }

    // Sales & Returns
    if (path === '/api/sales' && method === 'GET') {
      requirePerm(s, user, 'sales', 'view');
      const sales = [...s.sales].sort((a, b) => b.id - a.id).map(x => {
        const cust = x.customer_id != null ? s.customers.find(c => c.id === x.customer_id) : null;
        const wh = s.warehouses.find(w => w.id === x.warehouse_id);
        const items = s.sale_items.filter(si => si.sale_id === x.id).map(si => ({
          id: si.id,
          product_id: si.product_id,
          product_name: prodName(si.product_id),
          quantity: si.quantity,
          sale_price: si.sale_price,
          cogs_total: si.cogs_total,
          line_total: si.line_total
        }));
        return {
          id: x.id,
          doc_number: x.doc_number,
          sale_date: x.sale_date,
          customer_id: x.customer_id,
          customer_name: cust ? cust.name : 'Naqd Mijoz',
          warehouse_id: x.warehouse_id,
          warehouse_name: wh ? wh.name : '',
          user_name: userName(x.user_id),
          subtotal: x.subtotal,
          discount: x.discount,
          total_amount: x.total_amount,
          paid_amount: x.paid_amount,
          debt_amount: x.debt_amount,
          cogs_amount: x.cogs_amount,
          gross_profit: x.gross_profit,
          payment_type: x.payment_type,
          status: x.status,
          items
        };
      });
      const returns = [...s.returns].sort((a, b) => b.id - a.id).map(r => ({
        id: r.id,
        doc_number: r.doc_number,
        return_type: r.return_type,
        product_id: r.product_id,
        product_name: prodName(r.product_id),
        warehouse_name: whName(r.warehouse_id),
        quantity: r.quantity,
        unit_price: r.unit_price,
        total_amount: r.total_amount,
        reason: r.reason,
        user_name: userName(r.user_id),
        created_at: r.created_at
      }));
      return clone({ sales, returns });
    }
    if (path === '/api/sales' && method === 'POST') {
      requirePerm(s, user, 'sales', 'create');
      const custId = nullableInt(body.customer_id);
      const whId = intVal(body.warehouse_id, 1);
      const discount = num(body.discount, 0);
      const payType = strVal(body.payment_type, 'NAQD');
      let cashPart = num(body.cash_amount, 0);
      let cardPart = num(body.card_amount, 0);
      let bankPart = num(body.bank_amount, 0);
      const itemsList = Array.isArray(body.items) ? body.items : [];
      if (itemsList.length === 0) throw new ApiError(400, "Savat bo'sh! Mahsulot qo'shing.");

      const saleId = nextId(s.sales);
      const docNum = `STV-${new Date().getFullYear()}-${pad3(saleId)}`;
      let sub = 0;
      let cogs = 0;
      const saleItems = [];
      let nextItemId = nextId(s.sale_items);

      for (const it of itemsList) {
        const prodId = intVal(it.product_id);
        const qty = num(it.quantity);
        const price = num(it.sale_price);
        if (qty <= 0 || price < 0) throw new ApiError(400, "Sotuv miqdori va narxi to'g'ri kiritilishi kerak.");
        const itemCogs = consumeFifo(s, prodId, whId, qty, 'SOTUV', docNum, 'Sotuv cheki: ' + docNum, user.id);
        const lt = round2(qty * price);
        sub += lt;
        cogs += itemCogs;
        saleItems.push({ id: nextItemId++, sale_id: saleId, product_id: prodId, quantity: qty, sale_price: price, cogs_total: itemCogs, line_total: lt });
      }

      const total = Math.max(0, sub - discount);
      let paid = 0;
      if (payType === 'NAQD') { paid = total; cashPart = total; cardPart = 0; bankPart = 0; }
      else if (payType === 'KARTA') { paid = total; cardPart = total; cashPart = 0; bankPart = 0; }
      else if (payType === 'BANK') { paid = total; bankPart = total; cashPart = 0; cardPart = 0; }
      else if (payType === 'NASIYA') { paid = 0; cashPart = 0; cardPart = 0; bankPart = 0; }
      else if (payType === 'ARALASH') { paid = Math.min(total, cashPart + cardPart + bankPart); }

      const debt = Math.max(0, total - paid);
      if (debt > 0 && (custId == null || custId === 1)) {
        throw new ApiError(400, 'Nasiya savdo uchun aniq mijozni tanlang!');
      }

      const nowStr = fmtDateTime(new Date());
      const sale = {
        id: saleId, doc_number: docNum, sale_date: nowStr, customer_id: custId != null ? custId : 1,
        warehouse_id: whId, user_id: user.id, subtotal: sub, discount, total_amount: total,
        paid_amount: paid, debt_amount: debt, cogs_amount: cogs, gross_profit: total - cogs,
        payment_type: payType, status: 'YAKUNLANGAN', created_at: nowStr
      };
      s.sales.push(sale);
      s.sale_items.push(...saleItems);

      const cust = s.customers.find(c => c.id === sale.customer_id);
      if (cust) {
        cust.total_bought += total;
        cust.total_paid += paid;
        cust.debt_amount += debt;
      }

      const addSalePayment = (amount, cbId, pMethod) => {
        if (amount <= 0) return;
        const cb = s.cashboxes.find(c => c.id === cbId);
        if (!cb) return;
        cb.balance += amount;
        s.payments.unshift({
          id: nextId(s.payments), direction: 'KIRIM', entity_type: 'MIJOZ', entity_id: sale.customer_id,
          cashbox_id: cb.id, target_cashbox_id: null, amount, payment_method: pMethod,
          doc_ref: sale.doc_number, note: 'Sotuv tushumi: ' + sale.doc_number, user_id: user.id, paid_at: nowStr
        });
      };
      addSalePayment(cashPart, 1, 'NAQD');
      addSalePayment(cardPart, 2, 'KARTA');
      addSalePayment(bankPart, 3, 'BANK');

      logAudit(s, user, 'Sotuv amalga oshirildi', 'Savdo', `${docNum} | Summa: ${Math.round(total).toLocaleString('en-US')} so'm | Foyda: ${Math.round(sale.gross_profit).toLocaleString('en-US')} so'm`);
      saveState(s);
      return clone({
        sale,
        customer_name: cust ? cust.name : 'Naqd Mijoz',
        warehouse_name: whName(whId),
        items: saleItems.map(si => ({
          product_name: prodName(si.product_id),
          quantity: si.quantity,
          sale_price: si.sale_price,
          line_total: si.line_total
        }))
      });
    }
    if (path === '/api/returns' && method === 'POST') {
      requirePerm(s, user, 'sales', 'create');
      const rType = strVal(body.return_type, 'MIJOZDAN');
      const prodId = intVal(body.product_id);
      const whId = intVal(body.warehouse_id, 1);
      const qty = num(body.quantity);
      const price = num(body.unit_price);
      const reason = strVal(body.reason, 'Qaytarish');
      if (qty <= 0) throw new ApiError(400, "Miqdor 0 dan katta bo'lishi kerak.");

      const id = nextId(s.returns);
      const docNum = `QYT-${new Date().getFullYear()}-${pad3(id)}`;
      const total = round2(qty * price);
      if (rType === 'MIJOZDAN') {
        const prod = s.products.find(p => p.id === prodId);
        const cost = prod ? prod.purchase_price : price;
        addBatch(s, prodId, whId, null, qty, cost, docNum, 'QAYTARISH', 'Mijozdan qaytarildi: ' + reason, user.id);
      } else {
        consumeFifo(s, prodId, whId, qty, 'QAYTARISH', docNum, 'Yetkazib beruvchiga qaytarildi: ' + reason, user.id);
      }
      const rec = {
        id, doc_number: docNum, return_type: rType, ref_doc_id: nullableInt(body.ref_doc_id),
        product_id: prodId, warehouse_id: whId, quantity: qty, unit_price: price,
        total_amount: total, reason, user_id: user.id, created_at: fmtDateTime(new Date())
      };
      s.returns.unshift(rec);
      logAudit(s, user, 'Mahsulot qaytarildi', 'Savdo', `${docNum} (${rType}): ${qty} kg`);
      saveState(s);
      return clone(rec);
    }

    // Customers
    if (path === '/api/customers' && method === 'GET') {
      requirePerm(s, user, 'customers', 'view');
      return clone([...s.customers].sort((a, b) => a.id - b.id));
    }
    if (path === '/api/customers' && method === 'POST') {
      requirePerm(s, user, 'customers', 'create');
      const name = strVal(body.name).trim();
      if (!name) throw new ApiError(400, 'Mijoz nomi kiritilishi shart.');
      const c = {
        id: nextId(s.customers), name, phone: strVal(body.phone, ''), address: strVal(body.address, ''),
        inn: strVal(body.inn, ''), total_bought: 0, total_paid: 0, debt_amount: 0, created_at: fmtDateTime(new Date())
      };
      s.customers.push(c);
      logAudit(s, user, "Yangi mijoz qo'shildi", 'Mijozlar', c.name);
      saveState(s);
      return clone(c);
    }
    if (path.startsWith('/api/customers/') && path.endsWith('/pay') && method === 'POST') {
      requirePerm(s, user, 'finance', 'create');
      const id = parseIdSegment(path, 3);
      const c = s.customers.find(x => x.id === id);
      if (!c) throw new ApiError(404, 'Mijoz topilmadi.');
      let amount = num(body.amount);
      const cbId = intVal(body.cashbox_id, 1);
      const note = strVal(body.note, "Mijoz qarzi to'lovi");
      if (amount <= 0) throw new ApiError(400, "To'lov summasi 0 dan katta bo'lishi kerak.");
      if (amount > c.debt_amount) amount = c.debt_amount;
      const cb = s.cashboxes.find(x => x.id === cbId);
      if (!cb) throw new ApiError(400, 'Kassa topilmadi.');
      c.total_paid += amount;
      c.debt_amount = Math.max(0, c.debt_amount - amount);
      cb.balance += amount;
      const payId = nextId(s.payments);
      s.payments.unshift({
        id: payId, direction: 'KIRIM', entity_type: 'MIJOZ', entity_id: c.id, cashbox_id: cb.id,
        target_cashbox_id: null, amount, payment_method: cb.type, doc_ref: 'QRZ-M-' + payId,
        note: `${note} (${c.name})`, user_id: user.id, paid_at: fmtDateTime(new Date())
      });
      logAudit(s, user, "Mijoz qarz to'lovi", 'Moliya', `${c.name}: ${Math.round(amount).toLocaleString('en-US')} so'm qabul qilindi`);
      saveState(s);
      return clone(c);
    }
    if (path.startsWith('/api/customers/') && method === 'PUT') {
      requirePerm(s, user, 'customers', 'edit');
      const id = parseIdSegment(path, 3);
      const c = s.customers.find(x => x.id === id);
      if (!c) throw new ApiError(404, 'Mijoz topilmadi.');
      const name = strVal(body.name).trim();
      if (!name) throw new ApiError(400, 'Mijoz nomi kiritilishi shart.');
      c.name = name;
      c.phone = strVal(body.phone, c.phone);
      c.address = strVal(body.address, c.address);
      c.inn = strVal(body.inn, c.inn);
      logAudit(s, user, 'Mijoz tahrirlandi', 'Mijozlar', c.name);
      saveState(s);
      return clone(c);
    }

    // Suppliers
    if (path === '/api/suppliers' && method === 'GET') {
      requirePerm(s, user, 'suppliers', 'view');
      return clone([...s.suppliers].sort((a, b) => a.id - b.id));
    }
    if (path === '/api/suppliers' && method === 'POST') {
      requirePerm(s, user, 'suppliers', 'create');
      const name = strVal(body.name).trim();
      if (!name) throw new ApiError(400, 'Yetkazib beruvchi nomi shart.');
      const sup = {
        id: nextId(s.suppliers), name, phone: strVal(body.phone, ''), address: strVal(body.address, ''),
        contact_person: strVal(body.contact_person, ''), total_purchased: 0, total_paid: 0, debt_amount: 0,
        created_at: fmtDateTime(new Date())
      };
      s.suppliers.push(sup);
      logAudit(s, user, "Yetkazib beruvchi qo'shildi", 'Yetkazib beruvchilar', sup.name);
      saveState(s);
      return clone(sup);
    }
    if (path.startsWith('/api/suppliers/') && path.endsWith('/pay') && method === 'POST') {
      requirePerm(s, user, 'finance', 'create');
      const id = parseIdSegment(path, 3);
      const sup = s.suppliers.find(x => x.id === id);
      if (!sup) throw new ApiError(404, 'Yetkazib beruvchi topilmadi.');
      let amount = num(body.amount);
      const cbId = intVal(body.cashbox_id, 1);
      const note = strVal(body.note, "Yetkazib beruvchiga qarz to'lovi");
      if (amount <= 0) throw new ApiError(400, "To'lov summasi 0 dan katta bo'lishi kerak.");
      if (amount > sup.debt_amount) amount = sup.debt_amount;
      const cb = s.cashboxes.find(x => x.id === cbId);
      if (!cb) throw new ApiError(400, 'Kassa topilmadi.');
      if (cb.balance < amount) throw new ApiError(400, `'${cb.name}' kassasida mablag' yetarli emas!`);
      sup.total_paid += amount;
      sup.debt_amount = Math.max(0, sup.debt_amount - amount);
      cb.balance -= amount;
      const payId = nextId(s.payments);
      s.payments.unshift({
        id: payId, direction: 'CHIQIM', entity_type: 'YETKAZIB_BERUVCHI', entity_id: sup.id, cashbox_id: cb.id,
        target_cashbox_id: null, amount, payment_method: cb.type, doc_ref: 'QRZ-Y-' + payId,
        note: `${note} (${sup.name})`, user_id: user.id, paid_at: fmtDateTime(new Date())
      });
      logAudit(s, user, "Yetkazib beruvchiga to'lov", 'Moliya', `${sup.name}: ${Math.round(amount).toLocaleString('en-US')} so'm to'landi`);
      saveState(s);
      return clone(sup);
    }
    if (path.startsWith('/api/suppliers/') && method === 'PUT') {
      requirePerm(s, user, 'suppliers', 'edit');
      const id = parseIdSegment(path, 3);
      const sup = s.suppliers.find(x => x.id === id);
      if (!sup) throw new ApiError(404, 'Yetkazib beruvchi topilmadi.');
      const name = strVal(body.name).trim();
      if (!name) throw new ApiError(400, 'Yetkazib beruvchi nomi shart.');
      sup.name = name;
      sup.phone = strVal(body.phone, sup.phone);
      sup.address = strVal(body.address, sup.address);
      sup.contact_person = strVal(body.contact_person, sup.contact_person);
      logAudit(s, user, 'Yetkazib beruvchi tahrirlandi', 'Yetkazib beruvchilar', sup.name);
      saveState(s);
      return clone(sup);
    }

    // Finance, Expenses, Write-offs
    if (path === '/api/finance' && method === 'GET') {
      requirePerm(s, user, 'finance', 'view');
      return clone({
        cashboxes: s.cashboxes,
        expenses: [...s.expenses].sort((a, b) => b.id - a.id).map(e => ({
          id: e.id, category: e.category, amount: e.amount, cashbox_id: e.cashbox_id,
          cashbox_name: cashName(e.cashbox_id), expense_date: e.expense_date, note: e.note, user_name: userName(e.user_id)
        })),
        payments: [...s.payments].sort((a, b) => b.id - a.id).slice(0, 100).map(p => ({
          id: p.id, direction: p.direction, entity_type: p.entity_type, cashbox_name: cashName(p.cashbox_id),
          target_cashbox_name: cashName(p.target_cashbox_id), amount: p.amount, payment_method: p.payment_method,
          doc_ref: p.doc_ref, note: p.note, user_name: userName(p.user_id), paid_at: p.paid_at
        })),
        customer_debts: s.customers.filter(c => c.debt_amount > 0),
        supplier_debts: s.suppliers.filter(sup => sup.debt_amount > 0)
      });
    }
    if (path === '/api/expenses' && method === 'POST') {
      requirePerm(s, user, 'finance', 'create');
      const cat = strVal(body.category, 'Boshqa xarajatlar');
      const amount = num(body.amount);
      const cbId = intVal(body.cashbox_id, 1);
      const date = strVal(body.expense_date, fmtDate(new Date()));
      const note = strVal(body.note, '');
      if (amount <= 0) throw new ApiError(400, "Xarajat summasi 0 dan katta bo'lishi kerak.");
      const cb = s.cashboxes.find(c => c.id === cbId);
      if (!cb) throw new ApiError(400, 'Kassa topilmadi.');
      if (cb.balance < amount) throw new ApiError(400, `'${cb.name}' kassasida mablag' yetarli emas!`);
      cb.balance -= amount;
      const nowStr = fmtDateTime(new Date());
      const exp = {
        id: nextId(s.expenses), category: cat, amount, cashbox_id: cbId, expense_date: date,
        note, user_id: user.id, created_at: nowStr
      };
      s.expenses.unshift(exp);
      s.payments.unshift({
        id: nextId(s.payments), direction: 'CHIQIM', entity_type: 'XARAJAT', entity_id: exp.id,
        cashbox_id: cbId, target_cashbox_id: null, amount, payment_method: cb.type,
        doc_ref: 'XRJ-' + exp.id, note: cat + (note ? ' — ' + note : ''), user_id: user.id, paid_at: nowStr
      });
      logAudit(s, user, 'Xarajat kiritildi', 'Moliya', `${cat}: ${Math.round(amount).toLocaleString('en-US')} so'm`);
      saveState(s);
      return clone(exp);
    }
    if (path === '/api/finance/transfer' && method === 'POST') {
      requirePerm(s, user, 'finance', 'create');
      const fromId = intVal(body.from_cashbox_id);
      const toId = intVal(body.to_cashbox_id);
      const amount = num(body.amount);
      const note = strVal(body.note, "Kassalar o'rtasida o'tkazma");
      if (fromId === toId) throw new ApiError(400, "Kassalar bir xil bo'lishi mumkin emas.");
      if (amount <= 0) throw new ApiError(400, "Summa 0 dan katta bo'lishi kerak.");
      const fromCb = s.cashboxes.find(c => c.id === fromId);
      const toCb = s.cashboxes.find(c => c.id === toId);
      if (!fromCb || !toCb) throw new ApiError(400, 'Kassa topilmadi.');
      if (fromCb.balance < amount) throw new ApiError(400, `'${fromCb.name}' da mablag' yetarli emas!`);
      fromCb.balance -= amount;
      toCb.balance += amount;
      const payId = nextId(s.payments);
      const p = {
        id: payId, direction: 'OTKAZMA', entity_type: 'KASSA', cashbox_id: fromId, target_cashbox_id: toId,
        amount, payment_method: 'OTKAZMA', doc_ref: 'KOT-' + payId, note, user_id: user.id, paid_at: fmtDateTime(new Date())
      };
      s.payments.unshift(p);
      logAudit(s, user, "Kassa o'tkazmasi", 'Moliya', `${fromCb.name} -> ${toCb.name}: ${Math.round(amount).toLocaleString('en-US')} so'm`);
      saveState(s);
      return clone(p);
    }
    if (path === '/api/write-offs' && method === 'GET') {
      requirePerm(s, user, 'write_offs', 'view');
      return clone([...s.write_offs].sort((a, b) => b.id - a.id).map(w => ({
        id: w.id, doc_number: w.doc_number, product_id: w.product_id, product_name: prodName(w.product_id),
        warehouse_id: w.warehouse_id, warehouse_name: whName(w.warehouse_id), quantity: w.quantity,
        loss_value: w.loss_value, reason_type: w.reason_type, note: w.note, user_name: userName(w.user_id), created_at: w.created_at
      })));
    }
    if (path === '/api/write-offs' && method === 'POST') {
      requirePerm(s, user, 'write_offs', 'create');
      const prodId = intVal(body.product_id);
      const whId = intVal(body.warehouse_id, 1);
      const qty = num(body.quantity);
      const reasonType = strVal(body.reason_type, 'Buzilgan mahsulot');
      const note = strVal(body.note, '');
      if (qty <= 0) throw new ApiError(400, "Yo'qotish miqdori 0 dan katta bo'lishi kerak.");
      const id = nextId(s.write_offs);
      const docNum = `YQT-${new Date().getFullYear()}-${pad3(id)}`;
      const lossVal = consumeFifo(s, prodId, whId, qty, 'YOQOTISH', docNum, reasonType + ': ' + note, user.id);
      const rec = {
        id, doc_number: docNum, product_id: prodId, warehouse_id: whId, quantity: qty,
        loss_value: lossVal, reason_type: reasonType, note, user_id: user.id, created_at: fmtDateTime(new Date())
      };
      s.write_offs.unshift(rec);
      logAudit(s, user, "Yo'qotish qayd etildi", "Yo'qotishlar", `${docNum}: ${qty} kg (${Math.round(lossVal).toLocaleString('en-US')} so'm)`);
      saveState(s);
      return clone(rec);
    }

    // Reports
    if (path === '/api/reports' && method === 'GET') {
      requirePerm(s, user, 'reports', 'view');
      const type = url.searchParams.get('type') || 'daily_sales';
      const from = url.searchParams.get('from') || '';
      const to = url.searchParams.get('to') || '';
      return clone(getReport(s, type, from, to));
    }

    // Users, Roles, Audit Logs
    if (path === '/api/users' && method === 'GET') {
      requirePerm(s, user, 'users', 'view');
      return clone({
        users: s.users.map(u => ({
          id: u.id, full_name: u.full_name, username: u.username, phone: u.phone,
          role_id: u.role_id, role_name: roleName(u.role_id), is_active: u.is_active,
          last_login_at: u.last_login_at, created_at: u.created_at
        })),
        roles: s.roles,
        permissions: s.permissions
      });
    }
    if (path === '/api/users' && method === 'POST') {
      requirePerm(s, user, 'users', 'create');
      const fullName = strVal(body.full_name).trim();
      const username = strVal(body.username).trim().toLowerCase();
      const roleId = intVal(body.role_id, 5);
      let password = strVal(body.password, '');
      if (!fullName || !username) throw new ApiError(400, 'F.I.Sh va login kiritilishi shart.');
      if (s.users.some(u => u.username.toLowerCase() === username)) throw new ApiError(400, 'Bu login allaqachon band.');
      if (!password.trim()) password = '123456';
      const target = {
        id: nextId(s.users), full_name: fullName, username, phone: strVal(body.phone, ''),
        role_id: roleId, password_hash: hashPassword(password), is_active: true,
        last_login_at: '', created_at: fmtDateTime(new Date())
      };
      s.users.push(target);
      logAudit(s, user, 'Yangi xodim yaratildi', 'Xavfsizlik', target.username);
      saveState(s);
      return { id: target.id, full_name: target.full_name, username: target.username, role_id: target.role_id, is_active: target.is_active };
    }
    if (path.startsWith('/api/users/') && method === 'PUT') {
      requirePerm(s, user, 'users', 'edit');
      const id = parseIdSegment(path, 3);
      const target = s.users.find(u => u.id === id);
      if (!target) throw new ApiError(404, 'Foydalanuvchi topilmadi.');
      const fullName = strVal(body.full_name).trim();
      const username = strVal(body.username).trim().toLowerCase();
      const roleId = intVal(body.role_id, 5);
      const password = strVal(body.password, '');
      if (!fullName || !username) throw new ApiError(400, 'F.I.Sh va login kiritilishi shart.');
      if (s.users.some(u => u.username.toLowerCase() === username && u.id !== id)) throw new ApiError(400, 'Bu login allaqachon band.');
      target.full_name = fullName;
      target.username = username;
      target.phone = strVal(body.phone, target.phone);
      target.role_id = roleId;
      if ('is_active' in body) target.is_active = boolVal(body.is_active, target.is_active);
      if (password.trim()) target.password_hash = hashPassword(password);
      logAudit(s, user, 'Foydalanuvchi tahrirlandi', 'Xavfsizlik', target.username);
      saveState(s);
      return { id: target.id, full_name: target.full_name, username: target.username, role_id: target.role_id, is_active: target.is_active };
    }
    if (path === '/api/roles/permissions' && method === 'PUT') {
      requirePerm(s, user, 'users', 'edit');
      const roleId = intVal(body.role_id);
      const list = Array.isArray(body.permissions) ? body.permissions : [];
      for (const item of list) {
        const mod = strVal(item.module_key);
        const perm = s.permissions.find(p => p.role_id === roleId && p.module_key === mod);
        if (perm) {
          perm.can_view = boolVal(item.can_view, perm.can_view);
          perm.can_create = boolVal(item.can_create, perm.can_create);
          perm.can_edit = boolVal(item.can_edit, perm.can_edit);
          perm.can_delete = boolVal(item.can_delete, perm.can_delete);
        }
      }
      logAudit(s, user, 'Rol ruxsatlari yangilandi', 'Xavfsizlik', 'Role ID: ' + roleId);
      saveState(s);
      return { ok: true };
    }
    if (path === '/api/audit-logs' && method === 'GET') {
      requirePerm(s, user, 'users', 'view');
      return clone(s.audit_logs.slice(0, 150));
    }

    // Backup & Restore
    if (path === '/api/backup/list' && method === 'GET') {
      requirePerm(s, user, 'backup', 'view');
      return loadBackups().map(b => ({ name: b.name, size_kb: b.size_kb, created_at: b.created_at }));
    }
    if (path === '/api/backup/create' && method === 'POST') {
      requirePerm(s, user, 'backup', 'create');
      const now = new Date();
      const fileName = 'manual_' + fmtStamp(now) + '.json';
      logAudit(s, user, 'Zaxira nusxa yaratildi', 'Zaxiralash', 'Fayl: ' + fileName);
      saveState(s);
      const jsonText = JSON.stringify(s);
      const backups = loadBackups();
      backups.unshift({
        name: fileName,
        size_kb: Math.round((jsonText.length / 1024) * 10) / 10,
        created_at: fmtDateTime(now),
        data: jsonText
      });
      if (backups.length > 10) backups.length = 10;
      saveBackups(backups);
      return { file: fileName };
    }
    if (path === '/api/backup/restore' && method === 'POST') {
      requirePerm(s, user, 'backup', 'create');
      const serverFile = strVal(body.file, '');
      const rawJson = strVal(body.json, '');
      let textToRestore = '';
      let sourceLabel = '';
      if (serverFile) {
        const found = loadBackups().find(b => b.name === serverFile);
        if (!found) throw new ApiError(404, 'Zaxira fayli topilmadi.');
        textToRestore = found.data;
        sourceLabel = serverFile;
      } else if (rawJson) {
        textToRestore = rawJson;
        sourceLabel = 'Yuklangan JSON fayl';
      } else {
        throw new ApiError(400, "Tiklash uchun zaxira fayli ko'rsatilmadi.");
      }

      let parsed;
      try { parsed = JSON.parse(textToRestore); } catch { parsed = null; }
      if (!parsed || !Array.isArray(parsed.roles) || !Array.isArray(parsed.users) || !Array.isArray(parsed.products)) {
        throw new ApiError(400, "Zaxira fayli formati noto'g'ri yoki buzilgan.");
      }

      const snap = JSON.stringify(s);
      const backups = loadBackups();
      backups.unshift({
        name: 'auto_before_restore_' + fmtStamp(new Date()) + '.json',
        size_kb: Math.round((snap.length / 1024) * 10) / 10,
        created_at: fmtDateTime(new Date()),
        data: snap
      });
      if (backups.length > 10) backups.length = 10;
      saveBackups(backups);

      logAudit(parsed, user, 'Zaxiradan tiklandi', 'Zaxiralash', 'Manba: ' + sourceLabel);
      saveState(parsed);
      return { ok: true };
    }

    throw new ApiError(404, 'API manzili topilmadi: ' + path);
  }

  function downloadBackup() {
    const s = loadState();
    const json = JSON.stringify(s, null, 2);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'agrobaza_backup_' + fmtDate(new Date()).replace(/-/g, '') + '.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  function resetDemoDb() {
    localStorage.removeItem(DB_KEY);
    localStorage.removeItem(SESS_KEY);
    loadState();
  }

  window.AgroLocalBackend = {
    handle,
    downloadBackup,
    resetDemoDb
  };
})();
