export type ThemePreference = 'light' | 'dark'

const STORAGE_KEY = 'theme'

export function getStoredTheme(): ThemePreference {
  // First visit: default to light (ignore OS preference); user can toggle.
  // Browsers that block site data throw here, and that used to blank the page.
  try {
    return localStorage.getItem(STORAGE_KEY) === 'dark' ? 'dark' : 'light'
  } catch {
    return 'light'
  }
}

export function applyTheme(preference: ThemePreference) {
  const root = document.documentElement
  root.setAttribute('data-theme', preference)
  root.style.colorScheme = preference

  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) {
    meta.setAttribute('content', preference === 'dark' ? '#141519' : '#fcfcfa')
  }
}

const loadScatter = () => import('../ink/scatter')
/** Fetch the grains while the pointer is still on its way to the switch. */
export const warmTheme = () => void loadScatter().catch(() => {})

/** Save the choice and show it. With a `from` point, the new theme spreads over
 *  the page from there, and the page comes apart into grains and back together
 *  as it passes (ink/scatter.ts). */
export function storeTheme(preference: ThemePreference, from?: { x: number; y: number }) {
  try {
    localStorage.setItem(STORAGE_KEY, preference)
  } catch {
    // storage is blocked: the choice lasts until the page is closed
  }
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const change = () => applyTheme(preference)
  if (!from || still) return change()
  loadScatter().then(({ scatter }) => scatter(from, change)).catch(change)
}

export function cycleTheme(current: ThemePreference): ThemePreference {
  return current === 'light' ? 'dark' : 'light'
}

export function resolveIsDark(): boolean {
  const attr = document.documentElement.getAttribute('data-theme')
  if (attr === 'dark') return true
  if (attr === 'light') return false
  return window.matchMedia('(prefers-color-scheme: dark)').matches
}

export function themeLabel(preference: ThemePreference): string {
  return preference === 'light' ? 'Switch to dark mode' : 'Switch to light mode'
}
