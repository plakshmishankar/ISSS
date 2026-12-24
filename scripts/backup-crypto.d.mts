import type { Buffer } from "node:buffer";
export function seal(bytes: Uint8Array, key: Uint8Array): Buffer;
export function open(bytes: Buffer, key: Uint8Array): Buffer;
