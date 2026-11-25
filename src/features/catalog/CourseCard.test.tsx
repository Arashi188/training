// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { CourseCard } from './CourseCard'
import type { Course } from '../../types'

const course: Course = {
  id: 'c1', slug: 'interfaith-dialogue', title: 'Interfaith Dialogue', subtitle: 'A reading-first short course',
  description: '', category: 'Comparative Studies', level: 'Beginner', priceNGN: 0, instructor: 'CCTSRC Faculty',
  tags: [], outcomes: [], estimatedHours: 2,
  chapters: [{ id: 'ch1', title: 'Foundations', lessons: [{ id: 'l1', title: 'Lesson one', isPreview: true, blocks: [{ type: 'paragraph', text: 'Hello world' }] }] }],
  createdAt: '', popularity: 1,
}

describe('CourseCard', () => {
  afterEach(() => cleanup())
  it('shows reading time, chapter count and syllabus action', () => {
    const onSyllabus = vi.fn()
    render(<MemoryRouter><CourseCard course={course} onSyllabus={onSyllabus} action={<button>Enroll</button>} /></MemoryRouter>)
    expect(screen.getByTestId('course-card')).toBeTruthy()
    expect(screen.getByText(/1 modules · 1 lessons/)).toBeTruthy()
    expect(screen.getByText(/min read/)).toBeTruthy()
    fireEvent.click(screen.getByTestId('view-syllabus'))
    expect(onSyllabus).toHaveBeenCalledWith(course)
  })
})
