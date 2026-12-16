/* Circle codes: 4 characters from an alphabet without look-alikes (no I, L, O, 0, 1), so a code read
   aloud or copied from a phone screen is never ambiguous. 31^4 ≈ 923,000 codes. */

export const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const CODE_LENGTH = 4;
const CODE_RE = new RegExp(`^[${CODE_ALPHABET}]{${CODE_LENGTH}}$`);

export function isCode(s) {
  return typeof s === 'string' && CODE_RE.test(s);
}

function cryptoBytes(n) {
  return crypto.getRandomValues(new Uint8Array(n));
}

/* A random code. Bytes of 248 and above are thrown away (248 = 8 × 31), so every character is equally
   likely. `bytes(n)` returns n random bytes; tests pass their own. */
export function randomCode(bytes = cryptoBytes) {
  const limit = 256 - (256 % CODE_ALPHABET.length);
  let code = '';
  while (code.length < CODE_LENGTH) {
    for (const b of bytes(CODE_LENGTH * 2)) {
      if (b < limit) code += CODE_ALPHABET[b % CODE_ALPHABET.length];
      if (code.length === CODE_LENGTH) break;
    }
  }
  return code;
}

/* An id for one session (16 hex characters). getRandomValues, not randomUUID: the latter needs https,
   and phones on the LAN open the dev server over plain http. */
export function randomId(bytes = (n) => crypto.getRandomValues(new Uint8Array(n))) {
  return Array.from(bytes(8), (b) => b.toString(16).padStart(2, '0')).join('');
}
