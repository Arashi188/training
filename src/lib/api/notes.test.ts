// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { deleteNote, listNotes, saveNote, setNoteShared } from './notes'

const KEY = 'cct:notes:course-1'

describe('reflection notes API (local/demo fallback)', () => {
  beforeEach(() => { localStorage.clear() })

  it('creates, lists and deletes a private note', async () => {
    const saved = await saveNote({ courseKey: 'course-1', chapterId: 'ch-1', lessonId: 'l-1', body: 'My reflection', shared: false })
    expect(saved.shared).toBe(false)
    const notes = await listNotes('course-1', 'ch-1')
    expect(notes).toHaveLength(1)
    expect(notes[0].body).toBe('My reflection')
    await deleteNote('course-1', saved.id)
    expect(await listNotes('course-1')).toHaveLength(0)
  })

  it("only shares when the learner explicitly toggles it", async () => {
    const saved = await saveNote({ courseKey: 'course-1', chapterId: 'ch-2', body: 'Private thought', shared: false })
    expect((await listNotes('course-1'))[0].shared).toBe(false)
    await setNoteShared('course-1', saved.id, true)
    expect((await listNotes('course-1'))[0].shared).toBe(true)
    expect(localStorage.getItem(KEY)).toContain('"shared":true')
  })

  it('keeps one note per chapter per learner', async () => {
    await saveNote({ courseKey: 'course-1', chapterId: 'ch-3', body: 'First' })
    const updated = await saveNote({ courseKey: 'course-1', chapterId: 'ch-3', body: 'Second' })
    expect(updated.body).toBe('Second')
    expect(await listNotes('course-1', 'ch-3')).toHaveLength(1)
  })
})
