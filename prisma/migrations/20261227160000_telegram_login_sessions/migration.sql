CREATE TABLE "telegram_login_sessions" (
  "id" UUID NOT NULL,
  "token" VARCHAR(64) NOT NULL,
  "status" VARCHAR(20) NOT NULL DEFAULT 'PENDING',
  "access_token" TEXT,
  "refresh_token" TEXT,
  "user_json" TEXT,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "expires_at" TIMESTAMPTZ NOT NULL,

  CONSTRAINT "telegram_login_sessions_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "telegram_login_sessions_token_key" ON "telegram_login_sessions"("token");
