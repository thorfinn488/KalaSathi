-- V4 Security and Performance Hardening: missing query indexes & order history preservation

CREATE INDEX IF NOT EXISTS idx_orders_product_id
    ON orders(product_id);

CREATE INDEX IF NOT EXISTS idx_products_created_at
    ON products(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_opportunities_created_at
    ON opportunities(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_users_role_created_at
    ON users(role, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_product_media_product_type_created
    ON product_media(product_id, media_type, created_at DESC);

-- Preserve financial/order history if an artisan deletes a product
ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_product_id_fkey;
ALTER TABLE orders
    ADD CONSTRAINT orders_product_id_fkey
    FOREIGN KEY (product_id) REFERENCES products(product_id) ON DELETE SET NULL;
