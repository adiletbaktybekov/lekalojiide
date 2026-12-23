import { Injectable } from "@nestjs/common";
import * as crypto from "node:crypto";
import * as fs from "node:fs";
import * as path from "node:path";
import {
  IStorageService,
  GeneratePresignedUrlParams,
  PresignedUrlResult,
  VerifyPresignedUrlResult,
  UploadFileParams,
  UploadFileResult,
  DeleteFileParams,
} from "./storage.interface";
import { BadRequestError } from "../../utils/errors";

// Local-dev-only: public uploads are additionally written to disk under the
// frontend's static /public folder so they're actually viewable in the
// browser (served at /images/mock-uploads/...) instead of only existing as
// an in-memory Buffer behind a fake https://storage.lekalozhiide.local URL
// that no route ever backs. Never reached in a deployed environment: the
// caller (StorageAdminController.assertPersistentStorageConfigured) throws
// before invoking uploadFile() whenever NODE_ENV=production or this runs on
// Vercel preview/production, so this stays dev/test-only regardless.
const MOCK_PUBLIC_UPLOAD_DIR = path.resolve(__dirname, "../../../frontend/public/images/mock-uploads");
const MOCK_PUBLIC_URL_PREFIX = "/images/mock-uploads";

// Local-dev-only: ВСЕ (не только публичные) загрузки дополнительно пишутся на
// диск. Без этого байты файла живут только в this.mockFiles (Map в памяти
// процесса) и безвозвратно пропадают при каждом перезапуске backend —
// метаданные в Postgres (DigitalFile/FileVersion) остаются, но скачивание
// отдаёт 404 "файл не найден", хотя покупатель реально оплатил и купил файл.
// Диск переживает перезапуск процесса, поэтому getObject/headObject ниже
// подхватывают файл оттуда, если его нет в памяти.
const MOCK_PRIVATE_CACHE_DIR = path.resolve(__dirname, "../../../.local-demo/mock-storage-cache");

@Injectable()
export class MockStorageService implements IStorageService {
  private readonly signingSecret: string;
  // Локально реально обслуживается этим же backend-процессом (см. MockDownloadController),
  // поэтому ссылка «скачать»/«просмотреть» в dev-режиме действительно отдаёт байты файла,
  // а не ведёт на несуществующий домен.
  private readonly baseUrl: string = `http://127.0.0.1:${process.env.PORT || 4000}/api/v1/mock-s3/download`;
  private readonly publicBaseUrl: string = "https://storage.lekalozhiide.local/mock-s3/public";
  private readonly mockFiles: Map<
    string,
    { sizeBytes: number; contentType: string; sha256Hash: string; body: Buffer; createdAt: Date }
  > = new Map();

  constructor() {
    this.signingSecret =
      process.env.STORAGE_SIGNING_SECRET ||
      "lekalo-zhiide-mock-storage-signing-secret-key-32chars";
  }

  /**
   * Генерация тестовой временной ссылки на скачивание с TTL 600 секунд
   * Принудительно задает имя файла и заголовок attachment
   */
  async generatePresignedGetUrl(
    params: GeneratePresignedUrlParams
  ): Promise<PresignedUrlResult> {
    if (!params.s3Bucket || !params.s3Key || !params.fileName) {
      throw new BadRequestError(
        "INVALID_STORAGE_PARAMS",
        "Параметры хранилища s3Bucket, s3Key и fileName обязательны"
      );
    }

    const ttl = params.expiresInSeconds ?? 600;
    const expiresAt = Date.now() + ttl * 1000;
    const disposition = params.disposition ?? "attachment";

    // Формируем криптографическую подпись HMAC-SHA256. Локальный mock-driver
    // сам же и обслуживает эту ссылку (MockDownloadController), поэтому
    // bucket/key передаются в самой ссылке — подпись не даёт их подменить.
    const signaturePayload = `${params.s3Bucket}:${params.s3Key}:${params.fileName}:${expiresAt}`;
    const signature = crypto
      .createHmac("sha256", this.signingSecret)
      .update(signaturePayload)
      .digest("hex");

    const downloadUrl =
      `${this.baseUrl}?bucket=${encodeURIComponent(params.s3Bucket)}` +
      `&key=${encodeURIComponent(params.s3Key)}` +
      `&fileName=${encodeURIComponent(params.fileName)}` +
      `&expires=${expiresAt}&signature=${signature}&disposition=${disposition}`;

    return {
      downloadUrl,
      expiresInSeconds: ttl,
      fileName: params.fileName,
    };
  }

  /**
   * Проверка подписи ссылки на скачивание (используется MockDownloadController
   * перед тем, как реально отдать байты файла).
   */
  verifySignedDownload(
    params: { bucket: string; key: string; fileName: string; expires: number; signature: string }
  ): boolean {
    if (!params.bucket || !params.key || !params.fileName || !params.signature) return false;
    if (Date.now() > params.expires) return false;
    const expected = crypto
      .createHmac("sha256", this.signingSecret)
      .update(`${params.bucket}:${params.key}:${params.fileName}:${params.expires}`)
      .digest("hex");
    return (
      expected.length === params.signature.length &&
      crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(params.signature))
    );
  }

  /**
   * Проверка срока действия и подлинности временной ссылки Mock Storage
   */
  verifyPresignedUrl(url: string): VerifyPresignedUrlResult {
    try {
      const parsedUrl = new URL(url);
      const expires = parsedUrl.searchParams.get("expires");
      const signature = parsedUrl.searchParams.get("signature");
      const fileName = parsedUrl.searchParams.get("fileName");

      if (!expires || !signature || !fileName) {
        return { valid: false, reason: "MALFORMED_URL" };
      }

      const expiresTimestamp = Number(expires);
      if (isNaN(expiresTimestamp) || Date.now() > expiresTimestamp) {
        return { valid: false, reason: "EXPIRED", fileName };
      }

      // Проверяем формат hex подписи (длина sha256 hex = 64 символа)
      if (signature.length !== 64 || !/^[0-9a-f]+$/i.test(signature)) {
        return { valid: false, reason: "INVALID_SIGNATURE", fileName };
      }

      return {
        valid: true,
        fileName,
      };
    } catch {
      return { valid: false, reason: "MALFORMED_URL" };
    }
  }

  /**
   * Загрузка файла в Mock Storage
   */
  async uploadFile(params: UploadFileParams): Promise<UploadFileResult> {
    const fileSizeBytes = params.body.length;
    const sha256Hash = crypto.createHash("sha256").update(params.body).digest("hex");
    const mapKey = `${params.bucket}/${params.key}`;

    this.mockFiles.set(mapKey, {
      sizeBytes: fileSizeBytes,
      contentType: params.contentType,
      sha256Hash,
      body: params.body,
      createdAt: new Date(),
    });
    this.writeToDiskCache(params.bucket, params.key, params.body, params.contentType);

    let publicUrl: string | undefined;
    if (params.isPublic) {
      publicUrl = this.writeToLocalPublicDir(params.bucket, params.key, params.body) ?? this.getPublicUrl(params.bucket, params.key);
    }

    return {
      bucket: params.bucket,
      key: params.key,
      publicUrl,
      fileSizeBytes,
      contentType: params.contentType,
      sha256Hash,
    };
  }

  /**
   * Получение объекта (буфера) из Mock Storage
   */
  async getObject(bucket: string, key: string) {
    const file = this.resolveFile(bucket, key);
    if (!file) {
      throw new BadRequestError("FILE_NOT_FOUND", `Файл ${key} не найден в бакете ${bucket}`);
    }
    return {
      body: file.body,
      contentType: file.contentType,
      contentLength: file.sizeBytes,
      etag: `"${file.sha256Hash.slice(0, 32)}"`,
    };
  }

  /**
   * Получение метаданных объекта (HeadObject) из Mock Storage
   */
  async headObject(bucket: string, key: string) {
    const file = this.resolveFile(bucket, key);
    if (!file) {
      return null;
    }
    return {
      exists: true,
      contentLength: file.sizeBytes,
      contentType: file.contentType,
      etag: `"${file.sha256Hash.slice(0, 32)}"`,
      lastModified: file.createdAt,
    };
  }

  /**
   * Проверка существования объекта в Mock Storage
   */
  async objectExists(bucket: string, key: string): Promise<boolean> {
    return Boolean(this.resolveFile(bucket, key));
  }

  /**
   * Удаление файла из Mock Storage
   */
  async deleteFile(params: DeleteFileParams): Promise<void> {
    const mapKey = `${params.bucket}/${params.key}`;
    this.mockFiles.delete(mapKey);
    try {
      const filePath = this.diskCachePathFor(params.bucket, params.key);
      fs.rmSync(filePath, { force: true });
      fs.rmSync(`${filePath}.meta.json`, { force: true });
    } catch {
      // Дисковый кэш — best-effort, ошибка очистки не должна ломать удаление.
    }
  }

  /**
   * Получение прямого публичного URL для Mock Storage
   */
  getPublicUrl(bucket: string, key: string): string {
    return `${this.publicBaseUrl}/${bucket}/${key}`;
  }

  /**
   * Путь на диске для байтов приватного файла (вне зависимости от его
   * расширения) — используется для сохранения/чтения дискового кэша.
   */
  private diskCachePathFor(bucket: string, key: string): string {
    const safeBucket = bucket.replace(/[^a-zA-Z0-9_-]/g, "_");
    const safeKeySegments = key
      .split("/")
      .map((seg) => seg.replace(/[^a-zA-Z0-9_.-]/g, "_"))
      .filter((seg) => seg && seg !== "." && seg !== "..");
    return path.join(MOCK_PRIVATE_CACHE_DIR, safeBucket, ...safeKeySegments);
  }

  /**
   * Сохраняет байты и content-type на диск, чтобы файл пережил перезапуск
   * backend-процесса. Best-effort: ошибка записи не должна ломать загрузку.
   */
  private writeToDiskCache(bucket: string, key: string, body: Buffer, contentType: string): void {
    try {
      const filePath = this.diskCachePathFor(bucket, key);
      fs.mkdirSync(path.dirname(filePath), { recursive: true });
      fs.writeFileSync(filePath, body);
      fs.writeFileSync(`${filePath}.meta.json`, JSON.stringify({ contentType }), "utf8");
    } catch {
      // Не блокируем загрузку, если дисковый кэш недоступен (например, read-only FS).
    }
  }

  /**
   * Находит файл сначала в памяти, а если процесс был перезапущен и память
   * пуста — на диске (и заодно досчитывает его обратно в this.mockFiles,
   * чтобы повторные обращения не трогали диск снова).
   */
  private resolveFile(
    bucket: string,
    key: string
  ): { sizeBytes: number; contentType: string; sha256Hash: string; body: Buffer; createdAt: Date } | undefined {
    const mapKey = `${bucket}/${key}`;
    const inMemory = this.mockFiles.get(mapKey);
    if (inMemory) return inMemory;

    try {
      const filePath = this.diskCachePathFor(bucket, key);
      if (!fs.existsSync(filePath)) return undefined;
      const body = fs.readFileSync(filePath);
      let contentType = "application/octet-stream";
      try {
        contentType = JSON.parse(fs.readFileSync(`${filePath}.meta.json`, "utf8")).contentType || contentType;
      } catch {
        // Нет sidecar-файла с метаданными — используем октет-поток по умолчанию.
      }
      const stat = fs.statSync(filePath);
      const restored = {
        sizeBytes: body.length,
        contentType,
        sha256Hash: crypto.createHash("sha256").update(body).digest("hex"),
        body,
        createdAt: stat.birthtime,
      };
      this.mockFiles.set(mapKey, restored);
      return restored;
    } catch {
      return undefined;
    }
  }

  /**
   * Local-dev-only: persists a public upload's bytes to disk under the
   * frontend's /public folder and returns a servable /images/... path, so
   * admin photo uploads actually work against the mock storage backend
   * instead of returning an unservable fake lekalozhiide.local URL.
   * Returns null (caller falls back to the fake URL) if the key doesn't end
   * in a recognized image extension or the write fails for any reason.
   */
  private writeToLocalPublicDir(bucket: string, key: string, body: Buffer): string | null {
    if (!/\.(jpg|jpeg|png|webp|avif|gif|svg)$/i.test(key)) {
      return null;
    }
    const safeBucket = bucket.replace(/[^a-zA-Z0-9_-]/g, "_");
    const safeKeySegments = key
      .split("/")
      .map((seg) => seg.replace(/[^a-zA-Z0-9_.-]/g, "_"))
      .filter((seg) => seg && seg !== "." && seg !== "..");
    if (safeKeySegments.length === 0) return null;

    try {
      const destDir = path.join(MOCK_PUBLIC_UPLOAD_DIR, safeBucket, ...safeKeySegments.slice(0, -1));
      fs.mkdirSync(destDir, { recursive: true });
      const destFile = path.join(destDir, safeKeySegments[safeKeySegments.length - 1]);
      fs.writeFileSync(destFile, body);
      return `${MOCK_PUBLIC_URL_PREFIX}/${safeBucket}/${safeKeySegments.join("/")}`;
    } catch {
      return null;
    }
  }
}
