import * as crypto from "node:crypto";

/**
 * Параметры scrypt (встроенный модуль Node.js, без нативных бинарных зависимостей —
 * argon2 заменён на scrypt, т.к. его нативный .node-бинарник несовместим между
 * средой сборки и средой выполнения serverless-функций Vercel, что приводило
 * к немедленному аварийному завершению процесса при старте).
 */
const SCRYPT_KEY_LENGTH = 64;
const SCRYPT_PARAMS = { N: 16384, r: 8, p: 1 }; // ~16 МБ памяти на хэш

function scryptAsync(password: string, salt: Buffer, keyLength: number, params: crypto.ScryptOptions): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, keyLength, params, (err, derivedKey) => {
      if (err) reject(err);
      else resolve(derivedKey as Buffer);
    });
  });
}

/**
 * Безопасное хэширование пароля с использованием scrypt.
 * Формат хранения: scrypt$N$r$p$соль(hex)$хэш(hex)
 */
export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16);
  const derivedKey = await scryptAsync(password, salt, SCRYPT_KEY_LENGTH, SCRYPT_PARAMS);
  return `scrypt$${SCRYPT_PARAMS.N}$${SCRYPT_PARAMS.r}$${SCRYPT_PARAMS.p}$${salt.toString("hex")}$${derivedKey.toString("hex")}`;
}

/**
 * Проверка соответствия пароля и хэша scrypt
 */
export async function verifyPassword(hash: string, password: string): Promise<boolean> {
  try {
    const parts = hash.split("$");
    if (parts.length !== 6 || parts[0] !== "scrypt") return false;
    const [, nStr, rStr, pStr, saltHex, keyHex] = parts;
    const salt = Buffer.from(saltHex, "hex");
    const expected = Buffer.from(keyHex, "hex");
    const derivedKey = await scryptAsync(password, salt, expected.length, {
      N: Number(nStr),
      r: Number(rStr),
      p: Number(pStr),
    });
    return expected.length === derivedKey.length && crypto.timingSafeEqual(expected, derivedKey);
  } catch {
    return false;
  }
}

/**
 * Генерация криптографически стойкого Refresh-токена высокой энтропии
 */
export function generateSecureToken(byteLength = 40): string {
  return crypto.randomBytes(byteLength).toString("hex");
}

/**
 * Вычисление криптографического хэша SHA-256 для безопасного хранения токенов в БД.
 * Исходный Refresh-токен никогда не сохраняется в открытом виде.
 */
export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}
