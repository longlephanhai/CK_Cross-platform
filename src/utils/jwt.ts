import { DecodedJwtUser } from '@/types/auth.types';

const BASE64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function decodeBase64UrlToUtf8(input: string): string {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const padding = normalized.length % 4;
  const padded = padding === 0 ? normalized : normalized + '='.repeat(4 - padding);

  const bytes: number[] = [];
  for (let i = 0; i < padded.length; i += 4) {
    const c1 = BASE64_CHARS.indexOf(padded[i]);
    const c2 = BASE64_CHARS.indexOf(padded[i + 1]);
    const c3 = padded[i + 2] === '=' ? -1 : BASE64_CHARS.indexOf(padded[i + 2]);
    const c4 = padded[i + 3] === '=' ? -1 : BASE64_CHARS.indexOf(padded[i + 3]);

    if (c1 === -1 || c2 === -1) break;

    bytes.push((c1 << 2) | (c2 >> 4));
    if (c3 !== -1) {
      bytes.push(((c2 & 15) << 4) | (c3 >> 2));
    }
    if (c4 !== -1) {
      bytes.push(((c3 & 3) << 6) | c4);
    }
  }

  return decodeURIComponent(
    bytes.map((b) => `%${b.toString(16).padStart(2, '0')}`).join(''),
  );
}

export function decodeJwtPayload(token: string): DecodedJwtUser | null {
  try {
    const parts = token.split('.');
    if (parts.length < 2) return null;
    const json = decodeBase64UrlToUtf8(parts[1]);
    return JSON.parse(json) as DecodedJwtUser;
  } catch {
    return null;
  }
}

export function isJwtExpired(decoded: DecodedJwtUser | null, skewSeconds = 15): boolean {
  if (!decoded?.exp) return false;
  const nowSeconds = Math.floor(Date.now() / 1000);
  return decoded.exp <= nowSeconds + skewSeconds;
}
