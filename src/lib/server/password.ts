import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

// OWASP's scrypt settings for a 32 MB budget. Stored with each hash, so they can be raised later.
const N = 2 ** 15, R = 8, P = 3, LEN = 32;
const derive = (password: string, salt: Buffer, n: number, r: number, p: number) =>
  new Promise<Buffer>((ok, no) => scrypt(password.normalize("NFKC"), salt, LEN, { N: n, r, p, maxmem: 256 * n * r }, (e, k) => (e ? no(e) : ok(k))));

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  return ["scrypt", N, R, P, salt.toString("base64url"), (await derive(password, salt, N, R, P)).toString("base64url")].join("$");
}
export async function checkPassword(password: string, stored: string) {
  const [kind, n, r, p, salt, key] = stored.split("$");
  if (kind !== "scrypt" || !key) return false;
  const want = Buffer.from(key, "base64url");
  const got = await derive(password, Buffer.from(salt, "base64url"), Number(n), Number(r), Number(p));
  return want.length === got.length && timingSafeEqual(want, got);
}

const COMMON = new Set(["password", "password1", "password123", "12345678", "123456789", "1234567890", "qwertyuiop", "qwerty123", "11111111", "iloveyou", "diablo123", "diabloiv", "sunshine", "princess", "football", "baseball", "abc12345", "letmein1"]);
/** A reason to refuse the password, or null. */
export function weakPassword(password: string, username: string) {
  const p = password.toLowerCase();
  if (password.length < 8) return "Use at least 8 characters for the password.";
  if (COMMON.has(p) || /^(.)\1+$/.test(p)) return "That password is too easy to guess. Pick another.";
  if (p === username.toLowerCase()) return "The password can't be the same as the username.";
  return null;
}
