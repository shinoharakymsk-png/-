import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'

function scryptAsync(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    import('node:crypto').then(({ scrypt }) => {
      scrypt(password, salt, 64, { N: 16_384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, (error, key) => {
        if (error) reject(error)
        else resolve(key as Buffer)
      })
    }).catch(reject)
  })
}

export function normalizeUsername(input: string): string {
  return input.normalize('NFKC').trim().toLocaleLowerCase('ja-JP')
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16)
  const derived = await scryptAsync(password, salt)
  return `scrypt$16384$${salt.toString('hex')}$${derived.toString('hex')}`
}

export async function verifyPassword(password: string, encoded: string): Promise<boolean> {
  const [algorithm, workFactor, saltHex, expectedHex] = encoded.split('$')
  if (algorithm !== 'scrypt' || workFactor !== '16384' || !saltHex || !expectedHex) return false
  try {
    const expected = Buffer.from(expectedHex, 'hex')
    const actual = await scryptAsync(password, Buffer.from(saltHex, 'hex'))
    return expected.length === actual.length && timingSafeEqual(expected, actual)
  } catch {
    return false
  }
}

export function hashSessionToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}
