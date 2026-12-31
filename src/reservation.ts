import { nameKey } from './room'

// A tab has one active seat. A browser can remember several seats for manual return.
const activeKey = 'mm:active'
const storageKey = (code: string, name: string) =>
  `mm:seat:${code.trim().toUpperCase()}:${nameKey(name)}`

type Reservation = { key: string; token: string }

function loadActive(): Reservation | undefined {
  try {
    const data = JSON.parse(sessionStorage.getItem(activeKey) ?? 'null')
    if (typeof data?.token === 'string' && typeof data.key === 'string') return data
  } catch {
    // Storage can be unavailable in a restricted browser.
  }
}

let active = loadActive()

export function activeToken() {
  return active?.token
}

export function savedToken(code: string, name: string) {
  try {
    return localStorage.getItem(storageKey(code, name)) ?? undefined
  } catch {
    return undefined
  }
}

export function remember(code: string, name: string, token: string) {
  active = { key: storageKey(code, name), token }
  try {
    sessionStorage.setItem(activeKey, JSON.stringify(active))
    localStorage.setItem(active.key, token)
  } catch {
    // The in-memory copy still handles network interruptions in this page.
  }
}

export function forget(replaced = false) {
  const previous = active
  active = undefined
  try {
    sessionStorage.removeItem(activeKey)
    if (!replaced && previous && localStorage.getItem(previous.key) === previous.token) {
      localStorage.removeItem(previous.key)
    }
  } catch {
    // Revocation is enforced by the server even if browser storage is disabled.
  }
}
