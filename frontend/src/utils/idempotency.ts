const KEY_PREFIX = 'seatlock.idempotency.'

export function getIdempotencyKey(scope: string): string {
  const storageKey = `${KEY_PREFIX}${scope}`
  const existing = window.sessionStorage.getItem(storageKey)
  if (existing) return existing

  const generated = `${scope}-${crypto.randomUUID()}`
  window.sessionStorage.setItem(storageKey, generated)
  return generated
}

export function clearIdempotencyKey(scope: string): void {
  window.sessionStorage.removeItem(`${KEY_PREFIX}${scope}`)
}
