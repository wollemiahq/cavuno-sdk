const HEX_BYTE = Array.from({ length: 256 }, (_, i) =>
  i.toString(16).padStart(2, '0'),
);

/** Encode a byte view as lowercase hexadecimal using a 256-entry lookup table. */
export function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 1) {
    out += HEX_BYTE[bytes[i]!]!;
  }
  return out;
}
