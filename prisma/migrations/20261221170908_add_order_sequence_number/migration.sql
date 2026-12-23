-- Простой сквозной номер заказа (LZ-000001, LZ-000002, ...) вместо
-- LZ-<год>-<случайный hex>. Существующие заказы получают номера по порядку
-- физических строк (не критично — это лишь backfill, важен порядок для
-- НОВЫХ заказов, которые Postgres назначает строго по возрастанию вставки).
ALTER TABLE "orders" ADD COLUMN "sequence_number" SERIAL NOT NULL;
CREATE UNIQUE INDEX "orders_sequence_number_key" ON "orders"("sequence_number");
