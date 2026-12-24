import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { Buffer } from "node:buffer";

// Standard authenticated encryption. Keep the 32-byte random key in a separate vault.
export function seal(bytes, key) {
  if (key.length !== 32) throw new Error("A 32-byte backup key is required");
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  return Buffer.concat([
    Buffer.from("ISSS1"),
    iv,
    cipher.update(bytes),
    cipher.final(),
    cipher.getAuthTag(),
  ]);
}
export function open(bytes, key) {
  if (
    key.length !== 32 ||
    bytes.length < 33 ||
    bytes.subarray(0, 5).toString() !== "ISSS1"
  )
    throw new Error("Invalid encrypted backup");
  const cipher = createDecipheriv("aes-256-gcm", key, bytes.subarray(5, 17));
  cipher.setAuthTag(bytes.subarray(-16));
  return Buffer.concat([
    cipher.update(bytes.subarray(17, -16)),
    cipher.final(),
  ]);
}
