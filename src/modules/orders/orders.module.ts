import { Module } from "@nestjs/common";
import { OrdersController } from "./orders.controller";
import { OrdersAdminController } from "./orders-admin.controller";
import { OrdersService } from "./orders.service";
import { OrderAdminActionsService } from "./order-admin-actions.service";
import { PrismaModule } from "../../lib/prisma.module";
import { PaymentsModule } from "../payments/payments.module";
import { StorageModule } from "../storage/storage.module";

@Module({
  imports: [PrismaModule, PaymentsModule, StorageModule],
  controllers: [OrdersController, OrdersAdminController],
  providers: [OrdersService, OrderAdminActionsService],
  exports: [OrdersService],
})
export class OrdersModule {}
