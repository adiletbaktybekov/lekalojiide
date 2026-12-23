import { Module } from "@nestjs/common";
import { PrismaModule } from "../../lib/prisma.module";
import { ManualPaymentsController } from "./manual-payments.controller";
import { ManualPaymentsService } from "./manual-payments.service";
import { OrdersModule } from "../orders/orders.module";

@Module({
  imports: [PrismaModule, OrdersModule],
  controllers: [ManualPaymentsController],
  providers: [ManualPaymentsService],
  exports: [ManualPaymentsService],
})
export class ManualPaymentsModule {}
