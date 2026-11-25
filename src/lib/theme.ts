import { isStagingLabel, demoMode } from './env'

export const THEMES = ['scholar', 'modern', 'warm'] as const
export type Theme = (typeof THEMES)[number]

/** Theme overrides (?theme=) are a staging/demo-only affordance. */
export const canOverrideTheme = isStagingLabel || demoMode

function configuredTheme(): Theme {
  const raw = String(import.meta.env.VITE_THEME ?? 'scholar').toLowerCase()
  return (THEMES as readonly string[]).includes(raw) ? (raw as Theme) : 'scholar'
}

/** Resolve the active theme once at startup and apply it to <html>. */
export function applyTheme(): Theme {
  let theme = configuredTheme()
  if (canOverrideTheme && typeof window !== 'undefined') {
    const override = new URLSearchParams(window.location.search).get('theme')
    if (override && (THEMES as readonly string[]).includes(override.toLowerCase())) {
      theme = override.toLowerCase() as Theme
    }
  }
  if (typeof document !== 'undefined') document.documentElement.dataset.theme = theme
  return theme
}

export function setTheme(theme: Theme) {
  if (!canOverrideTheme) return
  if ((THEMES as readonly string[]).includes(theme)) document.documentElement.dataset.theme = theme
}
