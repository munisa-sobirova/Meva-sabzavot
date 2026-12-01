using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using System.Web.Script.Serialization;

namespace AgroBaza
{
    public class DatabaseEngine
    {
        public readonly object SyncRoot = new object();
        private readonly string _dbPath;
        private readonly string _backupDir;
        private readonly JavaScriptSerializer _json;
        public DatabaseState State { get; private set; }

        public DatabaseEngine(string dataDir)
        {
            Directory.CreateDirectory(dataDir);
            _dbPath = Path.Combine(dataDir, "db.json");
            _backupDir = Path.Combine(dataDir, "backups");
            Directory.CreateDirectory(_backupDir);

            _json = new JavaScriptSerializer { MaxJsonLength = 64 * 1024 * 1024 };
            LoadOrSeed();
        }

        public string Serialize(object obj) { return _json.Serialize(obj); }
        public Dictionary<string, object> DeserializeDict(string raw)
        {
            if (string.IsNullOrWhiteSpace(raw)) return new Dictionary<string, object>();
            return _json.Deserialize<Dictionary<string, object>>(raw) ?? new Dictionary<string, object>();
        }

        public static string HashPassword(string password)
        {
            byte[] saltBytes = new byte[12];
            using (var rng = new RNGCryptoServiceProvider()) rng.GetBytes(saltBytes);
            string salt = Convert.ToBase64String(saltBytes);
            return salt + ":" + ComputeSha256(salt + password);
        }

        public static bool VerifyPassword(string password, string stored)
        {
            if (string.IsNullOrEmpty(stored) || !stored.Contains(":")) return false;
            var parts = stored.Split(new[] { ':' }, 2);
            return ComputeSha256(parts[0] + password) == parts[1];
        }

        private static string ComputeSha256(string input)
        {
            using (var sha = SHA256.Create())
            {
                byte[] bytes = sha.ComputeHash(Encoding.UTF8.GetBytes(input));
                var sb = new StringBuilder();
                foreach (byte b in bytes) sb.Append(b.ToString("x2"));
                return sb.ToString();
            }
        }

        private void LoadOrSeed()
        {
            lock (SyncRoot)
            {
                if (File.Exists(_dbPath))
                {
                    try
                    {
                        string content = File.ReadAllText(_dbPath, Encoding.UTF8);
                        var loaded = _json.Deserialize<DatabaseState>(content);
                        if (loaded != null && loaded.roles != null && loaded.roles.Count > 0)
                        {
                            State = loaded;
                            return;
                        }
                    }
                    catch { /* fallback to seed */ }
                }
                State = new DatabaseState();
                SeedInitialData();
                SaveUnsafe();
            }
        }

        public void SaveUnsafe()
        {
            string tmp = _dbPath + ".tmp";
            string json = _json.Serialize(State);
            File.WriteAllText(tmp, json, Encoding.UTF8);
            if (File.Exists(_dbPath)) File.Replace(tmp, _dbPath, null);
            else File.Move(tmp, _dbPath);
        }

        public void Save()
        {
            lock (SyncRoot) { SaveUnsafe(); }
        }

        public string CreateBackup(string prefix, User actor)
        {
            lock (SyncRoot)
            {
                string stamp = DateTime.Now.ToString("yyyyMMdd_HHmmss");
                string fileName = string.Format("{0}_{1}.json", prefix, stamp);
                string fullPath = Path.Combine(_backupDir, fileName);
                File.WriteAllText(fullPath, _json.Serialize(State), Encoding.UTF8);
                LogAuditUnsafe(actor, "Zaxira nusxa yaratildi", "Zaxiralash", "Fayl: " + fileName);
                SaveUnsafe();
                return fileName;
            }
        }

        public List<object> ListBackups()
        {
            lock (SyncRoot)
            {
                var files = new DirectoryInfo(_backupDir).GetFiles("*.json")
                    .OrderByDescending(f => f.CreationTime)
                    .Select(f => (object)new
                    {
                        name = f.Name,
                        size_kb = Math.Round(f.Length / 1024.0, 1),
                        created_at = f.LastWriteTime.ToString("yyyy-MM-dd HH:mm:ss")
                    }).ToList();
                return files;
            }
        }

        public void RestoreBackupFromJson(string jsonText, User actor, string sourceLabel)
        {
            lock (SyncRoot)
            {
                var parsed = _json.Deserialize<DatabaseState>(jsonText);
                if (parsed == null || parsed.roles == null || parsed.users == null || parsed.products == null)
                    throw new InvalidOperationException("Zaxira fayli formati noto'g'ri yoki buzilgan.");

                // Save safety snapshot before restoring
                string prePath = Path.Combine(_backupDir, "auto_before_restore_" + DateTime.Now.ToString("yyyyMMdd_HHmmss") + ".json");
                File.WriteAllText(prePath, _json.Serialize(State), Encoding.UTF8);

                State = parsed;
                LogAuditUnsafe(actor, "Zaxiradan tiklandi", "Zaxiralash", "Manba: " + sourceLabel);
                SaveUnsafe();
            }
        }

        public string GetBackupFilePath(string name)
        {
            string safe = Path.GetFileName(name);
            string full = Path.Combine(_backupDir, safe);
            if (!File.Exists(full)) throw new FileNotFoundException("Zaxira fayli topilmadi.");
            return full;
        }

        public void LogAuditUnsafe(User user, string action, string module, string details)
        {
            int nextId = State.audit_logs.Count == 0 ? 1 : State.audit_logs.Max(a => a.id) + 1;
            State.audit_logs.Insert(0, new AuditLog
            {
                id = nextId,
                user_id = user != null ? (int?)user.id : null,
                user_name = user != null ? user.full_name : "Tizim",
                action = action,
                module = module,
                details = details,
                created_at = DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss")
            });
            if (State.audit_logs.Count > 500)
                State.audit_logs = State.audit_logs.Take(500).ToList();
        }

        public decimal GetProductStock(int productId, int? warehouseId)
        {
            return State.stock_batches
                .Where(b => b.product_id == productId && (!warehouseId.HasValue || b.warehouse_id == warehouseId.Value) && b.remaining_qty > 0)
                .Sum(b => b.remaining_qty);
        }

        public decimal GetProductStockValue(int productId, int? warehouseId)
        {
            return State.stock_batches
                .Where(b => b.product_id == productId && (!warehouseId.HasValue || b.warehouse_id == warehouseId.Value) && b.remaining_qty > 0)
                .Sum(b => b.remaining_qty * b.cost_price);
        }

        public decimal ConsumeFifoUnsafe(int productId, int warehouseId, decimal qty, string movementType, string docNumber, string reason, int userId)
        {
            if (qty <= 0) throw new InvalidOperationException("Miqdor 0 dan katta bo'lishi kerak.");

            var availableBatches = State.stock_batches
                .Where(b => b.product_id == productId && b.warehouse_id == warehouseId && b.remaining_qty > 0)
                .OrderBy(b => b.received_at)
                .ThenBy(b => b.id)
                .ToList();

            decimal totalAvail = availableBatches.Sum(b => b.remaining_qty);
            if (totalAvail < qty)
            {
                var prod = State.products.FirstOrDefault(p => p.id == productId);
                string pname = prod != null ? prod.name : ("#" + productId);
                throw new InvalidOperationException(string.Format("Omborda '{0}' yetarli emas! Mavjud: {1:0.##} kg, so'ralgan: {2:0.##} kg.", pname, totalAvail, qty));
            }

            decimal left = qty;
            decimal totalCost = 0;
            int nextMoveId = State.stock_movements.Count == 0 ? 1 : State.stock_movements.Max(m => m.id) + 1;

            foreach (var batch in availableBatches)
            {
                if (left <= 0) break;
                decimal take = Math.Min(batch.remaining_qty, left);
                batch.remaining_qty -= take;
                left -= take;
                decimal chunkCost = take * batch.cost_price;
                totalCost += chunkCost;

                State.stock_movements.Insert(0, new StockMovement
                {
                    id = nextMoveId++,
                    movement_type = movementType,
                    doc_number = docNumber,
                    product_id = productId,
                    warehouse_id = warehouseId,
                    batch_id = batch.id,
                    quantity_delta = -take,
                    unit_cost = batch.cost_price,
                    reason = reason + " (Partiya: " + batch.batch_code + ")",
                    user_id = userId,
                    created_at = DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss")
                });
            }

            return Math.Round(totalCost, 2);
        }

        public StockBatch AddBatchUnsafe(int productId, int warehouseId, int? purchaseId, decimal qty, decimal costPrice, string docNumber, string movementType, string reason, int userId, string receivedAtOverride = null)
        {
            int nextBatchId = State.stock_batches.Count == 0 ? 1 : State.stock_batches.Max(b => b.id) + 1;
            string code = string.Format("P-{0:D3}", nextBatchId);
            string recAt = receivedAtOverride ?? DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss");
            var batch = new StockBatch
            {
                id = nextBatchId,
                batch_code = code,
                product_id = productId,
                warehouse_id = warehouseId,
                purchase_id = purchaseId,
                initial_qty = qty,
                remaining_qty = qty,
                cost_price = costPrice,
                received_at = recAt
            };
            State.stock_batches.Add(batch);

            int nextMoveId = State.stock_movements.Count == 0 ? 1 : State.stock_movements.Max(m => m.id) + 1;
            State.stock_movements.Insert(0, new StockMovement
            {
                id = nextMoveId,
                movement_type = movementType,
                doc_number = docNumber,
                product_id = productId,
                warehouse_id = warehouseId,
                batch_id = batch.id,
                quantity_delta = qty,
                unit_cost = costPrice,
                reason = reason + " (Partiya: " + code + ")",
                user_id = userId,
                created_at = recAt
            });
            return batch;
        }

        public bool HasPermission(int roleId, string moduleKey, string action)
        {
            var perm = State.permissions.FirstOrDefault(p => p.role_id == roleId && p.module_key == moduleKey);
            if (perm == null) return false;
            switch (action)
            {
                case "view": return perm.can_view;
                case "create": return perm.can_create;
                case "edit": return perm.can_edit;
                case "delete": return perm.can_delete;
                default: return perm.can_view;
            }
        }

        private void SeedInitialData()
        {
            var now = DateTime.Now;
            string today = now.ToString("yyyy-MM-dd");
            string nowStr = now.ToString("yyyy-MM-dd HH:mm:ss");

            // 1. Roles (7 roles per Section 2)
            State.roles = new List<Role>
            {
                new Role { id = 1, code = "admin", name = "Administrator", description = "Tizimni to'liq boshqarish" },
                new Role { id = 2, code = "director", name = "Direktor", description = "Umumiy hisobot va nazorat" },
                new Role { id = 3, code = "warehouse", name = "Omborchi", description = "Mahsulotlarni qabul qilish va chiqarish" },
                new Role { id = 4, code = "cashier", name = "Kassir", description = "Savdo va to'lovlarni amalga oshirish" },
                new Role { id = 5, code = "seller", name = "Sotuvchi", description = "Mahsulotlarni sotish" },
                new Role { id = 6, code = "accountant", name = "Buxgalter", description = "Moliyaviy hisob-kitob" },
                new Role { id = 7, code = "manager", name = "Menejer", description = "Xaridlar, mijozlar va yetkazib beruvchilar" }
            };

            string[] modules = { "dashboard", "products", "warehouses", "purchases", "sales", "customers", "suppliers", "finance", "write_offs", "reports", "users", "backup" };
            int pid = 1;
            foreach (var r in State.roles)
            {
                foreach (var m in modules)
                {
                    bool v = false, c = false, e = false, d = false;
                    if (r.id == 1) { v = c = e = d = true; } // Administrator
                    else if (r.id == 2) { v = true; c = (m == "reports"); } // Direktor
                    else if (r.id == 3) // Omborchi
                    {
                        v = (m == "dashboard" || m == "products" || m == "warehouses" || m == "purchases" || m == "write_offs" || m == "reports");
                        c = (m == "warehouses" || m == "write_offs" || m == "products");
                        e = (m == "warehouses" || m == "products");
                    }
                    else if (r.id == 4) // Kassir
                    {
                        v = (m == "dashboard" || m == "sales" || m == "customers" || m == "finance" || m == "reports");
                        c = (m == "sales" || m == "finance" || m == "customers");
                        e = (m == "customers");
                    }
                    else if (r.id == 5) // Sotuvchi
                    {
                        v = (m == "dashboard" || m == "products" || m == "sales" || m == "customers");
                        c = (m == "sales" || m == "customers");
                    }
                    else if (r.id == 6) // Buxgalter
                    {
                        v = (m == "dashboard" || m == "purchases" || m == "sales" || m == "customers" || m == "suppliers" || m == "finance" || m == "write_offs" || m == "reports");
                        c = (m == "finance" || m == "reports");
                        e = (m == "finance");
                    }
                    else if (r.id == 7) // Menejer
                    {
                        v = (m == "dashboard" || m == "products" || m == "warehouses" || m == "purchases" || m == "customers" || m == "suppliers" || m == "reports");
                        c = (m == "products" || m == "purchases" || m == "customers" || m == "suppliers");
                        e = (m == "products" || m == "customers" || m == "suppliers");
                    }
                    State.permissions.Add(new Permission { id = pid++, role_id = r.id, module_key = m, can_view = v, can_create = c, can_edit = e, can_delete = d });
                }
            }

            // 2. Users (1 per role)
            State.users = new List<User>
            {
                new User { id = 1, full_name = "Munisa Karimova", username = "admin", password_hash = HashPassword("admin123"), phone = "+998 90 100-01-01", role_id = 1, is_active = true, created_at = nowStr },
                new User { id = 2, full_name = "Azizbek Tursunov", username = "direktor", password_hash = HashPassword("123456"), phone = "+998 90 200-02-02", role_id = 2, is_active = true, created_at = nowStr },
                new User { id = 3, full_name = "Sardor Alimov", username = "omborchi", password_hash = HashPassword("123456"), phone = "+998 91 300-03-03", role_id = 3, is_active = true, created_at = nowStr },
                new User { id = 4, full_name = "Madina Yusupova", username = "kassir", password_hash = HashPassword("123456"), phone = "+998 93 400-04-04", role_id = 4, is_active = true, created_at = nowStr },
                new User { id = 5, full_name = "Javohir Qodirov", username = "sotuvchi", password_hash = HashPassword("123456"), phone = "+998 94 500-05-05", role_id = 5, is_active = true, created_at = nowStr },
                new User { id = 6, full_name = "Dilnoza Rahimova", username = "buxgalter", password_hash = HashPassword("123456"), phone = "+998 97 600-06-06", role_id = 6, is_active = true, created_at = nowStr },
                new User { id = 7, full_name = "Bekzod Nazarov", username = "menejer", password_hash = HashPassword("123456"), phone = "+998 99 700-07-07", role_id = 7, is_active = true, created_at = nowStr }
            };

            // 3. Categories & Units
            State.categories = new List<Category>
            {
                new Category { id = 1, name = "Mevalar", description = "Yangi uzilgan bog' mevalari va sitruslar" },
                new Category { id = 2, name = "Sabzavotlar", description = "Kundalik oshxona sabzavotlari" },
                new Category { id = 3, name = "Poliz mahsulotlari", description = "Qovun, tarvuz va qovoqlar" },
                new Category { id = 4, name = "Quruq mevalar", description = "Mayiz, turshak, yong'oq va bodom" },
                new Category { id = 5, name = "Boshqa mahsulotlar", description = "Ko'katlar, ziravorlar va qadoqlangan mahsulotlar" }
            };

            State.units = new List<Unit>
            {
                new Unit { id = 1, code = "kg", name = "Kilogramm" },
                new Unit { id = 2, code = "dona", name = "Dona" },
                new Unit { id = 3, code = "quti", name = "Quti (Yashik)" },
                new Unit { id = 4, code = "qop", name = "Qop" }
            };

            // 4. Warehouses
            State.warehouses = new List<Warehouse>
            {
                new Warehouse { id = 1, name = "Markaziy sovutkichli ombor", address = "Toshkent sh., Sergeli tumani, Agrologistika markazi 14-uy", responsible_user_id = 3, is_active = true, created_at = nowStr },
                new Warehouse { id = 2, name = "Chorsu ulgurji ombori", address = "Toshkent sh., Shayxontohur tumani, Chorsu bozori 4-pavilon", responsible_user_id = 3, is_active = true, created_at = nowStr }
            };

            // 5. Products (12 products across all 5 categories)
            State.products = new List<Product>
            {
                new Product { id = 1, name = "Olma (Semerenko)", category_id = 1, grade = "Oliy nav", unit_id = 1, barcode = "478000100001", purchase_price = 8000, sale_price = 12000, min_stock = 150, image_url = "🍏", note = "Farg'ona bog'laridan sara ko'k olma", is_active = true, created_at = nowStr },
                new Product { id = 2, name = "Kartoshka (Yangi hosil)", category_id = 2, grade = "1-nav", unit_id = 1, barcode = "478000100002", purchase_price = 3800, sale_price = 5000, min_stock = 300, image_url = "🥔", note = "Tozalangan, yirik kartoshka", is_active = true, created_at = nowStr },
                new Product { id = 3, name = "Sariq Piyoz", category_id = 2, grade = "Oliy nav", unit_id = 1, barcode = "478000100003", purchase_price = 2800, sale_price = 4000, min_stock = 250, image_url = "🧅", note = "Quruq po'stli saqlashga chidamli piyoz", is_active = true, created_at = nowStr },
                new Product { id = 4, name = "Qizil Sabzi", category_id = 2, grade = "1-nav", unit_id = 1, barcode = "478000100004", purchase_price = 3200, sale_price = 4800, min_stock = 200, image_url = "🥕", note = "Palovbop shirin sabzi", is_active = true, created_at = nowStr },
                new Product { id = 5, name = "Banan (Ekvador)", category_id = 1, grade = "Ekstra", unit_id = 1, barcode = "478000100005", purchase_price = 17500, sale_price = 23000, min_stock = 100, image_url = "🍌", note = "18 kg karobkada saqlanadi", is_active = true, created_at = nowStr },
                new Product { id = 6, name = "Anor (Quva)", category_id = 1, grade = "Oliy nav", unit_id = 1, barcode = "478000100006", purchase_price = 14000, sale_price = 20000, min_stock = 120, image_url = "🍎", note = "Yirik, qizil Quva anori", is_active = true, created_at = nowStr },
                new Product { id = 7, name = "Uzum (Xusayni)", category_id = 1, grade = "Oliy nav", unit_id = 1, barcode = "478000100007", purchase_price = 15000, sale_price = 22000, min_stock = 80, image_url = "🍇", note = "Sovutkichda saqlanuvchi kelin barmoq uzum", is_active = true, created_at = nowStr },
                new Product { id = 8, name = "Pomidor (Pushti)", category_id = 2, grade = "Oliy nav", unit_id = 1, barcode = "478000100008", purchase_price = 12000, sale_price = 17000, min_stock = 90, image_url = "🍅", note = "Issiqxona pushti pomidori", is_active = true, created_at = nowStr },
                new Product { id = 9, name = "Qovun (Mirzacho'l)", category_id = 3, grade = "Oliy nav", unit_id = 1, barcode = "478000100009", purchase_price = 6500, sale_price = 10000, min_stock = 100, image_url = "🍈", note = "Kuzgi saqlanadigan shirin qovun", is_active = true, created_at = nowStr },
                new Product { id = 10, name = "Tarvuz", category_id = 3, grade = "1-nav", unit_id = 1, barcode = "478000100010", purchase_price = 3000, sale_price = 5500, min_stock = 150, image_url = "🍉", note = "Surxondaryo tarvuzi", is_active = true, created_at = nowStr },
                new Product { id = 11, name = "Mayiz (Sariq soya)", category_id = 4, grade = "Oliy nav", unit_id = 1, barcode = "478000100011", purchase_price = 32000, sale_price = 44000, min_stock = 40, image_url = "🫘", note = "Samarqand soya mayizi", is_active = true, created_at = nowStr },
                new Product { id = 12, name = "Ko'katlar to'plami", category_id = 5, grade = "1-nav", unit_id = 1, barcode = "478000100012", purchase_price = 10000, sale_price = 15000, min_stock = 50, image_url = "🥬", note = "Ukrop, kashnich va petrushka", is_active = true, created_at = nowStr }
            };

            // 6. Suppliers & Customers
            State.suppliers = new List<Supplier>
            {
                new Supplier { id = 1, name = "Farg'ona Bog'lari FX", phone = "+998 90 555-11-22", address = "Farg'ona vil., Quva tumani", contact_person = "Rustamjon Aka", created_at = nowStr },
                new Supplier { id = 2, name = "Toshkent Agro Eksport", phone = "+998 97 777-33-44", address = "Toshkent vil., Zangiota tumani", contact_person = "Otabek Mirzayev", created_at = nowStr },
                new Supplier { id = 3, name = "Samarqand Meva-Sabzavot", phone = "+998 93 666-88-99", address = "Samarqand vil., Urgut tumani", contact_person = "Shuhrat Sobirov", created_at = nowStr },
                new Supplier { id = 4, name = "Surxon Poliz Klasteri", phone = "+998 91 444-55-66", address = "Surxondaryo vil., Termiz", contact_person = "Botir Jo'rayev", created_at = nowStr }
            };

            State.customers = new List<Customer>
            {
                new Customer { id = 1, name = "Naqd Mijoz (Chakana)", phone = "-", address = "Savdo nuqtasi", inn = "-", created_at = nowStr },
                new Customer { id = 2, name = "Chorsu Supermarket MChJ", phone = "+998 71 244-12-34", address = "Toshkent sh., Beruniy ko'chasi 12", inn = "305412891", created_at = nowStr },
                new Customer { id = 3, name = "Baraka Savdo Tarmog'i", phone = "+998 90 912-45-78", address = "Toshkent sh., Yunusobod 11-mavze", inn = "308941220", created_at = nowStr },
                new Customer { id = 4, name = "Dilshod Ulgurji Savdo", phone = "+998 93 321-77-00", address = "Toshkent sh., Qo'yliq bozori", inn = "204819512", created_at = nowStr }
            };

            // 7. Cashboxes
            State.cashboxes = new List<Cashbox>
            {
                new Cashbox { id = 1, name = "Asosiy kassa (Naqd)", type = "NAQD", balance = 18500000m, created_at = nowStr },
                new Cashbox { id = 2, name = "Terminal / Plastik karta", type = "KARTA", balance = 12400000m, created_at = nowStr },
                new Cashbox { id = 3, name = "Bank hisob raqami (MChJ)", type = "BANK", balance = 42000000m, created_at = nowStr }
            };

            // 8. Seed Purchases + Batches (Including exact Section 13 FIFO example on Olma!)
            SeedPurchase(1, "XRD-2026-001", now.AddDays(-14).ToString("yyyy-MM-dd"), 1, 1, 7, new[] {
                Tuple.Create(1, 500m, 8000m),  // Olma Partiya 1: 500 kg @ 8,000
                Tuple.Create(6, 350m, 14000m)  // Anor: 350 kg @ 14,000
            }, 0, 250000, 0, 6000000m, "Birinchi katta olma va anor partiyasi");

            SeedPurchase(2, "XRD-2026-002", now.AddDays(-10).ToString("yyyy-MM-dd"), 2, 1, 7, new[] {
                Tuple.Create(2, 1200m, 3800m),
                Tuple.Create(3, 900m, 2800m),
                Tuple.Create(4, 650m, 3200m)
            }, 100000, 300000, 0, 8000000m, "Kuzgi kartoshka, piyoz va sabzi xaridi");

            SeedPurchase(3, "XRD-2026-003", now.AddDays(-6).ToString("yyyy-MM-dd"), 1, 1, 7, new[] {
                Tuple.Create(1, 300m, 9000m),  // Olma Partiya 2: 300 kg @ 9,000
                Tuple.Create(5, 220m, 17500m),
                Tuple.Create(8, 240m, 12000m)
            }, 0, 180000, 50000, 9660000m, "Olma 2-partiya + Banan va Pomidor");

            SeedPurchase(4, "XRD-2026-004", now.AddDays(-2).ToString("yyyy-MM-dd"), 3, 2, 7, new[] {
                Tuple.Create(1, 200m, 7500m),  // Olma Partiya 3: 200 kg @ 7,500 (Ombor 2)
                Tuple.Create(7, 180m, 15000m),
                Tuple.Create(11, 120m, 32000m)
            }, 0, 200000, 0, 6500000m, "Chorsu omboriga olma, uzum va mayiz");

            SeedPurchase(5, "XRD-2026-005", today, 4, 1, 7, new[] {
                Tuple.Create(9, 250m, 6500m),
                Tuple.Create(10, 400m, 3000m),
                Tuple.Create(12, 65m, 10000m)
            }, 0, 150000, 0, 3625000m, "Bugungi poliz va ko'kat xaridi");

            // 9. Seed Sales (Past days + Today's sales including Section 7.3 example!)
            SeedSale("STV-2026-001", now.AddDays(-5).ToString("yyyy-MM-dd 11:20:00"), 2, 1, 5, new[] {
                Tuple.Create(1, 120m, 12000m),
                Tuple.Create(2, 200m, 5000m)
            }, 0, 2000000m, "BANK");

            SeedSale("STV-2026-002", now.AddDays(-4).ToString("yyyy-MM-dd 14:10:00"), 3, 1, 4, new[] {
                Tuple.Create(5, 80m, 23000m),
                Tuple.Create(6, 100m, 20000m)
            }, 40000, 3800000m, "KARTA");

            SeedSale("STV-2026-003", now.AddDays(-3).ToString("yyyy-MM-dd 16:40:00"), 4, 1, 5, new[] {
                Tuple.Create(3, 180m, 4000m),
                Tuple.Create(4, 150m, 4800m),
                Tuple.Create(8, 70m, 17000m)
            }, 0, 1500000m, "NASIYA");

            SeedSale("STV-2026-004", now.AddDays(-2).ToString("yyyy-MM-dd 10:15:00"), 2, 2, 4, new[] {
                Tuple.Create(7, 65m, 22000m),
                Tuple.Create(11, 35m, 44000m)
            }, 20000, 2950000m, "BANK");

            SeedSale("STV-2026-005", now.AddDays(-1).ToString("yyyy-MM-dd 15:30:00"), 3, 1, 5, new[] {
                Tuple.Create(1, 150m, 12000m),
                Tuple.Create(2, 300m, 5000m),
                Tuple.Create(5, 55m, 23000m)
            }, 65000, 4500000m, "NAQD");

            // Today's sales (including Section 7.3 example: Olma 20kg*12000 + Kartoshka 50kg*5000 + Piyoz 30kg*4000 = 610,000)
            SeedSale("STV-2026-006", today + " 09:15:00", 1, 1, 4, new[] {
                Tuple.Create(1, 20m, 12000m),
                Tuple.Create(2, 50m, 5000m),
                Tuple.Create(3, 30m, 4000m)
            }, 0, 610000m, "NAQD");

            SeedSale("STV-2026-007", today + " 11:45:00", 4, 1, 5, new[] {
                Tuple.Create(6, 45m, 20000m),
                Tuple.Create(8, 50m, 17000m),
                Tuple.Create(9, 80m, 10000m)
            }, 50000, 1800000m, "ARALASH");

            // 10. Expenses
            State.expenses.Add(new Expense { id = 1, category = "Transport", amount = 450000m, cashbox_id = 1, expense_date = now.AddDays(-3).ToString("yyyy-MM-dd"), note = "Farg'ona reysi yuk mashinasi xarajati", user_id = 6, created_at = now.AddDays(-3).ToString("yyyy-MM-dd 12:00:00") });
            State.expenses.Add(new Expense { id = 2, category = "Ijara", amount = 3500000m, cashbox_id = 3, expense_date = now.AddDays(-2).ToString("yyyy-MM-dd"), note = "Markaziy sovutkichli ombor oylik ijarasi", user_id = 6, created_at = now.AddDays(-2).ToString("yyyy-MM-dd 09:30:00") });
            State.expenses.Add(new Expense { id = 3, category = "Yuklash va tushirish", amount = 180000m, cashbox_id = 1, expense_date = today, note = "Bugungi yangi partiyani tushirish xizmati", user_id = 3, created_at = today + " 08:40:00" });
            State.expenses.Add(new Expense { id = 4, category = "Kommunal xizmatlar", amount = 120000m, cashbox_id = 1, expense_date = today, note = "Sovutkich elektr energiyasi avansi", user_id = 6, created_at = today + " 10:00:00" });

            // 11. Write-offs (Spoilage)
            decimal lossCogs1 = ConsumeFifoUnsafe(8, 1, 12m, "YOQOTISH", "YQT-2026-001", "Buzilgan mahsulot", 3);
            State.write_offs.Add(new WriteOff { id = 1, doc_number = "YQT-2026-001", product_id = 8, warehouse_id = 1, quantity = 12m, loss_value = lossCogs1, reason_type = "Buzilgan mahsulot", note = "Issiqxona pomidorining ezilgan qismi", user_id = 3, created_at = today + " 09:50:00" });

            decimal lossCogs2 = ConsumeFifoUnsafe(3, 1, 15m, "YOQOTISH", "YQT-2026-002", "Qurish (vazn kamayishi)", 3);
            State.write_offs.Add(new WriteOff { id = 2, doc_number = "YQT-2026-002", product_id = 3, warehouse_id = 1, quantity = 15m, loss_value = lossCogs2, reason_type = "Qurish (vazn kamayishi)", note = "Saqlash davomida namlik yo'qotilishi", user_id = 3, created_at = now.AddDays(-1).ToString("yyyy-MM-dd 17:00:00") });

            // 12. Sample Return & Inventory Check
            State.returns.Add(new ReturnRecord { id = 1, doc_number = "QYT-2026-001", return_type = "MIJOZDAN", ref_doc_id = 2, product_id = 5, warehouse_id = 1, quantity = 5m, unit_price = 23000m, total_amount = 115000m, reason = "Mijoz ortiqcha olgan 5 kg bananni qaytardi", user_id = 4, created_at = now.AddDays(-2).ToString("yyyy-MM-dd 16:00:00") });
            AddBatchUnsafe(5, 1, null, 5m, 17500m, "QYT-2026-001", "QAYTARISH", "Mijozdan qaytarilgan banan", 4, now.AddDays(-2).ToString("yyyy-MM-dd 16:00:00"));

            decimal kartoshkaSys = GetProductStock(2, 1);
            State.inventory_checks.Add(new InventoryCheck { id = 1, doc_number = "INV-2026-001", warehouse_id = 1, product_id = 2, system_qty = kartoshkaSys, actual_qty = kartoshkaSys, diff_qty = 0m, note = "Rejali oylik nazorat - qoldiq to'liq mos keldi", user_id = 3, checked_at = now.AddDays(-1).ToString("yyyy-MM-dd 18:00:00") });

            LogAuditUnsafe(State.users[0], "Tizim ishga tushirildi", "Tizim", "Boshlang'ich ma'lumotlar va demo baza muvaffaqiyatli yaratildi.");
        }

        private void SeedPurchase(int id, string docNum, string date, int supplierId, int warehouseId, int userId, Tuple<int, decimal, decimal>[] items, decimal discount, decimal transport, decimal extra, decimal paid, string note)
        {
            decimal sub = 0;
            int itemId = State.purchase_items.Count + 1;
            foreach (var it in items)
            {
                decimal lt = it.Item2 * it.Item3;
                sub += lt;
                State.purchase_items.Add(new PurchaseItem { id = itemId++, purchase_id = id, product_id = it.Item1, quantity = it.Item2, unit_price = it.Item3, line_total = lt });
                AddBatchUnsafe(it.Item1, warehouseId, id, it.Item2, it.Item3, docNum, "KIRIM", "Xarid hujjati: " + docNum, userId, date + " 09:00:00");
            }
            decimal total = sub - discount + transport + extra;
            decimal debt = Math.Max(0, total - paid);
            State.purchases.Add(new Purchase
            {
                id = id, doc_number = docNum, purchase_date = date, supplier_id = supplierId, warehouse_id = warehouseId, user_id = userId,
                subtotal = sub, discount = discount, transport_cost = transport, extra_cost = extra, total_amount = total,
                paid_amount = paid, debt_amount = debt, status = "TASDIQLANGAN", note = note, created_at = date + " 09:00:00"
            });

            var sup = State.suppliers.First(s => s.id == supplierId);
            sup.total_purchased += total;
            sup.total_paid += paid;
            sup.debt_amount += debt;

            if (paid > 0)
            {
                int payId = State.payments.Count + 1;
                State.payments.Add(new Payment { id = payId, direction = "CHIQIM", entity_type = "YETKAZIB_BERUVCHI", entity_id = supplierId, cashbox_id = 3, amount = paid, payment_method = "BANK", doc_ref = docNum, note = "Xarid to'lovi: " + docNum, user_id = userId, paid_at = date + " 09:10:00" });
            }
        }

        private void SeedSale(string docNum, string dateTime, int customerId, int warehouseId, int userId, Tuple<int, decimal, decimal>[] items, decimal discount, decimal paid, string payType)
        {
            int id = State.sales.Count + 1;
            decimal sub = 0;
            decimal cogs = 0;
            int itemId = State.sale_items.Count + 1;

            foreach (var it in items)
            {
                decimal lt = it.Item2 * it.Item3;
                sub += lt;
                decimal itemCogs = ConsumeFifoUnsafe(it.Item1, warehouseId, it.Item2, "SOTUV", docNum, "Sotuv: " + docNum, userId);
                cogs += itemCogs;
                State.sale_items.Add(new SaleItem { id = itemId++, sale_id = id, product_id = it.Item1, quantity = it.Item2, sale_price = it.Item3, cogs_total = itemCogs, line_total = lt });
            }

            decimal total = Math.Max(0, sub - discount);
            decimal debt = Math.Max(0, total - paid);
            decimal gross = total - cogs;
            State.sales.Add(new Sale
            {
                id = id, doc_number = docNum, sale_date = dateTime, customer_id = customerId, warehouse_id = warehouseId, user_id = userId,
                subtotal = sub, discount = discount, total_amount = total, paid_amount = paid, debt_amount = debt,
                cogs_amount = cogs, gross_profit = gross, payment_type = payType, status = "YAKUNLANGAN", created_at = dateTime
            });

            var cust = State.customers.First(c => c.id == customerId);
            cust.total_bought += total;
            cust.total_paid += paid;
            cust.debt_amount += debt;

            if (paid > 0)
            {
                int cbId = payType == "KARTA" ? 2 : (payType == "BANK" ? 3 : 1);
                int payId = State.payments.Count + 1;
                State.payments.Add(new Payment { id = payId, direction = "KIRIM", entity_type = "MIJOZ", entity_id = customerId, cashbox_id = cbId, amount = paid, payment_method = payType, doc_ref = docNum, note = "Sotuv tushumi: " + docNum, user_id = userId, paid_at = dateTime });
            }
        }
    }
}
