import {
  cycleTheme,
  storeTheme,
  themeLabel,
} from '../lib/theme'
import { useIsDark } from './useIsDark'

export function useTheme() {
  const isDark = useIsDark()
  const preference = isDark ? 'dark' : 'light'

  return {
    preference,
    isDark,
    label: themeLabel(preference),
    toggle: (from?: { x: number; y: number }) => storeTheme(cycleTheme(preference), from),
  }
}
