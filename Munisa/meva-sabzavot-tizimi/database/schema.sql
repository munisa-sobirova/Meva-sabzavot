-- ============================================================================
-- MEVA-SABZAVOT SAVDO VA OMBOR BOSHQARUV TIZIMI (AgroBaza)
-- Ma'lumotlar bazasi sxemasi (PostgreSQL 15+)
-- Texnik topshiriq 15-bo'lim asosida barcha 22 ta asosiy jadval
-- ============================================================================

-- 1. Rollar (roles)
CREATE TABLE roles (
    id SERIAL PRIMARY KEY,
    code VARCHAR(40) UNIQUE NOT NULL,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. Ruxsatlar (permissions)
CREATE TABLE permissions (
    id SERIAL PRIMARY KEY,
    role_id INTEGER NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    module_key VARCHAR(60) NOT NULL,
    can_view BOOLEAN DEFAULT FALSE,
    can_create BOOLEAN DEFAULT FALSE,
    can_edit BOOLEAN DEFAULT FALSE,
    can_delete BOOLEAN DEFAULT FALSE,
    UNIQUE(role_id, module_key)
);

-- 3. Foydalanuvchilar (users)
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    full_name VARCHAR(150) NOT NULL,
    username VARCHAR(60) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    phone VARCHAR(30),
    role_id INTEGER NOT NULL REFERENCES roles(id),
    is_active BOOLEAN DEFAULT TRUE,
    last_login_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 4. Kategoriyalar (categories)
CREATE TABLE categories (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) UNIQUE NOT NULL,
    description TEXT
);

-- 5. O'lchov birliklari (units)
CREATE TABLE units (
    id SERIAL PRIMARY KEY,
    code VARCHAR(20) UNIQUE NOT NULL,
    name VARCHAR(50) NOT NULL
);

-- 6. Mahsulotlar (products)
CREATE TABLE products (
    id SERIAL PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    category_id INTEGER NOT NULL REFERENCES categories(id),
    grade VARCHAR(50) DEFAULT 'Oliy nav',
    unit_id INTEGER NOT NULL REFERENCES units(id),
    barcode VARCHAR(64) UNIQUE,
    purchase_price NUMERIC(14, 2) NOT NULL DEFAULT 0,
    sale_price NUMERIC(14, 2) NOT NULL DEFAULT 0,
    min_stock NUMERIC(12, 3) NOT NULL DEFAULT 50,
    image_url TEXT,
    note TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 7. Omborlar (warehouses)
CREATE TABLE warehouses (
    id SERIAL PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    address VARCHAR(255),
    responsible_user_id INTEGER REFERENCES users(id),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 8. Yetkazib beruvchilar (suppliers)
CREATE TABLE suppliers (
    id SERIAL PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    phone VARCHAR(30),
    address VARCHAR(255),
    contact_person VARCHAR(120),
    total_purchased NUMERIC(16, 2) DEFAULT 0,
    total_paid NUMERIC(16, 2) DEFAULT 0,
    debt_amount NUMERIC(16, 2) DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 9. Mijozlar (customers)
CREATE TABLE customers (
    id SERIAL PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    phone VARCHAR(30),
    address VARCHAR(255),
    inn VARCHAR(30), -- STIR
    total_bought NUMERIC(16, 2) DEFAULT 0,
    total_paid NUMERIC(16, 2) DEFAULT 0,
    debt_amount NUMERIC(16, 2) DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 10. Kassalar (cashboxes)
CREATE TABLE cashboxes (
    id SERIAL PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    type VARCHAR(30) NOT NULL CHECK (type IN ('NAQD', 'KARTA', 'BANK')),
    balance NUMERIC(16, 2) NOT NULL DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 11. Xaridlar (purchases)
CREATE TABLE purchases (
    id SERIAL PRIMARY KEY,
    doc_number VARCHAR(50) UNIQUE NOT NULL,
    purchase_date DATE NOT NULL,
    supplier_id INTEGER NOT NULL REFERENCES suppliers(id),
    warehouse_id INTEGER NOT NULL REFERENCES warehouses(id),
    user_id INTEGER NOT NULL REFERENCES users(id),
    subtotal NUMERIC(16, 2) NOT NULL DEFAULT 0,
    discount NUMERIC(16, 2) NOT NULL DEFAULT 0,
    transport_cost NUMERIC(16, 2) NOT NULL DEFAULT 0,
    extra_cost NUMERIC(16, 2) NOT NULL DEFAULT 0,
    total_amount NUMERIC(16, 2) NOT NULL DEFAULT 0,
    paid_amount NUMERIC(16, 2) NOT NULL DEFAULT 0,
    debt_amount NUMERIC(16, 2) NOT NULL DEFAULT 0,
    status VARCHAR(20) NOT NULL CHECK (status IN ('TASDIQLANGAN', 'BEKOR_QILINGAN')),
    note TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 12. Xarid tarkibi (purchase_items)
CREATE TABLE purchase_items (
    id SERIAL PRIMARY KEY,
    purchase_id INTEGER NOT NULL REFERENCES purchases(id) ON DELETE CASCADE,
    product_id INTEGER NOT NULL REFERENCES products(id),
    quantity NUMERIC(12, 3) NOT NULL,
    unit_price NUMERIC(14, 2) NOT NULL,
    line_total NUMERIC(16, 2) NOT NULL
);

-- 13. Mahsulot partiyalari - FIFO hisobi uchun (stock_batches)
CREATE TABLE stock_batches (
    id SERIAL PRIMARY KEY,
    batch_code VARCHAR(50) UNIQUE NOT NULL,
    product_id INTEGER NOT NULL REFERENCES products(id),
    warehouse_id INTEGER NOT NULL REFERENCES warehouses(id),
    purchase_id INTEGER REFERENCES purchases(id),
    initial_qty NUMERIC(12, 3) NOT NULL,
    remaining_qty NUMERIC(12, 3) NOT NULL,
    cost_price NUMERIC(14, 2) NOT NULL,
    received_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 14. Sotuvlar (sales)
CREATE TABLE sales (
    id SERIAL PRIMARY KEY,
    doc_number VARCHAR(50) UNIQUE NOT NULL,
    sale_date TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    customer_id INTEGER REFERENCES customers(id),
    warehouse_id INTEGER NOT NULL REFERENCES warehouses(id),
    user_id INTEGER NOT NULL REFERENCES users(id),
    subtotal NUMERIC(16, 2) NOT NULL DEFAULT 0,
    discount NUMERIC(16, 2) NOT NULL DEFAULT 0,
    total_amount NUMERIC(16, 2) NOT NULL DEFAULT 0,
    paid_amount NUMERIC(16, 2) NOT NULL DEFAULT 0,
    debt_amount NUMERIC(16, 2) NOT NULL DEFAULT 0,
    cogs_amount NUMERIC(16, 2) NOT NULL DEFAULT 0,
    gross_profit NUMERIC(16, 2) NOT NULL DEFAULT 0,
    payment_type VARCHAR(30) NOT NULL CHECK (payment_type IN ('NAQD', 'KARTA', 'BANK', 'NASIYA', 'ARALASH')),
    status VARCHAR(20) DEFAULT 'YAKUNLANGAN',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 15. Sotuv tarkibi (sale_items)
CREATE TABLE sale_items (
    id SERIAL PRIMARY KEY,
    sale_id INTEGER NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
    product_id INTEGER NOT NULL REFERENCES products(id),
    quantity NUMERIC(12, 3) NOT NULL,
    sale_price NUMERIC(14, 2) NOT NULL,
    cogs_total NUMERIC(16, 2) NOT NULL DEFAULT 0,
    line_total NUMERIC(16, 2) NOT NULL
);

-- 16. Ombor harakatlari (stock_movements)
CREATE TABLE stock_movements (
    id SERIAL PRIMARY KEY,
    movement_type VARCHAR(30) NOT NULL CHECK (movement_type IN ('KIRIM', 'SOTUV', 'KOCHIRISH', 'YOQOTISH', 'QAYTARISH', 'INVENTARIZATSIYA')),
    doc_number VARCHAR(50),
    product_id INTEGER NOT NULL REFERENCES products(id),
    warehouse_id INTEGER NOT NULL REFERENCES warehouses(id),
    batch_id INTEGER REFERENCES stock_batches(id),
    quantity_delta NUMERIC(12, 3) NOT NULL,
    unit_cost NUMERIC(14, 2) NOT NULL DEFAULT 0,
    reason TEXT,
    user_id INTEGER NOT NULL REFERENCES users(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 17. To'lovlar (payments)
CREATE TABLE payments (
    id SERIAL PRIMARY KEY,
    direction VARCHAR(20) NOT NULL CHECK (direction IN ('KIRIM', 'CHIQIM', 'OTKAZMA')),
    entity_type VARCHAR(30) NOT NULL CHECK (entity_type IN ('MIJOZ', 'YETKAZIB_BERUVCHI', 'XARAJAT', 'KASSA')),
    entity_id INTEGER,
    cashbox_id INTEGER NOT NULL REFERENCES cashboxes(id),
    target_cashbox_id INTEGER REFERENCES cashboxes(id),
    amount NUMERIC(16, 2) NOT NULL,
    payment_method VARCHAR(30) NOT NULL,
    doc_ref VARCHAR(60),
    note TEXT,
    user_id INTEGER NOT NULL REFERENCES users(id),
    paid_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 18. Xarajatlar (expenses)
CREATE TABLE expenses (
    id SERIAL PRIMARY KEY,
    category VARCHAR(60) NOT NULL CHECK (category IN ('Transport', 'Ijara', 'Ish haqi', 'Kommunal xizmatlar', 'Yuklash va tushirish', 'Boshqa xarajatlar')),
    amount NUMERIC(16, 2) NOT NULL,
    cashbox_id INTEGER NOT NULL REFERENCES cashboxes(id),
    expense_date DATE NOT NULL,
    note TEXT,
    user_id INTEGER NOT NULL REFERENCES users(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 19. Qaytarishlar (returns)
CREATE TABLE returns (
    id SERIAL PRIMARY KEY,
    doc_number VARCHAR(50) UNIQUE NOT NULL,
    return_type VARCHAR(30) NOT NULL CHECK (return_type IN ('MIJOZDAN', 'YETKAZIB_BERUVCHIGA')),
    ref_doc_id INTEGER,
    product_id INTEGER NOT NULL REFERENCES products(id),
    warehouse_id INTEGER NOT NULL REFERENCES warehouses(id),
    quantity NUMERIC(12, 3) NOT NULL,
    unit_price NUMERIC(14, 2) NOT NULL,
    total_amount NUMERIC(16, 2) NOT NULL,
    reason TEXT,
    user_id INTEGER NOT NULL REFERENCES users(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 20. Hisobdan chiqarish / Yo'qotishlar (write_offs)
CREATE TABLE write_offs (
    id SERIAL PRIMARY KEY,
    doc_number VARCHAR(50) UNIQUE NOT NULL,
    product_id INTEGER NOT NULL REFERENCES products(id),
    warehouse_id INTEGER NOT NULL REFERENCES warehouses(id),
    quantity NUMERIC(12, 3) NOT NULL,
    loss_value NUMERIC(16, 2) NOT NULL,
    reason_type VARCHAR(60) NOT NULL CHECK (reason_type IN ('Buzilgan mahsulot', 'Qurish (vazn kamayishi)', 'Saralashdagi yo‘qotish', 'Yaroqsiz mahsulot')),
    note TEXT,
    user_id INTEGER NOT NULL REFERENCES users(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 21. Inventarizatsiya (inventory_checks)
CREATE TABLE inventory_checks (
    id SERIAL PRIMARY KEY,
    doc_number VARCHAR(50) UNIQUE NOT NULL,
    warehouse_id INTEGER NOT NULL REFERENCES warehouses(id),
    product_id INTEGER NOT NULL REFERENCES products(id),
    system_qty NUMERIC(12, 3) NOT NULL,
    actual_qty NUMERIC(12, 3) NOT NULL,
    diff_qty NUMERIC(12, 3) NOT NULL,
    note TEXT,
    user_id INTEGER NOT NULL REFERENCES users(id),
    checked_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 22. Harakatlar tarixi (audit_logs)
CREATE TABLE audit_logs (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id),
    user_name VARCHAR(150),
    action VARCHAR(80) NOT NULL,
    module VARCHAR(60) NOT NULL,
    details TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_batches_fifo ON stock_batches(product_id, warehouse_id, received_at) WHERE remaining_qty > 0;
CREATE INDEX idx_movements_product ON stock_movements(product_id, created_at);
CREATE INDEX idx_sales_date ON sales(sale_date);
CREATE INDEX idx_purchases_date ON purchases(purchase_date);
