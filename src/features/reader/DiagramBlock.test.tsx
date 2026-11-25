// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { DiagramBlock, sanitizeSvg } from './DiagramBlock'
import type { Block } from '../../types'

const diagram = (overrides: Partial<Extract<Block, { type: 'diagram' }>> = {}): Extract<Block, { type: 'diagram' }> => ({
  type: 'diagram', caption: 'Stages of study', alt: 'A timeline with three study stages',
  template: 'timeline', items: [{ label: 'Read', text: 'Read the chapter' }, { label: 'Check', text: 'Answer the quiz' }],
  ...overrides,
})

describe('DiagramBlock', () => {
  afterEach(() => cleanup())
  it('renders structured templates with caption and alt text', () => {
    render(<DiagramBlock block={diagram()} />)
    expect(screen.getByRole('img', { name: /A timeline with three study stages/i })).toBeTruthy()
    expect(screen.getByText('Stages of study')).toBeTruthy()
    expect(screen.getByText('Read')).toBeTruthy()
    expect(screen.getByText('Check')).toBeTruthy()
  })

  it('renders an uploaded image with its alt text', () => {
    render(<DiagramBlock block={diagram({ template: undefined, imageUrl: '/images/diagram.png' })} />)
    const img = screen.getAllByRole('img').at(-1) as HTMLImageElement
    expect(img.getAttribute('src')).toBe('/images/diagram.png')
    expect(img.getAttribute('alt')).toContain('timeline')
  })

  it('sanitises SVG scripts and event handlers', () => {
    const dirty = '<svg onload="alert(1)"><script>alert(2)</script><rect onclick="x()" href="javascript:evil"/></svg>'
    const clean = sanitizeSvg(dirty)
    expect(clean).not.toContain('<script')
    expect(clean).not.toContain('onload')
    expect(clean).not.toContain('onclick')
    expect(clean).not.toContain('javascript:')
  })
})
