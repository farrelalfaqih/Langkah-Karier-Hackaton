import argon2 from 'argon2'

export async function hashPassword(password: string): Promise<string> {
  if (password.length < 8) {
    throw new Error('Password minimal 8 karakter.')
  }

  return argon2.hash(password, {
    type: argon2.argon2id,
  })
}

export async function verifyPassword(
  password: string,
  passwordHash: string,
): Promise<boolean> {
  if (!password || !passwordHash) {
    return false
  }

  try {
    return await argon2.verify(passwordHash, password)
  } catch {
    return false
  }
}
