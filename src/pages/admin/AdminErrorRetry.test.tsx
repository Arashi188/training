// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { AdminInboxPage } from './AdminInboxPage'
import { AdminContentPage } from './AdminContentPage'
import { AdminSettingsPage } from './AdminSettingsPage'

const refetchMessages = vi.fn()
const refetchAnnouncements = vi.fn()
const refetchNews = vi.fn()
const refetchSettings = vi.fn()

vi.mock('../../lib/admin/hooks', () => ({
  useMessages: () => ({ data: [], isLoading: false, isError: true, refetch: refetchMessages }),
  useSetMessageStatus: () => ({ mutate: vi.fn(), isError: false }),
  useDeleteMessage: () => ({ mutate: vi.fn(), isError: false }),
  useAnnouncements: () => ({ data: [], isLoading: false, isError: true, refetch: refetchAnnouncements }),
  useDeleteAnnouncement: () => ({ mutate: vi.fn() }),
  useSaveAnnouncement: () => ({ mutate: vi.fn(), isPending: false, isError: false }),
  useNews: () => ({ data: [], isLoading: false, isError: true, refetch: refetchNews }),
  useDeleteNews: () => ({ mutate: vi.fn() }),
  useSaveNews: () => ({ mutate: vi.fn(), isPending: false, isError: false }),
  useSettings: () => ({ data: null, isLoading: false, isError: true, refetch: refetchSettings }),
  useSaveSettings: () => ({ mutate: vi.fn(), isPending: false, isError: false }),
  usePronunciations: () => ({ data: [], isLoading: false, isError: false, refetch: vi.fn() }),
  useSavePronunciation: () => ({ mutate: vi.fn(), isPending: false, isError: false }),
  useDeletePronunciation: () => ({ mutate: vi.fn(), isPending: false, isError: false }),
}))

afterEach(() => { cleanup(); vi.clearAllMocks() })

describe('Admin error+retry states', () => {
  it('AdminInboxPage shows error and retries', () => {
    render(<AdminInboxPage />)
    expect(screen.getByText(/Could not load messages/i)).toBeTruthy()
    fireEvent.click(screen.getByText('Retry'))
    expect(refetchMessages).toHaveBeenCalled()
  })

  it('AdminContentPage shows announcement/news errors and retries', () => {
    render(<AdminContentPage />)
    expect(screen.getByText(/Could not load announcements/i)).toBeTruthy()
    const retryButtons = screen.getAllByText('Retry')
    fireEvent.click(retryButtons[0])
    expect(refetchAnnouncements).toHaveBeenCalled()
    // switch to news tab
    fireEvent.click(screen.getByText('News posts'))
    expect(screen.getByText(/Could not load news posts/i)).toBeTruthy()
    fireEvent.click(screen.getAllByText('Retry').slice(-1)[0])
    expect(refetchNews).toHaveBeenCalled()
  })

  it('AdminSettingsPage shows error and retries', () => {
    render(<AdminSettingsPage />)
    expect(screen.getByText(/Could not load settings/i)).toBeTruthy()
    fireEvent.click(screen.getByText('Retry'))
    expect(refetchSettings).toHaveBeenCalled()
  })
})
