import { Controller, Get, Query, Res } from "@nestjs/common";
import type { FastifyReply } from "fastify";
import { MockStorageService } from "./mock-storage.service";

/**
 * Только для локальной разработки (STORAGE_DRIVER=mock): раздаёт байты файла
 * по подписанной ссылке, которую генерирует MockStorageService.generatePresignedGetUrl.
 * В реальном окружении (R2/S3) эти ссылки ведут напрямую к облачному провайдеру —
 * этот контроллер там не задействован.
 */
@Controller("mock-s3")
export class MockDownloadController {
  constructor(private readonly mockStorage: MockStorageService) {}

  @Get("download")
  async download(
    @Query("bucket") bucket: string | undefined,
    @Query("key") key: string | undefined,
    @Query("fileName") fileName: string | undefined,
    @Query("expires") expires: string | undefined,
    @Query("signature") signature: string | undefined,
    @Query("disposition") disposition: string | undefined,
    @Res() reply: FastifyReply
  ) {
    const expiresNum = Number(expires);
    const valid =
      bucket &&
      key &&
      fileName &&
      signature &&
      Number.isFinite(expiresNum) &&
      this.mockStorage.verifySignedDownload({ bucket, key, fileName, expires: expiresNum, signature });

    if (!valid) {
      reply.code(403).send("Ссылка недействительна или истёк срок её действия");
      return;
    }

    try {
      const object = await this.mockStorage.getObject(bucket!, key!);
      const safeDisposition = disposition === "inline" ? "inline" : "attachment";
      reply
        .header("Content-Type", object.contentType || "application/octet-stream")
        .header("Content-Disposition", `${safeDisposition}; filename="${encodeURIComponent(fileName!)}"`)
        .header("Cache-Control", "private, no-store, max-age=0")
        .send(object.body);
    } catch {
      reply.code(404).send("Файл не найден (локальное mock-хранилище хранит файлы только в памяти процесса и теряет их при перезапуске)");
    }
  }
}
