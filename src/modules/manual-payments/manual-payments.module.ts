import { Module } from "@nestjs/common";
import { PrismaModule } from "../../lib/prisma.module";
import { ManualPaymentsController } from "./manual-payments.controller";
import { ManualPaymentsService } from "./manual-payments.service";

@Module({
  imports: [PrismaModule],
  controllers: [ManualPaymentsController],
  providers: [ManualPaymentsService],
  exports: [ManualPaymentsService],
})
export class ManualPaymentsModule {}
