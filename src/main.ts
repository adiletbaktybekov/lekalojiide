import { Controller, Get, Module } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { FastifyAdapter, NestFastifyApplication } from "@nestjs/platform-fastify";

@Controller()
class DiagController {
  @Get("health")
  health() {
    return { ok: true, diag: "fastify-bare-minimum-standalone" };
  }
}

@Module({ controllers: [DiagController] })
class DiagModule {}

async function bootstrap() {
  const app = await NestFactory.create<NestFastifyApplication>(DiagModule, new FastifyAdapter());
  await app.listen(Number(process.env.PORT) || 3000, "0.0.0.0");
}
bootstrap();
