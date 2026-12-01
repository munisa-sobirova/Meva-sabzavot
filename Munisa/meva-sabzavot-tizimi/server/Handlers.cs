using System;
using System.Collections;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;

namespace AgroBaza
{
    public static class Dto
    {
        public static string Str(Dictionary<string, object> d, string key, string def = "")
        {
            if (d == null || !d.ContainsKey(key) || d[key] == null) return def;
            return Convert.ToString(d[key], CultureInfo.InvariantCulture) ?? def;
        }

        public static int Int(Dictionary<string, object> d, string key, int def = 0)
        {
            if (d == null || !d.ContainsKey(key) || d[key] == null) return def;
            int v;
            return int.TryParse(Convert.ToString(d[key], CultureInfo.InvariantCulture), out v) ? v : def;
        }

        public static int? NullableInt(Dictionary<string, object> d, string key)
        {
            if (d == null || !d.ContainsKey(key) || d[key] == null) return null;
            string s = Convert.ToString(d[key], CultureInfo.InvariantCulture);
            if (string.IsNullOrWhiteSpace(s)) return null;
            int v;
            return int.TryParse(s, out v) ? (int?)v : null;
        }

        public static decimal Dec(Dictionary<string, object> d, string key, decimal def = 0m)
        {
            if (d == null || !d.ContainsKey(key) || d[key] == null) return def;
            decimal v;
            string s = Convert.ToString(d[key], CultureInfo.InvariantCulture);
            return decimal.TryParse(s, NumberStyles.Any, CultureInfo.InvariantCulture, out v) ? v : def;
        }

        public static bool Bool(Dictionary<string, object> d, string key, bool def = false)
        {
            if (d == null || !d.ContainsKey(key) || d[key] == null) return def;
            if (d[key] is bool) return (bool)d[key];
            bool v;
            return bool.TryParse(Convert.ToString(d[key]), out v) ? v : def;
        }

        public static List<Dictionary<string, object>> List(Dictionary<string, object> d, string key)
        {
            var res = new List<Dictionary<string, object>>();
            if (d == null || !d.ContainsKey(key) || d[key] == null) return res;
            var enumerable = d[key] as IEnumerable;
            if (enumerable == null) return res;
            foreach (var item in enumerable)
            {
                var dict = item as Dictionary<string, object>;
                if (dict != null) res.Add(dict);
            }
            return res;
        }
    }

    public class ApiException : Exception
    {
        public int StatusCode { get; private set; }
        public ApiException(int status, string message) : base(message) { StatusCode = status; }
    }

    public class ApiHandlers
    {
        private readonly DatabaseEngine _db;

        public ApiHandlers(DatabaseEngine db)
        {
            _db = db;
        }

        public object GetBootstrap(User user)
        {
            lock (_db.SyncRoot)
            {
                var s = _db.State;
                var role = s.roles.FirstOrDefault(r => r.id == user.role_id);
                var perms = s.permissions.Where(p => p.role_id == user.role_id).ToList();
                return new
                {
                    user = new
                    {
                        id = user.id,
                        full_name = user.full_name,
                        username = user.username,
                        phone = user.phone,
                        role_id = user.role_id,
                        role_name = role != null ? role.name : "",
                        role_code = role != null ? role.code : ""
                    },
                    permissions = perms,
                    roles = s.roles,
                    categories = s.categories,
                    units = s.units,
                    warehouses = s.warehouses.Select(w => new
                    {
                        id = w.id,
                        name = w.name,
                        address = w.address,
                        responsible_user_id = w.responsible_user_id,
                        responsible_name = UserName(w.responsible_user_id),
                        is_active = w.is_active
                    }),
                    cashboxes = s.cashboxes
                };
            }
        }

        private string UserName(int uid)
        {
            var u = _db.State.users.FirstOrDefault(x => x.id == uid);
            return u != null ? u.full_name : "-";
        }

        private string ProdName(int id)
        {
            var x = _db.State.products.FirstOrDefault(p => p.id == id);
            return x != null ? x.name : "";
        }

        private string WhName(int id)
        {
            var x = _db.State.warehouses.FirstOrDefault(w => w.id == id);
            return x != null ? x.name : "";
        }

        private string CustName(int? id)
        {
            if (!id.HasValue) return "Naqd mijoz";
            var x = _db.State.customers.FirstOrDefault(c => c.id == id.Value);
            return x != null ? x.name : "-";
        }

        private string SupName(int id)
        {
            var x = _db.State.suppliers.FirstOrDefault(s => s.id == id);
            return x != null ? x.name : "";
        }

        private string CatName(int id)
        {
            var x = _db.State.categories.FirstOrDefault(c => c.id == id);
            return x != null ? x.name : "";
        }

        private string CashName(int? id)
        {
            if (!id.HasValue) return "";
            var x = _db.State.cashboxes.FirstOrDefault(c => c.id == id.Value);
            return x != null ? x.name : "";
        }

        private string RoleName(int id)
        {
            var x = _db.State.roles.FirstOrDefault(r => r.id == id);
            return x != null ? x.name : "";
        }

        public object GetDashboard()
        {
            lock (_db.SyncRoot)
            {
                var s = _db.State;
                string today = DateTime.Now.ToString("yyyy-MM-dd");

                var todaySales = s.sales.Where(x => x.sale_date.StartsWith(today)).ToList();
                var todayPurchases = s.purchases.Where(x => x.status == "TASDIQLANGAN" && x.purchase_date.StartsWith(today)).ToList();
                var todayExpenses = s.expenses.Where(x => x.expense_date.StartsWith(today)).ToList();
                var todayWriteOffs = s.write_offs.Where(x => x.created_at.StartsWith(today)).ToList();

                decimal todaySalesSum = todaySales.Sum(x => x.total_amount);
                decimal todayPurchasesSum = todayPurchases.Sum(x => x.total_amount);
                decimal todayGrossProfit = todaySales.Sum(x => x.gross_profit);
                decimal todayExpensesSum = todayExpenses.Sum(x => x.amount);
                decimal todayWriteOffsSum = todayWriteOffs.Sum(x => x.loss_value);
                decimal todayNetProfit = todayGrossProfit - todayExpensesSum;

                decimal totalStockQty = 0;
                decimal totalStockValue = 0;
                int activeProductInStockCount = 0;
                var lowStockProducts = new List<object>();

                foreach (var p in s.products.Where(x => x.is_active))
                {
                    decimal qty = _db.GetProductStock(p.id, null);
                    decimal val = _db.GetProductStockValue(p.id, null);
                    totalStockQty += qty;
                    totalStockValue += val;
                    if (qty > 0) activeProductInStockCount++;
                    if (qty <= p.min_stock)
                    {
                        lowStockProducts.Add(new
                        {
                            id = p.id,
                            name = p.name,
                            image_url = p.image_url,
                            qty = qty,
                            min_stock = p.min_stock
                        });
                    }
                }

                decimal customerDebtTotal = s.customers.Sum(c => c.debt_amount);
                decimal supplierDebtTotal = s.suppliers.Sum(sup => sup.debt_amount);
                decimal allWriteOffsValue = s.write_offs.Sum(w => w.loss_value);

                // Daily sales chart (last 7 days)
                var dailySalesChart = new List<object>();
                for (int i = 6; i >= 0; i--)
                {
                    string d = DateTime.Now.AddDays(-i).ToString("yyyy-MM-dd");
                    string label = DateTime.Now.AddDays(-i).ToString("dd.MM");
                    decimal sal = s.sales.Where(x => x.sale_date.StartsWith(d)).Sum(x => x.total_amount);
                    decimal pur = s.purchases.Where(x => x.status == "TASDIQLANGAN" && x.purchase_date.StartsWith(d)).Sum(x => x.total_amount);
                    decimal prof = s.sales.Where(x => x.sale_date.StartsWith(d)).Sum(x => x.gross_profit);
                    dailySalesChart.Add(new { date = d, label = label, sales = sal, purchases = pur, profit = prof });
                }

                // Monthly sales chart (last 6 months)
                var monthlyChart = new List<object>();
                for (int m = 5; m >= 0; m--)
                {
                    var dt = new DateTime(DateTime.Now.Year, DateTime.Now.Month, 1).AddMonths(-m);
                    string ym = dt.ToString("yyyy-MM");
                    string label = dt.ToString("MMM yyyy", CultureInfo.InvariantCulture);
                    decimal sal = s.sales.Where(x => x.sale_date.StartsWith(ym)).Sum(x => x.total_amount);
                    decimal pur = s.purchases.Where(x => x.status == "TASDIQLANGAN" && x.purchase_date.StartsWith(ym)).Sum(x => x.total_amount);
                    monthlyChart.Add(new { month = ym, label = label, sales = sal, purchases = pur });
                }

                // Top sold products & profit by product
                var productStats = s.sale_items
                    .GroupBy(si => si.product_id)
                    .Select(g =>
                    {
                        var prod = s.products.FirstOrDefault(p => p.id == g.Key);
                        decimal rev = g.Sum(x => x.line_total);
                        decimal cogs = g.Sum(x => x.cogs_total);
                        return new
                        {
                            product_id = g.Key,
                            name = prod != null ? prod.name : "#" + g.Key,
                            image_url = prod != null ? prod.image_url : "📦",
                            qty = g.Sum(x => x.quantity),
                            revenue = rev,
                            profit = rev - cogs
                        };
                    })
                    .OrderByDescending(x => x.revenue)
                    .ToList();

                // Warehouse stock breakdown
                var warehouseStocks = s.warehouses.Select(w =>
                {
                    decimal wQty = s.stock_batches.Where(b => b.warehouse_id == w.id && b.remaining_qty > 0).Sum(b => b.remaining_qty);
                    decimal wVal = s.stock_batches.Where(b => b.warehouse_id == w.id && b.remaining_qty > 0).Sum(b => b.remaining_qty * b.cost_price);
                    return new { id = w.id, name = w.name, qty = wQty, value = wVal };
                }).ToList();

                return new
                {
                    kpis = new
                    {
                        today_sales = todaySalesSum,
                        today_purchases = todayPurchasesSum,
                        today_gross_profit = todayGrossProfit,
                        today_net_profit = todayNetProfit,
                        stock_product_count = activeProductInStockCount,
                        total_stock_qty = totalStockQty,
                        total_stock_value = totalStockValue,
                        customer_debt = customerDebtTotal,
                        supplier_debt = supplierDebtTotal,
                        today_expenses = todayExpensesSum,
                        low_stock_count = lowStockProducts.Count,
                        today_write_offs = todayWriteOffsSum,
                        total_write_offs = allWriteOffsValue
                    },
                    low_stock_products = lowStockProducts,
                    charts = new
                    {
                        daily_sales = dailySalesChart,
                        monthly_sales = monthlyChart,
                        top_products = productStats.Take(6),
                        product_profits = productStats.OrderByDescending(x => x.profit).Take(6),
                        warehouse_stocks = warehouseStocks
                    },
                    recent_sales = s.sales.OrderByDescending(x => x.id).Take(5).Select(x => new
                    {
                        id = x.id,
                        doc_number = x.doc_number,
                        sale_date = x.sale_date,
                        customer_name = CustName(x.customer_id),
                        total_amount = x.total_amount,
                        gross_profit = x.gross_profit,
                        payment_type = x.payment_type
                    })
                };
            }
        }

        // ==================== PRODUCTS ====================
        public object GetProducts()
        {
            lock (_db.SyncRoot)
            {
                var s = _db.State;
                return s.products.Select(p =>
                {
                    var cat = s.categories.FirstOrDefault(c => c.id == p.category_id);
                    var unit = s.units.FirstOrDefault(u => u.id == p.unit_id);
                    decimal stock = _db.GetProductStock(p.id, null);
                    decimal stockVal = _db.GetProductStockValue(p.id, null);
                    return new
                    {
                        id = p.id,
                        name = p.name,
                        category_id = p.category_id,
                        category_name = cat != null ? cat.name : "",
                        grade = p.grade,
                        unit_id = p.unit_id,
                        unit_code = unit != null ? unit.code : "kg",
                        barcode = p.barcode,
                        purchase_price = p.purchase_price,
                        sale_price = p.sale_price,
                        min_stock = p.min_stock,
                        image_url = p.image_url,
                        note = p.note,
                        is_active = p.is_active,
                        current_stock = stock,
                        stock_value = stockVal,
                        created_at = p.created_at
                    };
                }).OrderBy(x => x.id).ToList();
            }
        }

        public object SaveProduct(Dictionary<string, object> body, int? editId, User actor)
        {
            lock (_db.SyncRoot)
            {
                string name = Dto.Str(body, "name").Trim();
                if (string.IsNullOrEmpty(name)) throw new ApiException(400, "Mahsulot nomi kiritilishi shart.");

                int catId = Dto.Int(body, "category_id", 1);
                int unitId = Dto.Int(body, "unit_id", 1);
                string barcode = Dto.Str(body, "barcode").Trim();
                if (string.IsNullOrEmpty(barcode))
                    barcode = "4780001" + (_db.State.products.Count + 100).ToString("D5");

                if (_db.State.products.Any(p => p.barcode == barcode && (!editId.HasValue || p.id != editId.Value)))
                    throw new ApiException(400, "Bu shtrix-kod boshqa mahsulotda band.");

                Product prod;
                if (editId.HasValue)
                {
                    prod = _db.State.products.FirstOrDefault(p => p.id == editId.Value);
                    if (prod == null) throw new ApiException(404, "Mahsulot topilmadi.");
                    prod.name = name;
                    prod.category_id = catId;
                    prod.grade = Dto.Str(body, "grade", prod.grade);
                    prod.unit_id = unitId;
                    prod.barcode = barcode;
                    prod.purchase_price = Dto.Dec(body, "purchase_price", prod.purchase_price);
                    prod.sale_price = Dto.Dec(body, "sale_price", prod.sale_price);
                    prod.min_stock = Dto.Dec(body, "min_stock", prod.min_stock);
                    prod.image_url = Dto.Str(body, "image_url", prod.image_url);
                    prod.note = Dto.Str(body, "note", prod.note);
                    if (body.ContainsKey("is_active")) prod.is_active = Dto.Bool(body, "is_active", prod.is_active);
                    _db.LogAuditUnsafe(actor, "Mahsulot tahrirlandi", "Mahsulotlar", prod.name);
                }
                else
                {
                    int nextId = _db.State.products.Count == 0 ? 1 : _db.State.products.Max(p => p.id) + 1;
                    prod = new Product
                    {
                        id = nextId,
                        name = name,
                        category_id = catId,
                        grade = Dto.Str(body, "grade", "Oliy nav"),
                        unit_id = unitId,
                        barcode = barcode,
                        purchase_price = Dto.Dec(body, "purchase_price"),
                        sale_price = Dto.Dec(body, "sale_price"),
                        min_stock = Dto.Dec(body, "min_stock", 50),
                        image_url = Dto.Str(body, "image_url", "🥬"),
                        note = Dto.Str(body, "note"),
                        is_active = true,
                        created_at = DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss")
                    };
                    _db.State.products.Add(prod);
                    _db.LogAuditUnsafe(actor, "Yangi mahsulot qo'shildi", "Mahsulotlar", prod.name);
                }
                _db.SaveUnsafe();
                return prod;
            }
        }

        public object ToggleProductActive(int id, User actor)
        {
            lock (_db.SyncRoot)
            {
                var prod = _db.State.products.FirstOrDefault(p => p.id == id);
                if (prod == null) throw new ApiException(404, "Mahsulot topilmadi.");
                prod.is_active = !prod.is_active;
                _db.LogAuditUnsafe(actor, prod.is_active ? "Mahsulot faollashtirildi" : "Mahsulot faolsizlantirildi", "Mahsulotlar", prod.name);
                _db.SaveUnsafe();
                return prod;
            }
        }

        public object GetProductHistory(int id)
        {
            lock (_db.SyncRoot)
            {
                var s = _db.State;
                var prod = s.products.FirstOrDefault(p => p.id == id);
                if (prod == null) throw new ApiException(404, "Mahsulot topilmadi.");
                var batches = s.stock_batches.Where(b => b.product_id == id).OrderBy(b => b.received_at).Select(b => new
                {
                    id = b.id,
                    batch_code = b.batch_code,
                    warehouse_name = WhName(b.warehouse_id),
                    initial_qty = b.initial_qty,
                    remaining_qty = b.remaining_qty,
                    cost_price = b.cost_price,
                    received_at = b.received_at
                }).ToList();

                var movements = s.stock_movements.Where(m => m.product_id == id).OrderByDescending(m => m.id).Take(60).Select(m => new
                {
                    id = m.id,
                    movement_type = m.movement_type,
                    doc_number = m.doc_number,
                    warehouse_name = WhName(m.warehouse_id),
                    quantity_delta = m.quantity_delta,
                    unit_cost = m.unit_cost,
                    reason = m.reason,
                    user_name = UserName(m.user_id),
                    created_at = m.created_at
                }).ToList();

                return new { product = prod, batches = batches, movements = movements };
            }
        }

        // ==================== WAREHOUSES, BATCHES, MOVEMENTS, INVENTORY ====================
        public object GetWarehousesOverview()
        {
            lock (_db.SyncRoot)
            {
                var s = _db.State;
                var warehouses = s.warehouses.Select(w =>
                {
                    var batches = s.stock_batches.Where(b => b.warehouse_id == w.id && b.remaining_qty > 0).ToList();
                    var items = batches.GroupBy(b => b.product_id).Select(g =>
                    {
                        var p = s.products.FirstOrDefault(x => x.id == g.Key);
                        decimal q = g.Sum(x => x.remaining_qty);
                        decimal val = g.Sum(x => x.remaining_qty * x.cost_price);
                        return new
                        {
                            product_id = g.Key,
                            product_name = p != null ? p.name : "#" + g.Key,
                            image_url = p != null ? p.image_url : "📦",
                            qty = q,
                            value = val
                        };
                    }).ToList();

                    return new
                    {
                        id = w.id,
                        name = w.name,
                        address = w.address,
                        responsible_user_id = w.responsible_user_id,
                        responsible_name = UserName(w.responsible_user_id),
                        total_qty = batches.Sum(b => b.remaining_qty),
                        total_value = batches.Sum(b => b.remaining_qty * b.cost_price),
                        product_count = items.Count,
                        items = items
                    };
                }).ToList();

                var allBatches = s.stock_batches.OrderByDescending(b => b.id).Select(b => new
                {
                    id = b.id,
                    batch_code = b.batch_code,
                    product_id = b.product_id,
                    product_name = ProdName(b.product_id),
                    warehouse_id = b.warehouse_id,
                    warehouse_name = WhName(b.warehouse_id),
                    initial_qty = b.initial_qty,
                    remaining_qty = b.remaining_qty,
                    cost_price = b.cost_price,
                    stock_value = b.remaining_qty * b.cost_price,
                    received_at = b.received_at
                }).ToList();

                var movements = s.stock_movements.OrderByDescending(m => m.id).Take(120).Select(m => new
                {
                    id = m.id,
                    movement_type = m.movement_type,
                    doc_number = m.doc_number,
                    product_name = ProdName(m.product_id),
                    warehouse_name = WhName(m.warehouse_id),
                    quantity_delta = m.quantity_delta,
                    unit_cost = m.unit_cost,
                    reason = m.reason,
                    user_name = UserName(m.user_id),
                    created_at = m.created_at
                }).ToList();

                var inventory = s.inventory_checks.OrderByDescending(i => i.id).Select(i => new
                {
                    id = i.id,
                    doc_number = i.doc_number,
                    warehouse_name = WhName(i.warehouse_id),
                    product_name = ProdName(i.product_id),
                    system_qty = i.system_qty,
                    actual_qty = i.actual_qty,
                    diff_qty = i.diff_qty,
                    note = i.note,
                    user_name = UserName(i.user_id),
                    checked_at = i.checked_at
                }).ToList();

                return new { warehouses = warehouses, batches = allBatches, movements = movements, inventory_checks = inventory };
            }
        }

        public object CreateWarehouse(Dictionary<string, object> body, User actor)
        {
            lock (_db.SyncRoot)
            {
                string name = Dto.Str(body, "name").Trim();
                if (string.IsNullOrEmpty(name)) throw new ApiException(400, "Ombor nomi kiritilishi shart.");
                int nextId = _db.State.warehouses.Count == 0 ? 1 : _db.State.warehouses.Max(wh => wh.id) + 1;
                var w = new Warehouse
                {
                    id = nextId,
                    name = name,
                    address = Dto.Str(body, "address"),
                    responsible_user_id = Dto.Int(body, "responsible_user_id", actor.id),
                    is_active = true,
                    created_at = DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss")
                };
                _db.State.warehouses.Add(w);
                _db.LogAuditUnsafe(actor, "Yangi ombor yaratildi", "Ombor", w.name);
                _db.SaveUnsafe();
                return w;
            }
        }

        public object TransferStock(Dictionary<string, object> body, User actor)
        {
            lock (_db.SyncRoot)
            {
                int fromW = Dto.Int(body, "from_warehouse_id");
                int toW = Dto.Int(body, "to_warehouse_id");
                int prodId = Dto.Int(body, "product_id");
                decimal qty = Dto.Dec(body, "quantity");
                string note = Dto.Str(body, "note", "Omborlararo ko'chirish");

                if (fromW == toW) throw new ApiException(400, "Manba va qabul qiluvchi ombor bir xil bo'lishi mumkin emas.");
                if (qty <= 0) throw new ApiException(400, "Miqdor 0 dan katta bo'lishi kerak.");

                string docNum = "KCH-" + DateTime.Now.ToString("yyyyMMdd-HHmmss");
                decimal cogs = _db.ConsumeFifoUnsafe(prodId, fromW, qty, "KOCHIRISH", docNum, note, actor.id);
                decimal avgCost = Math.Round(cogs / qty, 2);
                _db.AddBatchUnsafe(prodId, toW, null, qty, avgCost, docNum, "KOCHIRISH", note, actor.id);

                _db.LogAuditUnsafe(actor, "Omborlararo ko'chirish", "Ombor", string.Format("{0}: {1} kg ko'chirildi", docNum, qty));
                _db.SaveUnsafe();
                return new { ok = true, doc_number = docNum, cogs = cogs };
            }
        }

        public object CreateInventoryCheck(Dictionary<string, object> body, User actor)
        {
            lock (_db.SyncRoot)
            {
                int wId = Dto.Int(body, "warehouse_id");
                int prodId = Dto.Int(body, "product_id");
                decimal actualQty = Dto.Dec(body, "actual_qty");
                string note = Dto.Str(body, "note", "Inventarizatsiya tekshiruvi");
                if (actualQty < 0) throw new ApiException(400, "Haqiqiy miqdor manfiy bo'lishi mumkin emas.");

                decimal sysQty = _db.GetProductStock(prodId, wId);
                decimal diff = actualQty - sysQty;
                string docNum = "INV-" + DateTime.Now.ToString("yyyyMMdd-HHmmss");

                if (diff > 0)
                {
                    var prod = _db.State.products.FirstOrDefault(p => p.id == prodId);
                    decimal cost = prod != null ? prod.purchase_price : 0;
                    _db.AddBatchUnsafe(prodId, wId, null, diff, cost, docNum, "INVENTARIZATSIYA", "Inventarizatsiya ortiqchasi: " + note, actor.id);
                }
                else if (diff < 0)
                {
                    _db.ConsumeFifoUnsafe(prodId, wId, Math.Abs(diff), "INVENTARIZATSIYA", docNum, "Inventarizatsiya kamomadi: " + note, actor.id);
                }

                int nextId = _db.State.inventory_checks.Count == 0 ? 1 : _db.State.inventory_checks.Max(i => i.id) + 1;
                var rec = new InventoryCheck
                {
                    id = nextId,
                    doc_number = docNum,
                    warehouse_id = wId,
                    product_id = prodId,
                    system_qty = sysQty,
                    actual_qty = actualQty,
                    diff_qty = diff,
                    note = note,
                    user_id = actor.id,
                    checked_at = DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss")
                };
                _db.State.inventory_checks.Insert(0, rec);
                _db.LogAuditUnsafe(actor, "Inventarizatsiya o'tkazildi", "Ombor", string.Format("{0}: Farq {1:0.##} kg", docNum, diff));
                _db.SaveUnsafe();
                return rec;
            }
        }

        // ==================== PURCHASES ====================
        public object GetPurchases()
        {
            lock (_db.SyncRoot)
            {
                var s = _db.State;
                return s.purchases.OrderByDescending(p => p.id).Select(p =>
                {
                    var sup = s.suppliers.FirstOrDefault(x => x.id == p.supplier_id);
                    var wh = s.warehouses.FirstOrDefault(x => x.id == p.warehouse_id);
                    var items = s.purchase_items.Where(i => i.purchase_id == p.id).Select(i => new
                    {
                        id = i.id,
                        product_id = i.product_id,
                        product_name = ProdName(i.product_id),
                        quantity = i.quantity,
                        unit_price = i.unit_price,
                        line_total = i.line_total
                    }).ToList();

                    return new
                    {
                        id = p.id,
                        doc_number = p.doc_number,
                        purchase_date = p.purchase_date,
                        supplier_id = p.supplier_id,
                        supplier_name = sup != null ? sup.name : "",
                        warehouse_id = p.warehouse_id,
                        warehouse_name = wh != null ? wh.name : "",
                        user_name = UserName(p.user_id),
                        subtotal = p.subtotal,
                        discount = p.discount,
                        transport_cost = p.transport_cost,
                        extra_cost = p.extra_cost,
                        total_amount = p.total_amount,
                        paid_amount = p.paid_amount,
                        debt_amount = p.debt_amount,
                        status = p.status,
                        note = p.note,
                        items = items
                    };
                }).ToList();
            }
        }

        public object CreatePurchase(Dictionary<string, object> body, User actor)
        {
            lock (_db.SyncRoot)
            {
                int supId = Dto.Int(body, "supplier_id");
                int whId = Dto.Int(body, "warehouse_id");
                string date = Dto.Str(body, "purchase_date", DateTime.Now.ToString("yyyy-MM-dd"));
                decimal discount = Dto.Dec(body, "discount");
                decimal transport = Dto.Dec(body, "transport_cost");
                decimal extra = Dto.Dec(body, "extra_cost");
                decimal paid = Dto.Dec(body, "paid_amount");
                int cashboxId = Dto.Int(body, "cashbox_id", 1);
                string note = Dto.Str(body, "note");
                var itemsList = Dto.List(body, "items");

                var sup = _db.State.suppliers.FirstOrDefault(x => x.id == supId);
                if (sup == null) throw new ApiException(400, "Yetkazib beruvchi tanlanmagan.");
                if (itemsList.Count == 0) throw new ApiException(400, "Kamida 1 ta mahsulot qo'shing.");

                int nextId = _db.State.purchases.Count == 0 ? 1 : _db.State.purchases.Max(p => p.id) + 1;
                string docNum = string.Format("XRD-{0}-{1:D3}", DateTime.Now.ToString("yyyy"), nextId);

                decimal sub = 0;
                var createdItems = new List<PurchaseItem>();
                int nextItemId = _db.State.purchase_items.Count == 0 ? 1 : _db.State.purchase_items.Max(i => i.id) + 1;

                foreach (var it in itemsList)
                {
                    int prodId = Dto.Int(it, "product_id");
                    decimal qty = Dto.Dec(it, "quantity");
                    decimal price = Dto.Dec(it, "unit_price");
                    if (qty <= 0 || price < 0) throw new ApiException(400, "Miqdor va narx to'g'ri kiritilishi shart.");
                    decimal lt = Math.Round(qty * price, 2);
                    sub += lt;
                    createdItems.Add(new PurchaseItem { id = nextItemId++, purchase_id = nextId, product_id = prodId, quantity = qty, unit_price = price, line_total = lt });
                }

                decimal total = Math.Max(0, sub - discount + transport + extra);
                if (paid > total) paid = total;
                decimal debt = total - paid;

                var cb = _db.State.cashboxes.FirstOrDefault(c => c.id == cashboxId);
                if (paid > 0 && cb != null)
                {
                    if (cb.balance < paid) throw new ApiException(400, string.Format("'{0}' kassasida mablag' yetarli emas! Mavjud: {1:N0} so'm.", cb.name, cb.balance));
                    cb.balance -= paid;
                }

                var pur = new Purchase
                {
                    id = nextId,
                    doc_number = docNum,
                    purchase_date = date,
                    supplier_id = supId,
                    warehouse_id = whId,
                    user_id = actor.id,
                    subtotal = sub,
                    discount = discount,
                    transport_cost = transport,
                    extra_cost = extra,
                    total_amount = total,
                    paid_amount = paid,
                    debt_amount = debt,
                    status = "TASDIQLANGAN",
                    note = note,
                    created_at = DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss")
                };

                _db.State.purchases.Add(pur);
                _db.State.purchase_items.AddRange(createdItems);

                foreach (var ci in createdItems)
                {
                    _db.AddBatchUnsafe(ci.product_id, whId, pur.id, ci.quantity, ci.unit_price, docNum, "KIRIM", "Xarid hujjati: " + docNum, actor.id);
                    var prod = _db.State.products.FirstOrDefault(p => p.id == ci.product_id);
                    if (prod != null) prod.purchase_price = ci.unit_price;
                }

                sup.total_purchased += total;
                sup.total_paid += paid;
                sup.debt_amount += debt;

                if (paid > 0 && cb != null)
                {
                    int payId = _db.State.payments.Count == 0 ? 1 : _db.State.payments.Max(x => x.id) + 1;
                    _db.State.payments.Insert(0, new Payment
                    {
                        id = payId,
                        direction = "CHIQIM",
                        entity_type = "YETKAZIB_BERUVCHI",
                        entity_id = supId,
                        cashbox_id = cb.id,
                        amount = paid,
                        payment_method = cb.type,
                        doc_ref = docNum,
                        note = "Xarid uchun to'lov: " + docNum,
                        user_id = actor.id,
                        paid_at = DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss")
                    });
                }

                _db.LogAuditUnsafe(actor, "Xarid tasdiqlandi", "Xarid", string.Format("{0} | Jami: {1:N0} so'm", docNum, total));
                _db.SaveUnsafe();
                return pur;
            }
        }

        public object CancelPurchase(int id, User actor)
        {
            lock (_db.SyncRoot)
            {
                var pur = _db.State.purchases.FirstOrDefault(p => p.id == id);
                if (pur == null) throw new ApiException(404, "Xarid topilmadi.");
                if (pur.status == "BEKOR_QILINGAN") throw new ApiException(400, "Bu xarid allaqachon bekor qilingan.");

                var batches = _db.State.stock_batches.Where(b => b.purchase_id == pur.id).ToList();
                if (batches.Any(b => b.remaining_qty < b.initial_qty))
                    throw new ApiException(400, "Ushbu xarid partiyasidan mahsulot allaqachon sotilgan yoki chiqarilgan, bekor qilib bo'lmaydi.");

                foreach (var b in batches)
                {
                    decimal rem = b.remaining_qty;
                    b.remaining_qty = 0;
                    int nextMoveId = _db.State.stock_movements.Count == 0 ? 1 : _db.State.stock_movements.Max(m => m.id) + 1;
                    _db.State.stock_movements.Insert(0, new StockMovement
                    {
                        id = nextMoveId,
                        movement_type = "KIRIM",
                        doc_number = pur.doc_number + "-BEKOR",
                        product_id = b.product_id,
                        warehouse_id = b.warehouse_id,
                        batch_id = b.id,
                        quantity_delta = -rem,
                        unit_cost = b.cost_price,
                        reason = "Xarid bekor qilindi: " + pur.doc_number,
                        user_id = actor.id,
                        created_at = DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss")
                    });
                }

                var sup = _db.State.suppliers.FirstOrDefault(s => s.id == pur.supplier_id);
                if (sup != null)
                {
                    sup.total_purchased = Math.Max(0, sup.total_purchased - pur.total_amount);
                    sup.total_paid = Math.Max(0, sup.total_paid - pur.paid_amount);
                    sup.debt_amount = Math.Max(0, sup.debt_amount - pur.debt_amount);
                }

                if (pur.paid_amount > 0)
                {
                    var cb = _db.State.cashboxes.FirstOrDefault(c => c.id == 3) ?? _db.State.cashboxes.First();
                    cb.balance += pur.paid_amount;
                    int payId = _db.State.payments.Count == 0 ? 1 : _db.State.payments.Max(x => x.id) + 1;
                    _db.State.payments.Insert(0, new Payment
                    {
                        id = payId,
                        direction = "KIRIM",
                        entity_type = "YETKAZIB_BERUVCHI",
                        entity_id = pur.supplier_id,
                        cashbox_id = cb.id,
                        amount = pur.paid_amount,
                        payment_method = cb.type,
                        doc_ref = pur.doc_number + "-BEKOR",
                        note = "Bekor qilingan xarid mablag'i qaytarildi",
                        user_id = actor.id,
                        paid_at = DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss")
                    });
                }

                pur.status = "BEKOR_QILINGAN";
                _db.LogAuditUnsafe(actor, "Xarid bekor qilindi", "Xarid", pur.doc_number);
                _db.SaveUnsafe();
                return pur;
            }
        }

        // ==================== SALES & RETURNS ====================
        public object GetSalesAndReturns()
        {
            lock (_db.SyncRoot)
            {
                var s = _db.State;
                var sales = s.sales.OrderByDescending(x => x.id).Select(x =>
                {
                    var cust = x.customer_id.HasValue ? s.customers.FirstOrDefault(c => c.id == x.customer_id.Value) : null;
                    var wh = s.warehouses.FirstOrDefault(w => w.id == x.warehouse_id);
                    var items = s.sale_items.Where(si => si.sale_id == x.id).Select(si => new
                    {
                        id = si.id,
                        product_id = si.product_id,
                        product_name = ProdName(si.product_id),
                        quantity = si.quantity,
                        sale_price = si.sale_price,
                        cogs_total = si.cogs_total,
                        line_total = si.line_total
                    }).ToList();

                    return new
                    {
                        id = x.id,
                        doc_number = x.doc_number,
                        sale_date = x.sale_date,
                        customer_id = x.customer_id,
                        customer_name = cust != null ? cust.name : "Naqd Mijoz",
                        warehouse_id = x.warehouse_id,
                        warehouse_name = wh != null ? wh.name : "",
                        user_name = UserName(x.user_id),
                        subtotal = x.subtotal,
                        discount = x.discount,
                        total_amount = x.total_amount,
                        paid_amount = x.paid_amount,
                        debt_amount = x.debt_amount,
                        cogs_amount = x.cogs_amount,
                        gross_profit = x.gross_profit,
                        payment_type = x.payment_type,
                        status = x.status,
                        items = items
                    };
                }).ToList();

                var returns = s.returns.OrderByDescending(r => r.id).Select(r => new
                {
                    id = r.id,
                    doc_number = r.doc_number,
                    return_type = r.return_type,
                    product_id = r.product_id,
                    product_name = ProdName(r.product_id),
                    warehouse_name = WhName(r.warehouse_id),
                    quantity = r.quantity,
                    unit_price = r.unit_price,
                    total_amount = r.total_amount,
                    reason = r.reason,
                    user_name = UserName(r.user_id),
                    created_at = r.created_at
                }).ToList();

                return new { sales = sales, returns = returns };
            }
        }

        public object CreateSale(Dictionary<string, object> body, User actor)
        {
            lock (_db.SyncRoot)
            {
                int? custId = Dto.NullableInt(body, "customer_id");
                int whId = Dto.Int(body, "warehouse_id", 1);
                decimal discount = Dto.Dec(body, "discount");
                string payType = Dto.Str(body, "payment_type", "NAQD");
                decimal cashPart = Dto.Dec(body, "cash_amount");
                decimal cardPart = Dto.Dec(body, "card_amount");
                decimal bankPart = Dto.Dec(body, "bank_amount");
                var itemsList = Dto.List(body, "items");

                if (itemsList.Count == 0) throw new ApiException(400, "Savat bo'sh! Mahsulot qo'shing.");

                int nextId = _db.State.sales.Count == 0 ? 1 : _db.State.sales.Max(x => x.id) + 1;
                string docNum = string.Format("STV-{0}-{1:D3}", DateTime.Now.ToString("yyyy"), nextId);

                decimal sub = 0;
                decimal cogs = 0;
                var saleItems = new List<SaleItem>();
                int nextItemId = _db.State.sale_items.Count == 0 ? 1 : _db.State.sale_items.Max(i => i.id) + 1;

                foreach (var it in itemsList)
                {
                    int prodId = Dto.Int(it, "product_id");
                    decimal qty = Dto.Dec(it, "quantity");
                    decimal price = Dto.Dec(it, "sale_price");
                    if (qty <= 0 || price < 0) throw new ApiException(400, "Sotuv miqdori va narxi to'g'ri kiritilishi kerak.");

                    decimal itemCogs = _db.ConsumeFifoUnsafe(prodId, whId, qty, "SOTUV", docNum, "Sotuv cheki: " + docNum, actor.id);
                    decimal lt = Math.Round(qty * price, 2);
                    sub += lt;
                    cogs += itemCogs;
                    saleItems.Add(new SaleItem { id = nextItemId++, sale_id = nextId, product_id = prodId, quantity = qty, sale_price = price, cogs_total = itemCogs, line_total = lt });
                }

                decimal total = Math.Max(0, sub - discount);
                decimal paid = 0;
                if (payType == "NAQD") { paid = total; cashPart = total; cardPart = 0; bankPart = 0; }
                else if (payType == "KARTA") { paid = total; cardPart = total; cashPart = 0; bankPart = 0; }
                else if (payType == "BANK") { paid = total; bankPart = total; cashPart = 0; cardPart = 0; }
                else if (payType == "NASIYA") { paid = 0; cashPart = 0; cardPart = 0; bankPart = 0; }
                else if (payType == "ARALASH") { paid = Math.Min(total, cashPart + cardPart + bankPart); }

                decimal debt = Math.Max(0, total - paid);
                if (debt > 0 && (!custId.HasValue || custId.Value == 1))
                    throw new ApiException(400, "Nasiya savdo uchun aniq mijozni tanlang!");

                string nowStr = DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss");
                var sale = new Sale
                {
                    id = nextId,
                    doc_number = docNum,
                    sale_date = nowStr,
                    customer_id = custId ?? 1,
                    warehouse_id = whId,
                    user_id = actor.id,
                    subtotal = sub,
                    discount = discount,
                    total_amount = total,
                    paid_amount = paid,
                    debt_amount = debt,
                    cogs_amount = cogs,
                    gross_profit = total - cogs,
                    payment_type = payType,
                    status = "YAKUNLANGAN",
                    created_at = nowStr
                };

                _db.State.sales.Add(sale);
                _db.State.sale_items.AddRange(saleItems);

                var cust = _db.State.customers.FirstOrDefault(c => c.id == sale.customer_id);
                if (cust != null)
                {
                    cust.total_bought += total;
                    cust.total_paid += paid;
                    cust.debt_amount += debt;
                }

                AddSalePayment(cashPart, 1, "NAQD", sale, actor.id, nowStr);
                AddSalePayment(cardPart, 2, "KARTA", sale, actor.id, nowStr);
                AddSalePayment(bankPart, 3, "BANK", sale, actor.id, nowStr);

                _db.LogAuditUnsafe(actor, "Sotuv amalga oshirildi", "Savdo", string.Format("{0} | Summa: {1:N0} so'm | Foyda: {2:N0} so'm", docNum, total, sale.gross_profit));
                _db.SaveUnsafe();

                return new
                {
                    sale = sale,
                    customer_name = cust != null ? cust.name : "Naqd Mijoz",
                    warehouse_name = WhName(whId),
                    items = saleItems.Select(si => new
                    {
                        product_name = ProdName(si.product_id),
                        quantity = si.quantity,
                        sale_price = si.sale_price,
                        line_total = si.line_total
                    })
                };
            }
        }

        private void AddSalePayment(decimal amount, int cashboxId, string method, Sale sale, int userId, string ts)
        {
            if (amount <= 0) return;
            var cb = _db.State.cashboxes.FirstOrDefault(c => c.id == cashboxId);
            if (cb == null) return;
            cb.balance += amount;
            int payId = _db.State.payments.Count == 0 ? 1 : _db.State.payments.Max(x => x.id) + 1;
            _db.State.payments.Insert(0, new Payment
            {
                id = payId,
                direction = "KIRIM",
                entity_type = "MIJOZ",
                entity_id = sale.customer_id,
                cashbox_id = cb.id,
                amount = amount,
                payment_method = method,
                doc_ref = sale.doc_number,
                note = "Sotuv tushumi: " + sale.doc_number,
                user_id = userId,
                paid_at = ts
            });
        }

        public object CreateReturn(Dictionary<string, object> body, User actor)
        {
            lock (_db.SyncRoot)
            {
                string rType = Dto.Str(body, "return_type", "MIJOZDAN");
                int prodId = Dto.Int(body, "product_id");
                int whId = Dto.Int(body, "warehouse_id", 1);
                decimal qty = Dto.Dec(body, "quantity");
                decimal price = Dto.Dec(body, "unit_price");
                string reason = Dto.Str(body, "reason", "Qaytarish");
                if (qty <= 0) throw new ApiException(400, "Miqdor 0 dan katta bo'lishi kerak.");

                int nextId = _db.State.returns.Count == 0 ? 1 : _db.State.returns.Max(r => r.id) + 1;
                string docNum = string.Format("QYT-{0}-{1:D3}", DateTime.Now.ToString("yyyy"), nextId);
                decimal total = Math.Round(qty * price, 2);

                if (rType == "MIJOZDAN")
                {
                    var prod = _db.State.products.FirstOrDefault(p => p.id == prodId);
                    decimal cost = prod != null ? prod.purchase_price : price;
                    _db.AddBatchUnsafe(prodId, whId, null, qty, cost, docNum, "QAYTARISH", "Mijozdan qaytarildi: " + reason, actor.id);
                }
                else
                {
                    _db.ConsumeFifoUnsafe(prodId, whId, qty, "QAYTARISH", docNum, "Yetkazib beruvchiga qaytarildi: " + reason, actor.id);
                }

                var rec = new ReturnRecord
                {
                    id = nextId,
                    doc_number = docNum,
                    return_type = rType,
                    ref_doc_id = Dto.NullableInt(body, "ref_doc_id"),
                    product_id = prodId,
                    warehouse_id = whId,
                    quantity = qty,
                    unit_price = price,
                    total_amount = total,
                    reason = reason,
                    user_id = actor.id,
                    created_at = DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss")
                };
                _db.State.returns.Insert(0, rec);
                _db.LogAuditUnsafe(actor, "Mahsulot qaytarildi", "Savdo", string.Format("{0} ({1}): {2} kg", docNum, rType, qty));
                _db.SaveUnsafe();
                return rec;
            }
        }

        // ==================== CUSTOMERS & SUPPLIERS ====================
        public object GetCustomers()
        {
            lock (_db.SyncRoot) { return _db.State.customers.OrderBy(c => c.id).ToList(); }
        }

        public object SaveCustomer(Dictionary<string, object> body, int? editId, User actor)
        {
            lock (_db.SyncRoot)
            {
                string name = Dto.Str(body, "name").Trim();
                if (string.IsNullOrEmpty(name)) throw new ApiException(400, "Mijoz nomi kiritilishi shart.");
                Customer c;
                if (editId.HasValue)
                {
                    c = _db.State.customers.FirstOrDefault(x => x.id == editId.Value);
                    if (c == null) throw new ApiException(404, "Mijoz topilmadi.");
                    c.name = name;
                    c.phone = Dto.Str(body, "phone", c.phone);
                    c.address = Dto.Str(body, "address", c.address);
                    c.inn = Dto.Str(body, "inn", c.inn);
                    _db.LogAuditUnsafe(actor, "Mijoz tahrirlandi", "Mijozlar", c.name);
                }
                else
                {
                    int nextId = _db.State.customers.Count == 0 ? 1 : _db.State.customers.Max(x => x.id) + 1;
                    c = new Customer
                    {
                        id = nextId,
                        name = name,
                        phone = Dto.Str(body, "phone"),
                        address = Dto.Str(body, "address"),
                        inn = Dto.Str(body, "inn"),
                        created_at = DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss")
                    };
                    _db.State.customers.Add(c);
                    _db.LogAuditUnsafe(actor, "Yangi mijoz qo'shildi", "Mijozlar", c.name);
                }
                _db.SaveUnsafe();
                return c;
            }
        }

        public object PayCustomerDebt(int id, Dictionary<string, object> body, User actor)
        {
            lock (_db.SyncRoot)
            {
                var c = _db.State.customers.FirstOrDefault(x => x.id == id);
                if (c == null) throw new ApiException(404, "Mijoz topilmadi.");
                decimal amount = Dto.Dec(body, "amount");
                int cbId = Dto.Int(body, "cashbox_id", 1);
                string note = Dto.Str(body, "note", "Mijoz qarzi to'lovi");
                if (amount <= 0) throw new ApiException(400, "To'lov summasi 0 dan katta bo'lishi kerak.");
                if (amount > c.debt_amount) amount = c.debt_amount;

                var cb = _db.State.cashboxes.FirstOrDefault(x => x.id == cbId);
                if (cb == null) throw new ApiException(400, "Kassa topilmadi.");

                c.total_paid += amount;
                c.debt_amount = Math.Max(0, c.debt_amount - amount);
                cb.balance += amount;

                int payId = _db.State.payments.Count == 0 ? 1 : _db.State.payments.Max(x => x.id) + 1;
                _db.State.payments.Insert(0, new Payment
                {
                    id = payId,
                    direction = "KIRIM",
                    entity_type = "MIJOZ",
                    entity_id = c.id,
                    cashbox_id = cb.id,
                    amount = amount,
                    payment_method = cb.type,
                    doc_ref = "QRZ-M-" + payId,
                    note = note + " (" + c.name + ")",
                    user_id = actor.id,
                    paid_at = DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss")
                });
                _db.LogAuditUnsafe(actor, "Mijoz qarz to'lovi", "Moliya", string.Format("{0}: {1:N0} so'm qabul qilindi", c.name, amount));
                _db.SaveUnsafe();
                return c;
            }
        }

        public object GetSuppliers()
        {
            lock (_db.SyncRoot) { return _db.State.suppliers.OrderBy(s => s.id).ToList(); }
        }

        public object SaveSupplier(Dictionary<string, object> body, int? editId, User actor)
        {
            lock (_db.SyncRoot)
            {
                string name = Dto.Str(body, "name").Trim();
                if (string.IsNullOrEmpty(name)) throw new ApiException(400, "Yetkazib beruvchi nomi shart.");
                Supplier sup;
                if (editId.HasValue)
                {
                    sup = _db.State.suppliers.FirstOrDefault(x => x.id == editId.Value);
                    if (sup == null) throw new ApiException(404, "Yetkazib beruvchi topilmadi.");
                    sup.name = name;
                    sup.phone = Dto.Str(body, "phone", sup.phone);
                    sup.address = Dto.Str(body, "address", sup.address);
                    sup.contact_person = Dto.Str(body, "contact_person", sup.contact_person);
                    _db.LogAuditUnsafe(actor, "Yetkazib beruvchi tahrirlandi", "Yetkazib beruvchilar", sup.name);
                }
                else
                {
                    int nextId = _db.State.suppliers.Count == 0 ? 1 : _db.State.suppliers.Max(x => x.id) + 1;
                    sup = new Supplier
                    {
                        id = nextId,
                        name = name,
                        phone = Dto.Str(body, "phone"),
                        address = Dto.Str(body, "address"),
                        contact_person = Dto.Str(body, "contact_person"),
                        created_at = DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss")
                    };
                    _db.State.suppliers.Add(sup);
                    _db.LogAuditUnsafe(actor, "Yetkazib beruvchi qo'shildi", "Yetkazib beruvchilar", sup.name);
                }
                _db.SaveUnsafe();
                return sup;
            }
        }

        public object PaySupplierDebt(int id, Dictionary<string, object> body, User actor)
        {
            lock (_db.SyncRoot)
            {
                var sup = _db.State.suppliers.FirstOrDefault(x => x.id == id);
                if (sup == null) throw new ApiException(404, "Yetkazib beruvchi topilmadi.");
                decimal amount = Dto.Dec(body, "amount");
                int cbId = Dto.Int(body, "cashbox_id", 1);
                string note = Dto.Str(body, "note", "Yetkazib beruvchiga qarz to'lovi");
                if (amount <= 0) throw new ApiException(400, "To'lov summasi 0 dan katta bo'lishi kerak.");
                if (amount > sup.debt_amount) amount = sup.debt_amount;

                var cb = _db.State.cashboxes.FirstOrDefault(x => x.id == cbId);
                if (cb == null) throw new ApiException(400, "Kassa topilmadi.");
                if (cb.balance < amount) throw new ApiException(400, string.Format("'{0}' kassasida mablag' yetarli emas!", cb.name));

                sup.total_paid += amount;
                sup.debt_amount = Math.Max(0, sup.debt_amount - amount);
                cb.balance -= amount;

                int payId = _db.State.payments.Count == 0 ? 1 : _db.State.payments.Max(x => x.id) + 1;
                _db.State.payments.Insert(0, new Payment
                {
                    id = payId,
                    direction = "CHIQIM",
                    entity_type = "YETKAZIB_BERUVCHI",
                    entity_id = sup.id,
                    cashbox_id = cb.id,
                    amount = amount,
                    payment_method = cb.type,
                    doc_ref = "QRZ-Y-" + payId,
                    note = note + " (" + sup.name + ")",
                    user_id = actor.id,
                    paid_at = DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss")
                });
                _db.LogAuditUnsafe(actor, "Yetkazib beruvchiga to'lov", "Moliya", string.Format("{0}: {1:N0} so'm to'landi", sup.name, amount));
                _db.SaveUnsafe();
                return sup;
            }
        }

        // ==================== FINANCE, EXPENSES, WRITE-OFFS ====================
        public object GetFinanceOverview()
        {
            lock (_db.SyncRoot)
            {
                var s = _db.State;
                return new
                {
                    cashboxes = s.cashboxes,
                    expenses = s.expenses.OrderByDescending(e => e.id).Select(e => new
                    {
                        id = e.id,
                        category = e.category,
                        amount = e.amount,
                        cashbox_id = e.cashbox_id,
                        cashbox_name = CashName(e.cashbox_id),
                        expense_date = e.expense_date,
                        note = e.note,
                        user_name = UserName(e.user_id)
                    }),
                    payments = s.payments.OrderByDescending(p => p.id).Take(100).Select(p => new
                    {
                        id = p.id,
                        direction = p.direction,
                        entity_type = p.entity_type,
                        cashbox_name = CashName(p.cashbox_id),
                        target_cashbox_name = CashName(p.target_cashbox_id),
                        amount = p.amount,
                        payment_method = p.payment_method,
                        doc_ref = p.doc_ref,
                        note = p.note,
                        user_name = UserName(p.user_id),
                        paid_at = p.paid_at
                    }),
                    customer_debts = s.customers.Where(c => c.debt_amount > 0).ToList(),
                    supplier_debts = s.suppliers.Where(sup => sup.debt_amount > 0).ToList()
                };
            }
        }

        public object CreateExpense(Dictionary<string, object> body, User actor)
        {
            lock (_db.SyncRoot)
            {
                string cat = Dto.Str(body, "category", "Boshqa xarajatlar");
                decimal amount = Dto.Dec(body, "amount");
                int cbId = Dto.Int(body, "cashbox_id", 1);
                string date = Dto.Str(body, "expense_date", DateTime.Now.ToString("yyyy-MM-dd"));
                string note = Dto.Str(body, "note");
                if (amount <= 0) throw new ApiException(400, "Xarajat summasi 0 dan katta bo'lishi kerak.");

                var cb = _db.State.cashboxes.FirstOrDefault(c => c.id == cbId);
                if (cb == null) throw new ApiException(400, "Kassa topilmadi.");
                if (cb.balance < amount) throw new ApiException(400, string.Format("'{0}' kassasida mablag' yetarli emas!", cb.name));

                cb.balance -= amount;
                int nextId = _db.State.expenses.Count == 0 ? 1 : _db.State.expenses.Max(e => e.id) + 1;
                var exp = new Expense
                {
                    id = nextId,
                    category = cat,
                    amount = amount,
                    cashbox_id = cbId,
                    expense_date = date,
                    note = note,
                    user_id = actor.id,
                    created_at = DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss")
                };
                _db.State.expenses.Insert(0, exp);

                int payId = _db.State.payments.Count == 0 ? 1 : _db.State.payments.Max(x => x.id) + 1;
                _db.State.payments.Insert(0, new Payment
                {
                    id = payId,
                    direction = "CHIQIM",
                    entity_type = "XARAJAT",
                    entity_id = exp.id,
                    cashbox_id = cbId,
                    amount = amount,
                    payment_method = cb.type,
                    doc_ref = "XRJ-" + exp.id,
                    note = cat + (string.IsNullOrEmpty(note) ? "" : " — " + note),
                    user_id = actor.id,
                    paid_at = DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss")
                });
                _db.LogAuditUnsafe(actor, "Xarajat kiritildi", "Moliya", string.Format("{0}: {1:N0} so'm", cat, amount));
                _db.SaveUnsafe();
                return exp;
            }
        }

        public object TransferCashbox(Dictionary<string, object> body, User actor)
        {
            lock (_db.SyncRoot)
            {
                int fromId = Dto.Int(body, "from_cashbox_id");
                int toId = Dto.Int(body, "to_cashbox_id");
                decimal amount = Dto.Dec(body, "amount");
                string note = Dto.Str(body, "note", "Kassalar o'rtasida o'tkazma");
                if (fromId == toId) throw new ApiException(400, "Kassalar bir xil bo'lishi mumkin emas.");
                if (amount <= 0) throw new ApiException(400, "Summa 0 dan katta bo'lishi kerak.");

                var fromCb = _db.State.cashboxes.FirstOrDefault(c => c.id == fromId);
                var toCb = _db.State.cashboxes.FirstOrDefault(c => c.id == toId);
                if (fromCb == null || toCb == null) throw new ApiException(400, "Kassa topilmadi.");
                if (fromCb.balance < amount) throw new ApiException(400, string.Format("'{0}' da mablag' yetarli emas!", fromCb.name));

                fromCb.balance -= amount;
                toCb.balance += amount;
                int payId = _db.State.payments.Count == 0 ? 1 : _db.State.payments.Max(x => x.id) + 1;
                var p = new Payment
                {
                    id = payId,
                    direction = "OTKAZMA",
                    entity_type = "KASSA",
                    cashbox_id = fromId,
                    target_cashbox_id = toId,
                    amount = amount,
                    payment_method = "OTKAZMA",
                    doc_ref = "KOT-" + payId,
                    note = note,
                    user_id = actor.id,
                    paid_at = DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss")
                };
                _db.State.payments.Insert(0, p);
                _db.LogAuditUnsafe(actor, "Kassa o'tkazmasi", "Moliya", string.Format("{0} -> {1}: {2:N0} so'm", fromCb.name, toCb.name, amount));
                _db.SaveUnsafe();
                return p;
            }
        }

        public object GetWriteOffs()
        {
            lock (_db.SyncRoot)
            {
                var s = _db.State;
                return s.write_offs.OrderByDescending(w => w.id).Select(w => new
                {
                    id = w.id,
                    doc_number = w.doc_number,
                    product_id = w.product_id,
                    product_name = ProdName(w.product_id),
                    warehouse_id = w.warehouse_id,
                    warehouse_name = WhName(w.warehouse_id),
                    quantity = w.quantity,
                    loss_value = w.loss_value,
                    reason_type = w.reason_type,
                    note = w.note,
                    user_name = UserName(w.user_id),
                    created_at = w.created_at
                }).ToList();
            }
        }

        public object CreateWriteOff(Dictionary<string, object> body, User actor)
        {
            lock (_db.SyncRoot)
            {
                int prodId = Dto.Int(body, "product_id");
                int whId = Dto.Int(body, "warehouse_id", 1);
                decimal qty = Dto.Dec(body, "quantity");
                string reasonType = Dto.Str(body, "reason_type", "Buzilgan mahsulot");
                string note = Dto.Str(body, "note");
                if (qty <= 0) throw new ApiException(400, "Yo'qotish miqdori 0 dan katta bo'lishi kerak.");

                int nextId = _db.State.write_offs.Count == 0 ? 1 : _db.State.write_offs.Max(w => w.id) + 1;
                string docNum = string.Format("YQT-{0}-{1:D3}", DateTime.Now.ToString("yyyy"), nextId);
                decimal lossVal = _db.ConsumeFifoUnsafe(prodId, whId, qty, "YOQOTISH", docNum, reasonType + ": " + note, actor.id);

                var rec = new WriteOff
                {
                    id = nextId,
                    doc_number = docNum,
                    product_id = prodId,
                    warehouse_id = whId,
                    quantity = qty,
                    loss_value = lossVal,
                    reason_type = reasonType,
                    note = note,
                    user_id = actor.id,
                    created_at = DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss")
                };
                _db.State.write_offs.Insert(0, rec);
                _db.LogAuditUnsafe(actor, "Yo'qotish qayd etildi", "Yo'qotishlar", string.Format("{0}: {1} kg ({2:N0} so'm)", docNum, qty, lossVal));
                _db.SaveUnsafe();
                return rec;
            }
        }

        // ==================== REPORTS (12 REPORTS FROM SECTION 12) ====================
        public object GetReport(string type, string from, string to)
        {
            lock (_db.SyncRoot)
            {
                var s = _db.State;
                Func<string, bool> inRange = (dt) =>
                {
                    if (string.IsNullOrEmpty(dt)) return true;
                    string day = dt.Length >= 10 ? dt.Substring(0, 10) : dt;
                    if (!string.IsNullOrEmpty(from) && string.CompareOrdinal(day, from) < 0) return false;
                    if (!string.IsNullOrEmpty(to) && string.CompareOrdinal(day, to) > 0) return false;
                    return true;
                };

                switch (type)
                {
                    case "daily_sales":
                    case "monthly_sales":
                    case "yearly_sales":
                    {
                        int keyLen = type == "daily_sales" ? 10 : (type == "monthly_sales" ? 7 : 4);
                        var rows = s.sales.Where(x => inRange(x.sale_date))
                            .GroupBy(x => x.sale_date.Substring(0, Math.Min(keyLen, x.sale_date.Length)))
                            .OrderByDescending(g => g.Key)
                            .Select(g => new
                            {
                                davr = g.Key,
                                sotuvlar_soni = g.Count(),
                                jami_savdo = g.Sum(x => x.total_amount),
                                tolangan = g.Sum(x => x.paid_amount),
                                qarz = g.Sum(x => x.debt_amount),
                                tannarx = g.Sum(x => x.cogs_amount),
                                yalpi_foyda = g.Sum(x => x.gross_profit)
                            }).ToList();
                        return new { title = type == "daily_sales" ? "Kunlik savdo hisoboti" : (type == "monthly_sales" ? "Oylik savdo hisoboti" : "Yillik savdo hisoboti"), rows = rows };
                    }
                    case "purchases":
                    {
                        var rows = s.purchases.Where(p => p.status == "TASDIQLANGAN" && inRange(p.purchase_date)).OrderByDescending(p => p.id).Select(p => new
                        {
                            hujjat = p.doc_number,
                            sana = p.purchase_date,
                            yetkazib_beruvchi = SupName(p.supplier_id),
                            ombor = WhName(p.warehouse_id),
                            jami_summa = p.total_amount,
                            tolangan = p.paid_amount,
                            qarz = p.debt_amount
                        }).ToList();
                        return new { title = "Xaridlar hisoboti", rows = rows };
                    }
                    case "stock":
                    {
                        var rows = s.products.Select(p => new
                        {
                            mahsulot = p.name,
                            kategoriya = CatName(p.category_id),
                            nav = p.grade,
                            qoldiq_kg = _db.GetProductStock(p.id, null),
                            min_qoldiq = p.min_stock,
                            ombor_qiymati = _db.GetProductStockValue(p.id, null),
                            sotuv_narxi = p.sale_price
                        }).ToList();
                        return new { title = "Ombor qoldig'i hisoboti", rows = rows };
                    }
                    case "product_profit":
                    {
                        var rows = s.sale_items.GroupBy(si => si.product_id).Select(g =>
                        {
                            var prod = s.products.FirstOrDefault(p => p.id == g.Key);
                            decimal rev = g.Sum(x => x.line_total);
                            decimal cogs = g.Sum(x => x.cogs_total);
                            return new
                            {
                                mahsulot = prod != null ? prod.name : "#" + g.Key,
                                sotilgan_miqdor = g.Sum(x => x.quantity),
                                savdo_tushumi = rev,
                                fifo_tannarx = cogs,
                                yalpi_foyda = rev - cogs
                            };
                        }).OrderByDescending(r => r.yalpi_foyda).ToList();
                        return new { title = "Mahsulotlar bo'yicha foyda hisoboti", rows = rows };
                    }
                    case "expenses":
                    {
                        var rows = s.expenses.Where(e => inRange(e.expense_date)).OrderByDescending(e => e.id).Select(e => new
                        {
                            sana = e.expense_date,
                            kategoriya = e.category,
                            kassa = CashName(e.cashbox_id),
                            summa = e.amount,
                            izoh = e.note,
                            masul = UserName(e.user_id)
                        }).ToList();
                        return new { title = "Xarajatlar hisoboti", rows = rows };
                    }
                    case "customer_debts":
                    {
                        var rows = s.customers.Where(c => c.id != 1).Select(c => new
                        {
                            mijoz = c.name,
                            telefon = c.phone,
                            jami_xarid = c.total_bought,
                            tolangan = c.total_paid,
                            qarzdorlik = c.debt_amount
                        }).OrderByDescending(r => r.qarzdorlik).ToList();
                        return new { title = "Mijozlar qarzdorligi hisoboti", rows = rows };
                    }
                    case "supplier_debts":
                    {
                        var rows = s.suppliers.Select(sup => new
                        {
                            yetkazib_beruvchi = sup.name,
                            telefon = sup.phone,
                            jami_xarid = sup.total_purchased,
                            tolangan = sup.total_paid,
                            qarzdorlik = sup.debt_amount
                        }).OrderByDescending(r => r.qarzdorlik).ToList();
                        return new { title = "Yetkazib beruvchilar qarzdorligi hisoboti", rows = rows };
                    }
                    case "write_offs":
                    {
                        var rows = s.write_offs.Where(w => inRange(w.created_at)).OrderByDescending(w => w.id).Select(w => new
                        {
                            hujjat = w.doc_number,
                            sana = w.created_at,
                            mahsulot = ProdName(w.product_id),
                            miqdor_kg = w.quantity,
                            zarar_qiymati = w.loss_value,
                            sabab = w.reason_type,
                            masul = UserName(w.user_id)
                        }).ToList();
                        return new { title = "Mahsulot yo'qotilishi hisoboti", rows = rows };
                    }
                    case "cashbox":
                    {
                        var rows = s.payments.Where(p => inRange(p.paid_at)).OrderByDescending(p => p.id).Select(p => new
                        {
                            sana = p.paid_at,
                            yonalish = p.direction,
                            kassa = CashName(p.cashbox_id),
                            usul = p.payment_method,
                            summa = p.amount,
                            hujjat = p.doc_ref,
                            izoh = p.note
                        }).ToList();
                        return new { title = "Kassa hisoboti", rows = rows };
                    }
                    case "staff":
                    {
                        var rows = s.users.Select(u =>
                        {
                            var uSales = s.sales.Where(sl => sl.user_id == u.id && inRange(sl.sale_date)).ToList();
                            var uPur = s.purchases.Where(pr => pr.user_id == u.id && pr.status == "TASDIQLANGAN" && inRange(pr.purchase_date)).ToList();
                            return new
                            {
                                xodim = u.full_name,
                                rol = RoleName(u.role_id),
                                sotuvlar_soni = uSales.Count,
                                sotuv_summasi = uSales.Sum(x => x.total_amount),
                                xaridlar_soni = uPur.Count,
                                xarid_summasi = uPur.Sum(x => x.total_amount)
                            };
                        }).ToList();
                        return new { title = "Xodimlar faoliyati hisoboti", rows = rows };
                    }
                    default:
                        throw new ApiException(400, "Noma'lum hisobot turi.");
                }
            }
        }

        // ==================== USERS, ROLES, AUDIT, BACKUP ====================
        public object GetUsersAndRoles()
        {
            lock (_db.SyncRoot)
            {
                var s = _db.State;
                return new
                {
                    users = s.users.Select(u => new
                    {
                        id = u.id,
                        full_name = u.full_name,
                        username = u.username,
                        phone = u.phone,
                        role_id = u.role_id,
                        role_name = RoleName(u.role_id),
                        is_active = u.is_active,
                        last_login_at = u.last_login_at,
                        created_at = u.created_at
                    }),
                    roles = s.roles,
                    permissions = s.permissions
                };
            }
        }

        public object SaveUser(Dictionary<string, object> body, int? editId, User actor)
        {
            lock (_db.SyncRoot)
            {
                string fullName = Dto.Str(body, "full_name").Trim();
                string username = Dto.Str(body, "username").Trim().ToLower();
                int roleId = Dto.Int(body, "role_id", 5);
                string password = Dto.Str(body, "password");

                if (string.IsNullOrEmpty(fullName) || string.IsNullOrEmpty(username))
                    throw new ApiException(400, "F.I.Sh va login kiritilishi shart.");
                if (_db.State.users.Any(u => u.username.ToLower() == username && (!editId.HasValue || u.id != editId.Value)))
                    throw new ApiException(400, "Bu login allaqachon band.");

                User target;
                if (editId.HasValue)
                {
                    target = _db.State.users.FirstOrDefault(u => u.id == editId.Value);
                    if (target == null) throw new ApiException(404, "Foydalanuvchi topilmadi.");
                    target.full_name = fullName;
                    target.username = username;
                    target.phone = Dto.Str(body, "phone", target.phone);
                    target.role_id = roleId;
                    if (body.ContainsKey("is_active")) target.is_active = Dto.Bool(body, "is_active", target.is_active);
                    if (!string.IsNullOrWhiteSpace(password)) target.password_hash = DatabaseEngine.HashPassword(password);
                    _db.LogAuditUnsafe(actor, "Foydalanuvchi tahrirlandi", "Xavfsizlik", target.username);
                }
                else
                {
                    if (string.IsNullOrWhiteSpace(password)) password = "123456";
                    int nextId = _db.State.users.Count == 0 ? 1 : _db.State.users.Max(u => u.id) + 1;
                    target = new User
                    {
                        id = nextId,
                        full_name = fullName,
                        username = username,
                        phone = Dto.Str(body, "phone"),
                        role_id = roleId,
                        password_hash = DatabaseEngine.HashPassword(password),
                        is_active = true,
                        created_at = DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss")
                    };
                    _db.State.users.Add(target);
                    _db.LogAuditUnsafe(actor, "Yangi xodim yaratildi", "Xavfsizlik", target.username);
                }
                _db.SaveUnsafe();
                return new { id = target.id, full_name = target.full_name, username = target.username, role_id = target.role_id, is_active = target.is_active };
            }
        }

        public object UpdateRolePermissions(Dictionary<string, object> body, User actor)
        {
            lock (_db.SyncRoot)
            {
                int roleId = Dto.Int(body, "role_id");
                var list = Dto.List(body, "permissions");
                foreach (var item in list)
                {
                    string mod = Dto.Str(item, "module_key");
                    var perm = _db.State.permissions.FirstOrDefault(p => p.role_id == roleId && p.module_key == mod);
                    if (perm != null)
                    {
                        perm.can_view = Dto.Bool(item, "can_view", perm.can_view);
                        perm.can_create = Dto.Bool(item, "can_create", perm.can_create);
                        perm.can_edit = Dto.Bool(item, "can_edit", perm.can_edit);
                        perm.can_delete = Dto.Bool(item, "can_delete", perm.can_delete);
                    }
                }
                _db.LogAuditUnsafe(actor, "Rol ruxsatlari yangilandi", "Xavfsizlik", "Role ID: " + roleId);
                _db.SaveUnsafe();
                return new { ok = true };
            }
        }
    }
}
