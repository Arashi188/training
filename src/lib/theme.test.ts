// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { applyTheme, THEMES } from './theme'

describe('theme system', () => {
  it('applies a preset to the root element', () => {
    const theme = applyTheme()
    expect(THEMES).toContain(theme)
    expect(document.documentElement.dataset.theme).toBe(theme)
  })

  it('uses only the three declared presets', () => {
    expect([...THEMES]).toEqual(['scholar', 'modern', 'warm'])
  })
})
