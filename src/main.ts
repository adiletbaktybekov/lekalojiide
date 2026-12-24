import { Controller, Get, Module } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";

@Controller()
class DiagController {
  @Get("health")
  health() {
    return { ok: true, diag: "express-bare-minimum" };
  }
}

@Module({ controllers: [DiagController] })
class DiagModule {}

async function bootstrap() {
  const app = await NestFactory.create(DiagModule);
  await app.listen(process.env.PORT ?? 3000);
}
bootstrap();
