const PASSPORT_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function createPassportCode() {
  const random = crypto.getRandomValues(new Uint8Array(12));
  const code = Array.from(random, (byte) => PASSPORT_ALPHABET[byte % PASSPORT_ALPHABET.length]).join('');
  return `FGL-${code}`;
}
