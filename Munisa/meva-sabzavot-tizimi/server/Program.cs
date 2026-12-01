using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Net;
using System.Text;
using System.Threading;

namespace AgroBaza
{
    public class Program
    {
        private static DatabaseEngine _db;
        private static ApiHandlers _api;
        private static string _frontendDir;
        private static readonly ConcurrentDictionary<string, int> _sessions = new ConcurrentDictionary<string, int>();

        public static void Main(string[] args)
        {
            string baseDir = AppDomain.CurrentDomain.BaseDirectory;
            // Support running either from server/ or project root
            string rootDir = File.Exists(Path.Combine(baseDir, "frontend", "index.html"))
                ? baseDir
                : Path.GetFullPath(Path.Combine(baseDir, ".."));

            _frontendDir = Path.Combine(rootDir, "frontend");
            string dataDir = Path.Combine(rootDir, "data");

            _db = new DatabaseEngine(dataDir);
            _api = new ApiHandlers(_db);

            int port = 8080;
            if (args.Length > 0) int.TryParse(args[0], out port);

            HttpListener listener = null;
            for (int p = port; p <= port + 5; p++)
            {
                try
                {
                    var test = new HttpListener();
                    test.Prefixes.Add(string.Format("http://localhost:{0}/", p));
                    test.Start();
                    listener = test;
                    port = p;
                    break;
                }
                catch { }
            }

            if (listener == null)
            {
                Console.Error.WriteLine("Xatolik: HTTP port ochib bo'lmadi.");
                Environment.Exit(1);
                return;
            }

            Console.OutputEncoding = Encoding.UTF8;
            Console.WriteLine("============================================================");
            Console.WriteLine("  AgroBaza - Meva-Sabzavot Savdo va Ombor Boshqaruv Tizimi");
            Console.WriteLine("  Manzil: http://localhost:" + port + "/");
            Console.WriteLine("  To'xtatish uchun Ctrl+C bosing.");
            Console.WriteLine("============================================================");

            while (listener.IsListening)
            {
                try
                {
                    var ctx = listener.GetContext();
                    ThreadPool.QueueUserWorkItem(_ => HandleContext(ctx));
                }
                catch (HttpListenerException) { break; }
                catch (Exception ex) { Console.Error.WriteLine(ex.Message); }
            }
        }

        private static void HandleContext(HttpListenerContext ctx)
        {
            var req = ctx.Request;
            var res = ctx.Response;
            try
            {
                res.AddHeader("Access-Control-Allow-Origin", "*");
                res.AddHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
                res.AddHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
                if (req.HttpMethod == "OPTIONS") { res.StatusCode = 204; res.Close(); return; }

                string path = req.Url.AbsolutePath;
                if (path.StartsWith("/api/"))
                {
                    HandleApi(ctx, path);
                }
                else
                {
                    ServeStatic(res, path);
                }
            }
            catch (ApiException aex)
            {
                WriteJson(res, aex.StatusCode, new { error = aex.Message });
            }
            catch (InvalidOperationException iex)
            {
                WriteJson(res, 400, new { error = iex.Message });
            }
            catch (Exception ex)
            {
                WriteJson(res, 500, new { error = "Server xatoligi: " + ex.Message });
            }
        }

        private static string ReadBody(HttpListenerRequest req)
        {
            using (var sr = new StreamReader(req.InputStream, Encoding.UTF8))
                return sr.ReadToEnd();
        }

        private static User RequireAuth(HttpListenerRequest req)
        {
            string token = null;
            string auth = req.Headers["Authorization"];
            if (!string.IsNullOrEmpty(auth) && auth.StartsWith("Bearer "))
                token = auth.Substring(7).Trim();
            else if (!string.IsNullOrEmpty(req.QueryString["token"]))
                token = req.QueryString["token"];

            int userId;
            if (string.IsNullOrEmpty(token) || !_sessions.TryGetValue(token, out userId))
                throw new ApiException(401, "Tizimga qayta kiring (sessiya tugagan).");

            lock (_db.SyncRoot)
            {
                var u = _db.State.users.FirstOrDefault(x => x.id == userId && x.is_active);
                if (u == null) throw new ApiException(401, "Foydalanuvchi faol emas.");
                return u;
            }
        }

        private static void RequirePerm(User u, string module, string action)
        {
            lock (_db.SyncRoot)
            {
                if (!_db.HasPermission(u.role_id, module, action))
                    throw new ApiException(403, "Sizda ushbu amal uchun ruxsat mavjud emas (" + module + ").");
            }
        }

        private static void HandleApi(HttpListenerContext ctx, string path)
        {
            var req = ctx.Request;
            var res = ctx.Response;
            string method = req.HttpMethod;

            // Public Auth Login
            if (path == "/api/auth/login" && method == "POST")
            {
                var body = _db.DeserializeDict(ReadBody(req));
                string uname = Dto.Str(body, "username").Trim().ToLower();
                string pass = Dto.Str(body, "password");

                User found = null;
                lock (_db.SyncRoot)
                {
                    found = _db.State.users.FirstOrDefault(u => u.username.ToLower() == uname);
                    if (found == null || !found.is_active || !DatabaseEngine.VerifyPassword(pass, found.password_hash))
                        throw new ApiException(401, "Login yoki parol noto'g'ri (yoki hisob faolsizlantirilgan).");

                    found.last_login_at = DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss");
                    _db.LogAuditUnsafe(found, "Tizimga kirdi", "Autentifikatsiya", found.username);
                    _db.SaveUnsafe();
                }

                string token = Guid.NewGuid().ToString("N");
                _sessions[token] = found.id;
                WriteJson(res, 200, new { token = token, bootstrap = _api.GetBootstrap(found) });
                return;
            }

            if (path == "/api/auth/logout" && method == "POST")
            {
                string auth = req.Headers["Authorization"];
                if (!string.IsNullOrEmpty(auth) && auth.StartsWith("Bearer "))
                {
                    int dummy;
                    _sessions.TryRemove(auth.Substring(7).Trim(), out dummy);
                }
                WriteJson(res, 200, new { ok = true });
                return;
            }

            // Authenticated endpoints
            var user = RequireAuth(req);

            if (path == "/api/bootstrap" && method == "GET")
            {
                WriteJson(res, 200, _api.GetBootstrap(user));
                return;
            }

            if (path == "/api/dashboard" && method == "GET")
            {
                RequirePerm(user, "dashboard", "view");
                WriteJson(res, 200, _api.GetDashboard());
                return;
            }

            // Products
            if (path == "/api/products" && method == "GET")
            {
                RequirePerm(user, "products", "view");
                WriteJson(res, 200, _api.GetProducts());
                return;
            }
            if (path == "/api/products" && method == "POST")
            {
                RequirePerm(user, "products", "create");
                WriteJson(res, 201, _api.SaveProduct(_db.DeserializeDict(ReadBody(req)), null, user));
                return;
            }
            if (path.StartsWith("/api/products/") && path.EndsWith("/history") && method == "GET")
            {
                RequirePerm(user, "products", "view");
                int id = ParseSegmentId(path, 3);
                WriteJson(res, 200, _api.GetProductHistory(id));
                return;
            }
            if (path.StartsWith("/api/products/") && path.EndsWith("/toggle") && method == "POST")
            {
                RequirePerm(user, "products", "edit");
                int id = ParseSegmentId(path, 3);
                WriteJson(res, 200, _api.ToggleProductActive(id, user));
                return;
            }
            if (path.StartsWith("/api/products/") && method == "PUT")
            {
                RequirePerm(user, "products", "edit");
                int id = ParseSegmentId(path, 3);
                WriteJson(res, 200, _api.SaveProduct(_db.DeserializeDict(ReadBody(req)), id, user));
                return;
            }

            // Warehouses & Inventory
            if (path == "/api/warehouses/overview" && method == "GET")
            {
                RequirePerm(user, "warehouses", "view");
                WriteJson(res, 200, _api.GetWarehousesOverview());
                return;
            }
            if (path == "/api/warehouses" && method == "POST")
            {
                RequirePerm(user, "warehouses", "create");
                WriteJson(res, 201, _api.CreateWarehouse(_db.DeserializeDict(ReadBody(req)), user));
                return;
            }
            if (path == "/api/warehouses/transfer" && method == "POST")
            {
                RequirePerm(user, "warehouses", "create");
                WriteJson(res, 200, _api.TransferStock(_db.DeserializeDict(ReadBody(req)), user));
                return;
            }
            if (path == "/api/inventory" && method == "POST")
            {
                RequirePerm(user, "warehouses", "create");
                WriteJson(res, 201, _api.CreateInventoryCheck(_db.DeserializeDict(ReadBody(req)), user));
                return;
            }

            // Purchases
            if (path == "/api/purchases" && method == "GET")
            {
                RequirePerm(user, "purchases", "view");
                WriteJson(res, 200, _api.GetPurchases());
                return;
            }
            if (path == "/api/purchases" && method == "POST")
            {
                RequirePerm(user, "purchases", "create");
                WriteJson(res, 201, _api.CreatePurchase(_db.DeserializeDict(ReadBody(req)), user));
                return;
            }
            if (path.StartsWith("/api/purchases/") && path.EndsWith("/cancel") && method == "POST")
            {
                RequirePerm(user, "purchases", "edit");
                int id = ParseSegmentId(path, 3);
                WriteJson(res, 200, _api.CancelPurchase(id, user));
                return;
            }

            // Sales & Returns
            if (path == "/api/sales" && method == "GET")
            {
                RequirePerm(user, "sales", "view");
                WriteJson(res, 200, _api.GetSalesAndReturns());
                return;
            }
            if (path == "/api/sales" && method == "POST")
            {
                RequirePerm(user, "sales", "create");
                WriteJson(res, 201, _api.CreateSale(_db.DeserializeDict(ReadBody(req)), user));
                return;
            }
            if (path == "/api/returns" && method == "POST")
            {
                RequirePerm(user, "sales", "create");
                WriteJson(res, 201, _api.CreateReturn(_db.DeserializeDict(ReadBody(req)), user));
                return;
            }

            // Customers
            if (path == "/api/customers" && method == "GET")
            {
                RequirePerm(user, "customers", "view");
                WriteJson(res, 200, _api.GetCustomers());
                return;
            }
            if (path == "/api/customers" && method == "POST")
            {
                RequirePerm(user, "customers", "create");
                WriteJson(res, 201, _api.SaveCustomer(_db.DeserializeDict(ReadBody(req)), null, user));
                return;
            }
            if (path.StartsWith("/api/customers/") && path.EndsWith("/pay") && method == "POST")
            {
                RequirePerm(user, "finance", "create");
                int id = ParseSegmentId(path, 3);
                WriteJson(res, 200, _api.PayCustomerDebt(id, _db.DeserializeDict(ReadBody(req)), user));
                return;
            }
            if (path.StartsWith("/api/customers/") && method == "PUT")
            {
                RequirePerm(user, "customers", "edit");
                int id = ParseSegmentId(path, 3);
                WriteJson(res, 200, _api.SaveCustomer(_db.DeserializeDict(ReadBody(req)), id, user));
                return;
            }

            // Suppliers
            if (path == "/api/suppliers" && method == "GET")
            {
                RequirePerm(user, "suppliers", "view");
                WriteJson(res, 200, _api.GetSuppliers());
                return;
            }
            if (path == "/api/suppliers" && method == "POST")
            {
                RequirePerm(user, "suppliers", "create");
                WriteJson(res, 201, _api.SaveSupplier(_db.DeserializeDict(ReadBody(req)), null, user));
                return;
            }
            if (path.StartsWith("/api/suppliers/") && path.EndsWith("/pay") && method == "POST")
            {
                RequirePerm(user, "finance", "create");
                int id = ParseSegmentId(path, 3);
                WriteJson(res, 200, _api.PaySupplierDebt(id, _db.DeserializeDict(ReadBody(req)), user));
                return;
            }
            if (path.StartsWith("/api/suppliers/") && method == "PUT")
            {
                RequirePerm(user, "suppliers", "edit");
                int id = ParseSegmentId(path, 3);
                WriteJson(res, 200, _api.SaveSupplier(_db.DeserializeDict(ReadBody(req)), id, user));
                return;
            }

            // Finance & Write-offs
            if (path == "/api/finance" && method == "GET")
            {
                RequirePerm(user, "finance", "view");
                WriteJson(res, 200, _api.GetFinanceOverview());
                return;
            }
            if (path == "/api/expenses" && method == "POST")
            {
                RequirePerm(user, "finance", "create");
                WriteJson(res, 201, _api.CreateExpense(_db.DeserializeDict(ReadBody(req)), user));
                return;
            }
            if (path == "/api/finance/transfer" && method == "POST")
            {
                RequirePerm(user, "finance", "create");
                WriteJson(res, 200, _api.TransferCashbox(_db.DeserializeDict(ReadBody(req)), user));
                return;
            }
            if (path == "/api/write-offs" && method == "GET")
            {
                RequirePerm(user, "write_offs", "view");
                WriteJson(res, 200, _api.GetWriteOffs());
                return;
            }
            if (path == "/api/write-offs" && method == "POST")
            {
                RequirePerm(user, "write_offs", "create");
                WriteJson(res, 201, _api.CreateWriteOff(_db.DeserializeDict(ReadBody(req)), user));
                return;
            }

            // Reports
            if (path == "/api/reports" && method == "GET")
            {
                RequirePerm(user, "reports", "view");
                string type = req.QueryString["type"] ?? "daily_sales";
                string from = req.QueryString["from"] ?? "";
                string to = req.QueryString["to"] ?? "";
                WriteJson(res, 200, _api.GetReport(type, from, to));
                return;
            }

            // Users, Permissions, Audit Logs
            if (path == "/api/users" && method == "GET")
            {
                RequirePerm(user, "users", "view");
                WriteJson(res, 200, _api.GetUsersAndRoles());
                return;
            }
            if (path == "/api/users" && method == "POST")
            {
                RequirePerm(user, "users", "create");
                WriteJson(res, 201, _api.SaveUser(_db.DeserializeDict(ReadBody(req)), null, user));
                return;
            }
            if (path.StartsWith("/api/users/") && method == "PUT")
            {
                RequirePerm(user, "users", "edit");
                int id = ParseSegmentId(path, 3);
                WriteJson(res, 200, _api.SaveUser(_db.DeserializeDict(ReadBody(req)), id, user));
                return;
            }
            if (path == "/api/roles/permissions" && method == "PUT")
            {
                RequirePerm(user, "users", "edit");
                WriteJson(res, 200, _api.UpdateRolePermissions(_db.DeserializeDict(ReadBody(req)), user));
                return;
            }
            if (path == "/api/audit-logs" && method == "GET")
            {
                RequirePerm(user, "users", "view");
                lock (_db.SyncRoot) { WriteJson(res, 200, _db.State.audit_logs.Take(150).ToList()); }
                return;
            }

            // Backup & Restore
            if (path == "/api/backup/list" && method == "GET")
            {
                RequirePerm(user, "backup", "view");
                WriteJson(res, 200, _db.ListBackups());
                return;
            }
            if (path == "/api/backup/create" && method == "POST")
            {
                RequirePerm(user, "backup", "create");
                string fn = _db.CreateBackup("manual", user);
                WriteJson(res, 201, new { file = fn });
                return;
            }
            if (path == "/api/backup/download" && method == "GET")
            {
                RequirePerm(user, "backup", "view");
                string name = req.QueryString["file"];
                string json = string.IsNullOrEmpty(name) ? _db.Serialize(_db.State) : File.ReadAllText(_db.GetBackupFilePath(name), Encoding.UTF8);
                byte[] bytes = Encoding.UTF8.GetBytes(json);
                res.StatusCode = 200;
                res.ContentType = "application/json; charset=utf-8";
                res.AddHeader("Content-Disposition", "attachment; filename=\"agrobaza_backup_" + DateTime.Now.ToString("yyyyMMdd") + ".json\"");
                res.ContentLength64 = bytes.Length;
                res.OutputStream.Write(bytes, 0, bytes.Length);
                res.Close();
                return;
            }
            if (path == "/api/backup/restore" && method == "POST")
            {
                RequirePerm(user, "backup", "create");
                var body = _db.DeserializeDict(ReadBody(req));
                string serverFile = Dto.Str(body, "file");
                string rawJson = Dto.Str(body, "json");
                if (!string.IsNullOrEmpty(serverFile))
                {
                    string text = File.ReadAllText(_db.GetBackupFilePath(serverFile), Encoding.UTF8);
                    _db.RestoreBackupFromJson(text, user, serverFile);
                }
                else if (!string.IsNullOrEmpty(rawJson))
                {
                    _db.RestoreBackupFromJson(rawJson, user, "Yuklangan JSON fayl");
                }
                else throw new ApiException(400, "Tiklash uchun zaxira fayli ko'rsatilmadi.");
                WriteJson(res, 200, new { ok = true });
                return;
            }

            throw new ApiException(404, "API manzili topilmadi: " + path);
        }

        private static int ParseSegmentId(string path, int index)
        {
            var segs = path.Split(new[] { '/' }, StringSplitOptions.RemoveEmptyEntries);
            int id;
            if (segs.Length <= index - 1 || !int.TryParse(segs[index - 1], out id))
                throw new ApiException(400, "Noto'g'ri ID parametri.");
            return id;
        }

        private static void WriteJson(HttpListenerResponse res, int status, object data)
        {
            string json = _db.Serialize(data);
            byte[] buf = Encoding.UTF8.GetBytes(json);
            res.StatusCode = status;
            res.ContentType = "application/json; charset=utf-8";
            res.ContentLength64 = buf.Length;
            res.OutputStream.Write(buf, 0, buf.Length);
            res.Close();
        }

        private static void ServeStatic(HttpListenerResponse res, string urlPath)
        {
            if (urlPath == "/" || string.IsNullOrEmpty(urlPath)) urlPath = "/index.html";
            string rel = urlPath.TrimStart('/').Replace('/', Path.DirectorySeparatorChar);
            string full = Path.GetFullPath(Path.Combine(_frontendDir, rel));

            if (!full.StartsWith(Path.GetFullPath(_frontendDir), StringComparison.OrdinalIgnoreCase) || !File.Exists(full))
            {
                full = Path.Combine(_frontendDir, "index.html");
            }

            if (!File.Exists(full))
            {
                res.StatusCode = 404;
                res.Close();
                return;
            }

            string ext = Path.GetExtension(full).ToLowerInvariant();
            string mime = "application/octet-stream";
            if (ext == ".html") mime = "text/html; charset=utf-8";
            else if (ext == ".css") mime = "text/css; charset=utf-8";
            else if (ext == ".js") mime = "application/javascript; charset=utf-8";
            else if (ext == ".svg") mime = "image/svg+xml";
            else if (ext == ".json") mime = "application/json; charset=utf-8";
            else if (ext == ".png") mime = "image/png";

            byte[] bytes = File.ReadAllBytes(full);
            res.StatusCode = 200;
            res.ContentType = mime;
            res.ContentLength64 = bytes.Length;
            res.OutputStream.Write(bytes, 0, bytes.Length);
            res.Close();
        }
    }
}
