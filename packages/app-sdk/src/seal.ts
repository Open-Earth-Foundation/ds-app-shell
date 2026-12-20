import { createHash } from 'node:crypto';
import { EncryptJWT, jwtDecrypt } from 'jose';

/**
 * Cookie values encrypted and authenticated with AES-256-GCM (JWE, dir), so
 * tokens never reach the browser readable and can't be altered there.
 */
function keyFrom(secret: string): Uint8Array {
  return new Uint8Array(createHash('sha256').update(secret).digest());
}

export async function seal(payload: Record<string, unknown>, secret: string, maxAgeSeconds: number): Promise<string> {
  return new EncryptJWT(payload)
    .setProtectedHeader({ alg: 'dir', enc: 'A256GCM' })
    .setIssuedAt()
    .setExpirationTime(`${maxAgeSeconds}s`)
    .encrypt(keyFrom(secret));
}

export async function unseal<T>(value: string | undefined, secret: string): Promise<T | null> {
  if (!value) return null;
  try {
    const { payload } = await jwtDecrypt(value, keyFrom(secret), { clockTolerance: 5 });
    return payload as T;
  } catch {
    return null;
  }
}
