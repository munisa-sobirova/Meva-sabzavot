using System;
using System.Collections.Generic;

namespace AgroBaza
{
    public class Role
    {
        public int id { get; set; }
        public string code { get; set; }
        public string name { get; set; }
        public string description { get; set; }
    }

    public class Permission
    {
        public int id { get; set; }
        public int role_id { get; set; }
        public string module_key { get; set; }
        public bool can_view { get; set; }
        public bool can_create { get; set; }
        public bool can_edit { get; set; }
        public bool can_delete { get; set; }
    }

    public class User
    {
        public int id { get; set; }
        public string full_name { get; set; }
        public string username { get; set; }
        public string password_hash { get; set; }
        public string phone { get; set; }
        public int role_id { get; set; }
        public bool is_active { get; set; }
        public string last_login_at { get; set; }
        public string created_at { get; set; }
    }

    public class Category
    {
        public int id { get; set; }
        public string name { get; set; }
        public string description { get; set; }
    }

    public class Unit
    {
        public int id { get; set; }
        public string code { get; set; }
        public string name { get; set; }
    }

    public class Product
    {
        public int id { get; set; }
        public string name { get; set; }
        public int category_id { get; set; }
        public string grade { get; set; }
        public int unit_id { get; set; }
        public string barcode { get; set; }
        public decimal purchase_price { get; set; }
        public decimal sale_price { get; set; }
        public decimal min_stock { get; set; }
        public string image_url { get; set; }
        public string note { get; set; }
        public bool is_active { get; set; }
        public string created_at { get; set; }
    }

    public class Warehouse
    {
        public int id { get; set; }
        public string name { get; set; }
        public string address { get; set; }
        public int responsible_user_id { get; set; }
        public bool is_active { get; set; }
        public string created_at { get; set; }
    }

    public class StockBatch
    {
        public int id { get; set; }
        public string batch_code { get; set; }
        public int product_id { get; set; }
        public int warehouse_id { get; set; }
        public int? purchase_id { get; set; }
        public decimal initial_qty { get; set; }
        public decimal remaining_qty { get; set; }
        public decimal cost_price { get; set; }
        public string received_at { get; set; }
    }

    public class StockMovement
    {
        public int id { get; set; }
        public string movement_type { get; set; } // KIRIM, SOTUV, KOCHIRISH, YOQOTISH, QAYTARISH, INVENTARIZATSIYA
        public string doc_number { get; set; }
        public int product_id { get; set; }
        public int warehouse_id { get; set; }
        public int? batch_id { get; set; }
        public decimal quantity_delta { get; set; }
        public decimal unit_cost { get; set; }
        public string reason { get; set; }
        public int user_id { get; set; }
        public string created_at { get; set; }
    }

    public class Purchase
    {
        public int id { get; set; }
        public string doc_number { get; set; }
        public string purchase_date { get; set; }
        public int supplier_id { get; set; }
        public int warehouse_id { get; set; }
        public int user_id { get; set; }
        public decimal subtotal { get; set; }
        public decimal discount { get; set; }
        public decimal transport_cost { get; set; }
        public decimal extra_cost { get; set; }
        public decimal total_amount { get; set; }
        public decimal paid_amount { get; set; }
        public decimal debt_amount { get; set; }
        public string status { get; set; } // TASDIQLANGAN, BEKOR_QILINGAN
        public string note { get; set; }
        public string created_at { get; set; }
    }

    public class PurchaseItem
    {
        public int id { get; set; }
        public int purchase_id { get; set; }
        public int product_id { get; set; }
        public decimal quantity { get; set; }
        public decimal unit_price { get; set; }
        public decimal line_total { get; set; }
    }

    public class Sale
    {
        public int id { get; set; }
        public string doc_number { get; set; }
        public string sale_date { get; set; }
        public int? customer_id { get; set; }
        public int warehouse_id { get; set; }
        public int user_id { get; set; }
        public decimal subtotal { get; set; }
        public decimal discount { get; set; }
        public decimal total_amount { get; set; }
        public decimal paid_amount { get; set; }
        public decimal debt_amount { get; set; }
        public decimal cogs_amount { get; set; }
        public decimal gross_profit { get; set; }
        public string payment_type { get; set; } // NAQD, KARTA, BANK, NASIYA, ARALASH
        public string status { get; set; }
        public string created_at { get; set; }
    }

    public class SaleItem
    {
        public int id { get; set; }
        public int sale_id { get; set; }
        public int product_id { get; set; }
        public decimal quantity { get; set; }
        public decimal sale_price { get; set; }
        public decimal cogs_total { get; set; }
        public decimal line_total { get; set; }
    }

    public class Customer
    {
        public int id { get; set; }
        public string name { get; set; }
        public string phone { get; set; }
        public string address { get; set; }
        public string inn { get; set; }
        public decimal total_bought { get; set; }
        public decimal total_paid { get; set; }
        public decimal debt_amount { get; set; }
        public string created_at { get; set; }
    }

    public class Supplier
    {
        public int id { get; set; }
        public string name { get; set; }
        public string phone { get; set; }
        public string address { get; set; }
        public string contact_person { get; set; }
        public decimal total_purchased { get; set; }
        public decimal total_paid { get; set; }
        public decimal debt_amount { get; set; }
        public string created_at { get; set; }
    }

    public class Cashbox
    {
        public int id { get; set; }
        public string name { get; set; }
        public string type { get; set; } // NAQD, KARTA, BANK
        public decimal balance { get; set; }
        public string created_at { get; set; }
    }

    public class Payment
    {
        public int id { get; set; }
        public string direction { get; set; } // KIRIM, CHIQIM, OTKAZMA
        public string entity_type { get; set; } // MIJOZ, YETKAZIB_BERUVCHI, XARAJAT, KASSA, SAVDO, XARID
        public int? entity_id { get; set; }
        public int cashbox_id { get; set; }
        public int? target_cashbox_id { get; set; }
        public decimal amount { get; set; }
        public string payment_method { get; set; }
        public string doc_ref { get; set; }
        public string note { get; set; }
        public int user_id { get; set; }
        public string paid_at { get; set; }
    }

    public class Expense
    {
        public int id { get; set; }
        public string category { get; set; }
        public decimal amount { get; set; }
        public int cashbox_id { get; set; }
        public string expense_date { get; set; }
        public string note { get; set; }
        public int user_id { get; set; }
        public string created_at { get; set; }
    }

    public class ReturnRecord
    {
        public int id { get; set; }
        public string doc_number { get; set; }
        public string return_type { get; set; } // MIJOZDAN, YETKAZIB_BERUVCHIGA
        public int? ref_doc_id { get; set; }
        public int product_id { get; set; }
        public int warehouse_id { get; set; }
        public decimal quantity { get; set; }
        public decimal unit_price { get; set; }
        public decimal total_amount { get; set; }
        public string reason { get; set; }
        public int user_id { get; set; }
        public string created_at { get; set; }
    }

    public class WriteOff
    {
        public int id { get; set; }
        public string doc_number { get; set; }
        public int product_id { get; set; }
        public int warehouse_id { get; set; }
        public decimal quantity { get; set; }
        public decimal loss_value { get; set; }
        public string reason_type { get; set; }
        public string note { get; set; }
        public int user_id { get; set; }
        public string created_at { get; set; }
    }

    public class InventoryCheck
    {
        public int id { get; set; }
        public string doc_number { get; set; }
        public int warehouse_id { get; set; }
        public int product_id { get; set; }
        public decimal system_qty { get; set; }
        public decimal actual_qty { get; set; }
        public decimal diff_qty { get; set; }
        public string note { get; set; }
        public int user_id { get; set; }
        public string checked_at { get; set; }
    }

    public class AuditLog
    {
        public int id { get; set; }
        public int? user_id { get; set; }
        public string user_name { get; set; }
        public string action { get; set; }
        public string module { get; set; }
        public string details { get; set; }
        public string created_at { get; set; }
    }

    public class DatabaseState
    {
        public int version { get; set; }
        public List<Role> roles { get; set; }
        public List<Permission> permissions { get; set; }
        public List<User> users { get; set; }
        public List<Category> categories { get; set; }
        public List<Unit> units { get; set; }
        public List<Product> products { get; set; }
        public List<Warehouse> warehouses { get; set; }
        public List<StockBatch> stock_batches { get; set; }
        public List<StockMovement> stock_movements { get; set; }
        public List<Purchase> purchases { get; set; }
        public List<PurchaseItem> purchase_items { get; set; }
        public List<Sale> sales { get; set; }
        public List<SaleItem> sale_items { get; set; }
        public List<Customer> customers { get; set; }
        public List<Supplier> suppliers { get; set; }
        public List<Cashbox> cashboxes { get; set; }
        public List<Payment> payments { get; set; }
        public List<Expense> expenses { get; set; }
        public List<ReturnRecord> returns { get; set; }
        public List<WriteOff> write_offs { get; set; }
        public List<InventoryCheck> inventory_checks { get; set; }
        public List<AuditLog> audit_logs { get; set; }

        public DatabaseState()
        {
            version = 1;
            roles = new List<Role>();
            permissions = new List<Permission>();
            users = new List<User>();
            categories = new List<Category>();
            units = new List<Unit>();
            products = new List<Product>();
            warehouses = new List<Warehouse>();
            stock_batches = new List<StockBatch>();
            stock_movements = new List<StockMovement>();
            purchases = new List<Purchase>();
            purchase_items = new List<PurchaseItem>();
            sales = new List<Sale>();
            sale_items = new List<SaleItem>();
            customers = new List<Customer>();
            suppliers = new List<Supplier>();
            cashboxes = new List<Cashbox>();
            payments = new List<Payment>();
            expenses = new List<Expense>();
            returns = new List<ReturnRecord>();
            write_offs = new List<WriteOff>();
            inventory_checks = new List<InventoryCheck>();
            audit_logs = new List<AuditLog>();
        }
    }
}
