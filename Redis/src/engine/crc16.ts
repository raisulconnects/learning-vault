/** CRC16/XMODEM, the exact function Redis Cluster uses to place keys. */
export function crc16(s: string) {
  let crc = 0
  for (const b of new TextEncoder().encode(s)) {
    crc ^= b << 8
    for (let i = 0; i < 8; i++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff
  }
  return crc
}

/** Only the part inside the first {...} is hashed, if there is a non-empty one. */
export function hashPart(key: string) {
  const a = key.indexOf('{')
  if (a < 0) return key
  const b = key.indexOf('}', a + 1)
  return b > a + 1 ? key.slice(a + 1, b) : key
}
export const slotOf = (key: string) => crc16(hashPart(key)) % 16384
