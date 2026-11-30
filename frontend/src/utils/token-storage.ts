import type { User } from '@/types/auth'

const TOKEN_KEY = 'seatlock.access-token'
const USER_KEY = 'seatlock.user'

function read(key: string): string | null {
  try {
    return window.sessionStorage.getItem(key)
  } catch {
    return null
  }
}

function write(key: string, value: string): void {
  try {
    window.sessionStorage.setItem(key, value)
  } catch {
    // Storage can be unavailable in hardened/private browser modes. The
    // in-memory authentication state still works for the current page.
  }
}

function remove(key: string): void {
  try {
    window.sessionStorage.removeItem(key)
  } catch {
    // Ignore unavailable storage.
  }
}

export const tokenStorage = {
  getToken(): string | null {
    return read(TOKEN_KEY)
  },

  getUser(): User | null {
    const raw = read(USER_KEY)
    if (!raw) return null

    try {
      return JSON.parse(raw) as User
    } catch {
      return null
    }
  },

  setSession(token: string, user: User): void {
    write(TOKEN_KEY, token)
    write(USER_KEY, JSON.stringify(user))
  },

  updateUser(user: User): void {
    write(USER_KEY, JSON.stringify(user))
  },

  clear(): void {
    remove(TOKEN_KEY)
    remove(USER_KEY)
  },
}
