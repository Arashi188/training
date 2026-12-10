// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const mocks = vi.hoisted(() => ({
  signUp: vi.fn(),
  resend: vi.fn(),
  signIn: vi.fn(),
}))

vi.mock('../../lib/auth/AuthService', () => ({
  auth: {
    signUp: mocks.signUp,
    signIn: mocks.signIn,
    resendSignupConfirmation: mocks.resend,
    requestPasswordReset: vi.fn(),
    resetPassword: vi.fn(),
  },
}))

vi.mock('../../store/useLmsStore', () => ({
  useLmsStore: (sel: any) => sel({ refreshAfterAuth: vi.fn(), loginWithDemo: vi.fn() }),
}))

vi.mock('../../lib/auth/seedDemo', () => ({
  ensureDemoAccount: vi.fn(() => Promise.resolve(null)),
}))

import { SignupPage } from './AuthPages'

const EMAIL_TYPO = 'learner@gmial.com'
const EMAIL_FIXED = 'learner@gmail.com'

function fillForm(email: string) {
  fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'Ada Learner' } })
  fireEvent.change(screen.getByTestId('signup-email'), { target: { value: email } })
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Password1!' } })
  fireEvent.click(screen.getByRole('checkbox'))
}

function submitForm() {
  fireEvent.click(screen.getByRole('button', { name: /create account/i }))
}

function renderSignup() {
  return render(
    <MemoryRouter initialEntries={['/signup']}>
      <SignupPage />
    </MemoryRouter>,
  )
}

beforeEach(() => {
  mocks.signUp.mockReset()
  mocks.resend.mockReset()
})

afterEach(() => cleanup())

describe('signup email typo detection', () => {
  it('offers a one-click suggestion for a common provider typo', () => {
    renderSignup()
    fireEvent.change(screen.getByTestId('signup-email'), { target: { value: EMAIL_TYPO } })
    const suggestion = screen.getByTestId('signup-email-suggestion')
    expect(suggestion.textContent).toContain('Did you mean')
    expect(suggestion.textContent).toContain(EMAIL_FIXED)
    expect(screen.getByTestId('signup-use-suggestion')).toBeTruthy()
    expect(screen.getByTestId('signup-keep-email')).toBeTruthy()
    expect(screen.getByTestId('signup-email').getAttribute('aria-invalid')).toBe('true')
  })

  it('applies the suggestion to the email field', () => {
    renderSignup()
    fireEvent.change(screen.getByTestId('signup-email'), { target: { value: EMAIL_TYPO } })
    fireEvent.click(screen.getByTestId('signup-use-suggestion'))
    expect((screen.getByTestId('signup-email') as HTMLInputElement).value).toBe(EMAIL_FIXED)
    expect(screen.queryByTestId('signup-email-suggestion')).toBeNull()
  })

  it('blocks submit once so the suggestion can be reviewed', () => {
    renderSignup()
    fillForm(EMAIL_TYPO)
    submitForm()
    expect(mocks.signUp).not.toHaveBeenCalled()
    expect(screen.getByTestId('signup-email-suggestion')).toBeTruthy()
  })

  it('still allows an intentional address once the user confirms it', async () => {
    mocks.signUp.mockResolvedValue({ ok: true, needsEmailConfirmation: true, email: EMAIL_TYPO })
    renderSignup()
    fillForm(EMAIL_TYPO)
    fireEvent.click(screen.getByTestId('signup-keep-email'))
    expect(screen.queryByTestId('signup-email-suggestion')).toBeNull()
    submitForm()
    await waitFor(() => expect(mocks.signUp).toHaveBeenCalledTimes(1))
    expect(mocks.signUp.mock.calls[0][0].email).toBe(EMAIL_TYPO)
    expect(await screen.findByTestId('signup-confirm-card')).toBeTruthy()
  })

  it('never suggests anything for a valid or custom domain', () => {
    renderSignup()
    for (const email of ['learner@gmail.com', 'staff@cctsrc.org', 'hello@example.co.uk']) {
      fireEvent.change(screen.getByTestId('signup-email'), { target: { value: email } })
      expect(screen.queryByTestId('signup-email-suggestion')).toBeNull()
    }
  })

  it('re-raises the suggestion if the user edits the address again', () => {
    renderSignup()
    fireEvent.change(screen.getByTestId('signup-email'), { target: { value: EMAIL_TYPO } })
    fireEvent.click(screen.getByTestId('signup-keep-email'))
    expect(screen.queryByTestId('signup-email-suggestion')).toBeNull()
    fireEvent.change(screen.getByTestId('signup-email'), { target: { value: 'learner@gamil.com' } })
    expect(screen.getByTestId('signup-email-suggestion')).toBeTruthy()
  })
})

describe('signup "Check your email" confirmation view', () => {
  async function confirm(email: string) {
    mocks.signUp.mockResolvedValue({ ok: true, needsEmailConfirmation: true, email })
    renderSignup()
    fillForm(email)
    submitForm()
    return await screen.findByTestId('signup-confirm-card')
  }

  it('keeps the confirmation-link flow and shows the submitted address', async () => {
    await confirm('learner@yahoo.com')
    expect(screen.getByText('Check your email')).toBeTruthy()
    expect(screen.getByTestId('signup-confirm-email').textContent).toBe('learner@yahoo.com')
    expect(screen.getByTestId('signup-go-signin').getAttribute('href')).toBe('/login')
    expect(screen.getByTestId('signup-resend')).toBeTruthy()
    // Entrance animation class is present (neutralised under reduced motion).
    expect(screen.getByTestId('signup-confirm-card').className).toContain('cct-card-in')
  })

  it('shows a neutral inbox cue for non-Gmail providers', async () => {
    await confirm('learner@yahoo.com')
    expect(screen.getByTestId('signup-inbox-cue')).toBeTruthy()
    expect(screen.queryByTestId('signup-gmail-cue')).toBeNull()
    expect(screen.queryByTestId('signup-gmail-link')).toBeNull()
    const cue = screen.getByTestId('signup-inbox-cue').textContent || ''
    expect(cue).toContain('Spam')
    expect(cue).toContain('Promotions')
  })

  it('shows a tailored Gmail cue for gmail.com addresses', async () => {
    await confirm('learner@gmail.com')
    expect(screen.getByTestId('signup-gmail-cue')).toBeTruthy()
    expect(screen.queryByTestId('signup-inbox-cue')).toBeNull()
    expect(screen.getByText('Check Gmail')).toBeTruthy()
    const cue = screen.getByTestId('signup-gmail-cue').textContent || ''
    expect(cue).toContain('Promotions')
    expect(cue).toContain('Spam')
    expect(screen.getByTestId('signup-gmail-link').getAttribute('href')).toBe('https://mail.google.com/')
  })

  it('treats googlemail.com as Gmail too', async () => {
    await confirm('learner@googlemail.com')
    expect(screen.getByTestId('signup-gmail-cue')).toBeTruthy()
    expect(screen.queryByTestId('signup-inbox-cue')).toBeNull()
  })

  it('returns to the form with the address preserved when editing the email', async () => {
    await confirm(EMAIL_FIXED)
    fireEvent.click(screen.getByTestId('signup-edit-email'))
    expect(screen.getByTestId('signup-form')).toBeTruthy()
    expect((screen.getByTestId('signup-email') as HTMLInputElement).value).toBe(EMAIL_FIXED)
    await waitFor(() => expect(document.activeElement).toBe(screen.getByTestId('signup-email')))
  })

  it('resends with success feedback and a cooldown on the button', async () => {
    mocks.resend.mockResolvedValue({ ok: true })
    await confirm('learner@gmail.com')
    fireEvent.click(screen.getByTestId('signup-resend'))
    expect(await screen.findByTestId('signup-resent')).toBeTruthy()
    await waitFor(() => {
      expect(screen.getByTestId('signup-resend').textContent).toContain('Resend again in')
    })
    expect((screen.getByTestId('signup-resend') as HTMLButtonElement).disabled).toBe(true)
    expect(mocks.resend).toHaveBeenCalledWith('learner@gmail.com')
  })

  it('surfaces a resend failure without entering the cooldown', async () => {
    mocks.resend.mockResolvedValue({ ok: false, error: 'Something went wrong. Please try again.' })
    await confirm('learner@yahoo.com')
    fireEvent.click(screen.getByTestId('signup-resend'))
    expect(await screen.findByTestId('signup-resend-error')).toBeTruthy()
    expect((screen.getByTestId('signup-resend') as HTMLButtonElement).disabled).toBe(false)
    expect(screen.getByTestId('signup-resend').textContent).toContain('Resend confirmation email')
  })
})

describe('signup confirmation styles', () => {
  it('defines the confirmation animations and a reduced-motion escape hatch', () => {
    const themes = readFileSync(resolve(__dirname, '../../styles/themes.css'), 'utf8')
    const index = readFileSync(resolve(__dirname, '../../index.css'), 'utf8')
    for (const key of ['cct-card-in', 'cct-mail-letter', 'cct-ring-pulse', 'cct-soft-in']) {
      expect(themes).toContain(`@keyframes ${key}`)
    }
    // Both stylesheets must keep the global reduced-motion neutralisation so
    // the confirmation card degrades to a static view.
    expect(themes).toContain('prefers-reduced-motion: reduce')
    expect(index).toContain('prefers-reduced-motion: reduce')
  })
})
