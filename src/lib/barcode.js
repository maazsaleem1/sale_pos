import crypto from "crypto";

/**
 * Short unique shop barcode for QR / scanner labels.
 * Format: POS + base36 timestamp slice + random (scannable ASCII).
 */
export function generateBarcode(prefix = "POS") {
  const time = Date.now().toString(36).toUpperCase();
  const rand = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `${prefix}${time}${rand}`.slice(0, 20);
}
