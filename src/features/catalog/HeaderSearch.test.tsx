// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

vi.mock('../../lib/courses/useCourseCatalog', () => ({
  usePublicCourseCatalog: () => ({
    courses: [{
      id: 'c1', slug: 'interfaith-dialogue', title: 'Interfaith Dialogue', subtitle: 'A short course',
      category: 'Comparative Studies', level: 'Beginner', priceNGN: 0, instructor: 'CCTSRC', tags: [], outcomes: [], chapters: [], createdAt: '', popularity: 1,
    }],
    isLoading: false,
  }),
}))

import { HeaderSearch } from './HeaderSearch'

describe('HeaderSearch typeahead', () => {
  afterEach(() => cleanup())
  it('opens results for courses and programmes and supports escape', () => {
    render(<MemoryRouter><HeaderSearch /></MemoryRouter>)
    const input = screen.getByRole('combobox', { name: /search courses and programmes/i }) as HTMLInputElement
    expect(input.getAttribute('aria-expanded')).toBe('false')
    fireEvent.change(input, { target: { value: 'interfaith' } })
    expect(screen.getByRole('listbox')).toBeTruthy()
    expect(screen.getByText('Interfaith Dialogue')).toBeTruthy()
    expect(screen.getAllByRole('option')[0].getAttribute('aria-selected')).toBe('true')
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    fireEvent.keyDown(input, { key: 'Escape' })
    expect(screen.queryByRole('listbox')).toBeNull()
  })

  it('shows a no-matches message', () => {
    render(<MemoryRouter><HeaderSearch /></MemoryRouter>)
    const input = screen.getByRole('combobox')
    fireEvent.change(input, { target: { value: 'zzzznotfound' } })
    expect(screen.getByText(/no matches/i)).toBeTruthy()
  })
})
