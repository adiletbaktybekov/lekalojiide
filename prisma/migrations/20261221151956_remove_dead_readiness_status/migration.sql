-- Удаление осиротевшего Product.readiness_status: дублировал isActive,
-- пересчитывался при каждой загрузке/верификации PDF, но его единственный
-- потребитель (старая страница /admin/products/[id]/files, "Purchase Guard")
-- был удалён ранее в этой же сессии. Вычисление статуса для матрицы полноты
-- (GET /api/v1/admin/storage/products/:productId) теперь выполняется "на лету"
-- в src/utils/product-readiness.ts без сохранения в БД.
ALTER TABLE "products" DROP COLUMN "readiness_status";
