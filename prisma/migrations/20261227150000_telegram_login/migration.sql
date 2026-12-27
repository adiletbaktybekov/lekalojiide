-- Вход через Telegram вместо email/пароля.
-- email и password_hash больше не обязательны (учётная запись теперь
-- идентифицируется telegram_id); is_email_verified теряет смысл и удаляется.
-- customer_email на заказе тоже становится необязательным: чекаут больше
-- не запрашивает почту у покупателя.

ALTER TABLE "users"
  ADD COLUMN "telegram_id" BIGINT,
  ADD COLUMN "telegram_username" VARCHAR(64),
  ADD COLUMN "telegram_first_name" VARCHAR(100),
  ADD COLUMN "telegram_last_name" VARCHAR(100),
  ADD COLUMN "telegram_photo_url" VARCHAR(1000),
  ADD COLUMN "is_pending" BOOLEAN NOT NULL DEFAULT false;

CREATE UNIQUE INDEX "users_telegram_id_key" ON "users"("telegram_id");
CREATE UNIQUE INDEX "users_telegram_username_key" ON "users"("telegram_username");

ALTER TABLE "users"
  ALTER COLUMN "email" DROP NOT NULL,
  DROP COLUMN "is_email_verified";

ALTER TABLE "orders"
  ALTER COLUMN "customer_email" DROP NOT NULL;
