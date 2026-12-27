import { Module } from "@nestjs/common";
import { PrismaModule } from "../../lib/prisma.module";
import { ManualPaymentsModule } from "../manual-payments/manual-payments.module";
import { AuthModule } from "../auth/auth.module";
import { TelegramWebhookController } from "./telegram-webhook.controller";
import { TelegramWebhookService } from "./telegram-webhook.service";

@Module({
  imports: [PrismaModule, ManualPaymentsModule, AuthModule],
  controllers: [TelegramWebhookController],
  providers: [TelegramWebhookService],
})
export class TelegramModule {}
