import { useEffect, useMemo, useState } from 'react'
import { courses as staticCourses } from '../../data/courses'
import type { Course } from '../../types'
import { catalogCourses, slugifyCourse } from '../../lib/admin/courseCms'
import { clearCourseDraft, loadCourseDraft } from '../../lib/admin/courseDrafts'
import { useAdminCourses, useCheckCourseSlug, useDeleteCourse, useSaveAdminCourse, useSetCourseStatus } from '../../lib/admin/hooks'
import { CourseConflictError } from '../../lib/api/courses'
import { CourseContentEditor } from './CourseContentEditor'
import { Badge, Btn, Card, Empty, Field, Input, Modal, PageTitle, Select, Textarea, downloadCsv, fmtDate } from './adminUi'

const categories = [
  'Biblical Studies', 'Pastoral Studies', 'Comparative Studies', 'Theological Studies',
  'Christian Education', 'Mission Studies', 'Religious Studies', 'Church History',
  'Islamic Education', 'African/Yoruba Traditional Education',
  'Programming', 'Business', 'Design', 'Productivity',
]
const levels = ['Beginner', 'Intermediate', 'Advanced']
const PAGE_SIZE = 12

type SortKey = 'title' | 'price' | 'category'

type Draft = {
  id: string
  title: string; subtitle: string; description: string
  slug: string
  category: string; level: string; priceNGN: number; isPublished: boolean; voice_enabled: boolean
  expectedVersion?: number | null
  original: Course
}

type NewDraft = {
  title: string; slug: string; subtitle: string; description: string; instructor: string
  category: string; level: string; priceNGN: number; isPublished: boolean; voice_enabled: boolean
}

const emptyNew = (): NewDraft => ({
  title: '', slug: '', subtitle: '', description: '', instructor: 'CCTSRC Faculty',
  category: 'Biblical Studies', level: 'Beginner', priceNGN: 0, isPublished: false, voice_enabled: true,
})

export function AdminCoursesPage() {
  const coursesQ = useAdminCourses()
  const saveCourse = useSaveAdminCourse()
  const setStatus = useSetCourseStatus()
  const deleteCourse = useDeleteCourse()
  const checkSlug = useCheckCourseSlug()

  const rows = (coursesQ.data && coursesQ.data.length ? coursesQ.data : catalogCourses(staticCourses)) as Array<Course & { _server?: any }>

  const [draft, setDraft] = useState<Draft | null>(null)
  const [contentCourse, setContentCourse] = useState<Course | null>(null)
  const [creating, setCreating] = useState<NewDraft | null>(null)
  const [createError, setCreateError] = useState('')
  const [actionError, setActionError] = useState('')
  const [actionInfo, setActionInfo] = useState('')
  const [q, setQ] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [stateFilter, setStateFilter] = useState('all')
  const [sort, setSort] = useState<{ key: SortKey; dir: 'asc' | 'desc' }>({ key: 'title', dir: 'asc' })
  const [page, setPage] = useState(0)

  useEffect(() => { if (!actionInfo) return; const t = setTimeout(() => setActionInfo(''), 4000); return () => clearTimeout(t) }, [actionInfo])

  const visible = useMemo(() => {
    const needle = q.trim().toLowerCase()
    const list = rows.filter((c) => {
      if (categoryFilter !== 'all' && c.category !== categoryFilter) return false
      if (stateFilter === 'published' && c.isPublished === false) return false
      if (stateFilter === 'draft' && c.isPublished !== false) return false
      if (!needle) return true
      return [c.title, c.subtitle, c.category, c.level, c.slug].some((v) => String(v || '').toLowerCase().includes(needle))
    })
    const dir = sort.dir === 'asc' ? 1 : -1
    return [...list].sort((a, b) => {
      const va = sort.key === 'price' ? a.priceNGN : sort.key === 'category' ? a.category : a.title
      const vb = sort.key === 'price' ? b.priceNGN : sort.key === 'category' ? b.category : b.title
      if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * dir
      return String(va).localeCompare(String(vb)) * dir
    })
  }, [rows, q, categoryFilter, stateFilter, sort])

  const pageCount = Math.max(1, Math.ceil(visible.length / PAGE_SIZE))
  const safePage = Math.min(page, pageCount - 1)
  const pageRows = visible.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE)

  const toggleSort = (key: SortKey) =>
    setSort((s) => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' }))
  const sortIndicator = (key: SortKey) => (sort.key === key ? (sort.dir === 'asc' ? ' ▲' : ' ▼') : '')

  const exportCsv = () => downloadCsv('cctsrc-short-courses.csv', [
    ['Title', 'Slug', 'Category', 'Level', 'Price NGN', 'State', 'Created', 'Version'],
    ...visible.map((c) => [
      c.title, c.slug, c.category, c.level, c.priceNGN,
      c.isPublished !== false ? 'published' : 'unpublished', c.createdAt ?? '', (c as any)._server?.dbVersion ?? '',
    ]),
  ])

  const startEdit = (c: Course & { _server?: any }) => {
    setActionError('')
    setDraft({
      id: c.id,
      title: c.title, subtitle: c.subtitle, description: c.description,
      slug: c.slug,
      category: c.category, level: c.level, priceNGN: c.priceNGN,
      isPublished: c.isPublished !== false,
      voice_enabled: c.voice_enabled !== false,
      expectedVersion: c._server?.dbVersion ?? null,
      original: c,
    })
  }

  const saveMeta = async () => {
    if (!draft) return
    setActionError('')
    try {
      const slug = slugifyCourse(draft.slug || draft.title)
      const available = await checkSlug.mutateAsync({ slug, excludeExternalId: draft.id })
      if (!available) { setActionError('That slug is already in use. Choose a different slug.'); return }
      const next: any = {
        ...draft.original,
        title: draft.title,
        subtitle: draft.subtitle,
        description: draft.description,
        slug,
        category: draft.category as Course['category'],
        level: draft.level as Course['level'],
        priceNGN: Number(draft.priceNGN) || 0,
        isPublished: draft.isPublished,
        voice_enabled: draft.voice_enabled,
        expectedVersion: draft.expectedVersion ?? (draft.original as any)._server?.dbVersion ?? null,
        _server: (draft.original as any)._server,
      }
      await saveCourse.mutateAsync({ course: next, mode: 'metadata', expectedVersion: next.expectedVersion })
      setDraft(null)
      setActionInfo('Course details saved.')
    } catch (e: any) {
      if (e instanceof CourseConflictError || e?.name === 'CourseConflictError') {
        setActionError(e.message)
      } else {
        setActionError(e?.message || 'Could not save course details.')
      }
    }
  }

  const openContentEditor = (course: Course) => {
    setActionError('')
    const local = loadCourseDraft(course.id)
    if (local?.course) {
      setContentCourse(local.course)
      setActionInfo(`Loaded local draft autosave from ${fmtDate(local.savedAt)}.`)
    } else {
      setContentCourse(course)
    }
  }

  const saveContent = async (course: Course & { _server?: any }) => {
    setActionError('')
    try {
      const slug = slugifyCourse(course.slug || course.title)
      const available = await checkSlug.mutateAsync({ slug, excludeExternalId: course.id })
      if (!available) { setActionError('That slug is already in use. Choose a different slug.'); return }
      const expectedVersion = (course as any)._server?.dbVersion ?? (rows.find(r => r.id === course.id) as any)?._server?.dbVersion ?? null
      await saveCourse.mutateAsync({ ...(course as any), slug, expectedVersion })
      clearCourseDraft(course.id)
      setContentCourse(null)
      setActionInfo('Course curriculum saved.')
    } catch (e: any) {
      if (e instanceof CourseConflictError || e?.name === 'CourseConflictError') {
        setActionError(e.message)
      } else {
        setActionError(e?.message || 'Could not save course curriculum.')
      }
      // keep editor open so local draft autosave remains available
    }
  }

  const togglePublish = async (course: any) => {
    setActionError('')
    const next = course.isPublished === false ? 'published' : 'draft'
    try {
      await setStatus.mutateAsync({ course, status: next as any })
      setActionInfo(next === 'published' ? 'Course published.' : 'Course unpublished.')
    } catch (e: any) {
      setActionError(e?.message || 'Could not update publish state.')
    }
  }

  const removeCourse = async (course: any) => {
    if (!window.confirm(`Delete "${course.title}"? This removes the course from the CMS.`)) return
    setActionError('')
    try {
      await deleteCourse.mutateAsync(course)
      clearCourseDraft(course.id)
      setActionInfo('Course deleted.')
    } catch (e: any) {
      setActionError(e?.message || 'Could not delete course.')
    }
  }

  const createCourse = async () => {
    if (!creating) return
    const title = creating.title.trim()
    if (!title) { setCreateError('Enter a course title.'); return }
    const slug = slugifyCourse(creating.slug || title)
    if (!slug) { setCreateError('Enter a valid slug.'); return }
    try {
      const available = await checkSlug.mutateAsync({ slug })
      if (!available) { setCreateError('That slug is already in use. Choose a different slug.'); return }
    } catch {
      if (rows.some(c => c.slug === slug)) { setCreateError('That slug is already in use. Choose a different slug.'); return }
    }
    const now = new Date().toISOString()
    const id = `custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
    const course: Course = {
      id,
      slug,
      title,
      subtitle: creating.subtitle.trim() || 'New short course',
      description: creating.description.trim() || 'Course description coming soon.',
      category: creating.category as Course['category'],
      level: creating.level as Course['level'],
      priceNGN: Math.max(0, Number(creating.priceNGN) || 0),
      instructor: creating.instructor.trim() || 'CCTSRC Faculty',
      tags: [],
      outcomes: ['Complete all lessons in this course.'],
      isPublished: !!creating.isPublished,
      voice_enabled: creating.voice_enabled !== false,
      createdAt: now,
      popularity: 0,
      chapters: [
        {
          id: `${id}-ch1`,
          title: 'Getting started',
          lessons: [
            {
              id: `${id}-l1`,
              title: 'Introduction',
              isPreview: true,
              blocks: [
                { type: 'paragraph', text: 'Welcome to this course. Use the Content editor to add chapters, lessons, and blocks.' },
                { type: 'takeaway', text: 'This is a starter lesson created from the admin dashboard. Publish the course when it is ready for learners.' },
              ],
            },
          ],
        },
      ],
    }
    setCreateError('')
    setActionError('')
    try {
      await saveCourse.mutateAsync(course as any)
      setCreating(null)
      setActionInfo('Course created.')
    } catch (e: any) {
      setCreateError(e?.message || 'Could not create course.')
    }
  }

  const publishedCount = rows.filter(c => c.isPublished !== false).length

  return (
    <div className="space-y-4">
      <PageTitle
        title="Short Courses CMS"
        sub={`Server-backed short-course CMS (with local/dev fallback). ${publishedCount} of ${rows.length} courses published.`}
        actions={
          <div className="flex gap-2">
            <Btn variant="ghost" onClick={exportCsv} disabled={!visible.length}>Export CSV</Btn>
            <Btn onClick={() => { setCreating(emptyNew()); setCreateError('') }}>+ New course</Btn>
          </div>
        }
      />

      {(coursesQ.isLoading) && <Card><p className="text-sm text-slate-600">Loading courses…</p></Card>}
      {(actionError || (coursesQ.error as any)?.message) && (
        <div className="bg-red-50 border border-red-200 text-red-800 rounded-lg p-3 text-sm">
          {actionError || String((coursesQ.error as any)?.message || 'Could not load courses.')}
        </div>
      )}
      {actionInfo && <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg p-3 text-sm">{actionInfo}</div>}

      <Card>
        <div className="flex flex-wrap gap-2 items-center">
          <Input placeholder="Search courses…" value={q} onChange={e => { setQ(e.target.value); setPage(0) }} className="max-w-[240px]" />
          <Select value={categoryFilter} onChange={(e) => { setCategoryFilter(e.target.value); setPage(0) }} className="max-w-[220px]" aria-label="Filter by category">
            <option value="all">All categories</option>
            {categories.map((c) => <option key={c} value={c}>{c}</option>)}
          </Select>
          <Select value={stateFilter} onChange={(e) => { setStateFilter(e.target.value); setPage(0) }} className="max-w-[160px]" aria-label="Filter by state">
            <option value="all">All states</option>
            <option value="published">Published only</option>
            <option value="draft">Draft/unpublished</option>
          </Select>
          <span className="text-xs text-slate-500">{visible.length} of {rows.length} shown</span>
        </div>
      </Card>

      <Card title="Catalogue">
        {!rows.length && !coursesQ.isLoading && <Empty text="No courses in the catalogue." />}
        {!!rows.length && (
          <div className="overflow-x-auto -mx-4 px-4">
            <table className="w-full text-sm min-w-[860px]">
              <thead>
                <tr className="text-left text-slate-500 border-b">
                  <th className="py-2 pr-3 font-medium cursor-pointer select-none" onClick={() => toggleSort('title')}>Course{sortIndicator('title')}</th>
                  <th className="py-2 pr-3 font-medium cursor-pointer select-none" onClick={() => toggleSort('category')}>Category{sortIndicator('category')}</th>
                  <th className="py-2 pr-3 font-medium">Level</th>
                  <th className="py-2 pr-3 font-medium text-right cursor-pointer select-none" onClick={() => toggleSort('price')}>Price{sortIndicator('price')}</th>
                  <th className="py-2 pr-3 font-medium">State</th>
                  <th className="py-2 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map(c => (
                  <tr key={c.id} className="border-b border-slate-100 align-top">
                    <td className="py-2 pr-3">
                      <p className="font-medium text-slate-900">{c.title}</p>
                      <p className="text-xs text-slate-500">{c.subtitle}</p>
                      <p className="text-xs text-slate-400 font-mono">{c.slug} · added {fmtDate(c.createdAt)}{(c as any)._server?.dbVersion ? ` · v${(c as any)._server.dbVersion}` : ''}</p>
                    </td>
                    <td className="py-2 pr-3 text-slate-700">{c.category}</td>
                    <td className="py-2 pr-3">{c.level}</td>
                    <td className="py-2 pr-3 text-right whitespace-nowrap">₦{c.priceNGN.toLocaleString('en-NG')}</td>
                    <td className="py-2 pr-3">
                      {c.isPublished !== false ? <Badge tone="green">Published</Badge> : <Badge tone="amber">Draft</Badge>}
                    </td>
                    <td className="py-2 text-right whitespace-nowrap">
                      <div className="flex justify-end gap-1 flex-wrap">
                        <Btn variant="ghost" onClick={() => startEdit(c)}>Edit</Btn>
                        <Btn variant="ghost" onClick={() => openContentEditor(c)}>Content</Btn>
                        <Btn variant="ghost" onClick={() => togglePublish(c)}>{c.isPublished !== false ? 'Unpublish' : 'Publish'}</Btn>
                        <Btn variant="danger" onClick={() => removeCourse(c)}>Delete</Btn>
                      </div>
                    </td>
                  </tr>
                ))}
                {!pageRows.length && (
                  <tr><td colSpan={6}><Empty text="No courses match your filters." /></td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}
        {visible.length > PAGE_SIZE && (
          <div className="flex items-center justify-between pt-3 text-xs text-slate-500">
            <span>{safePage * PAGE_SIZE + 1}–{Math.min((safePage + 1) * PAGE_SIZE, visible.length)} of {visible.length}</span>
            <div className="flex gap-2">
              <Btn variant="ghost" disabled={safePage === 0} onClick={() => setPage(safePage - 1)}>Previous</Btn>
              <Btn variant="ghost" disabled={safePage >= pageCount - 1} onClick={() => setPage(safePage + 1)}>Next</Btn>
            </div>
          </div>
        )}
      </Card>

      <Card title="How it works">
        <p className="text-slate-600">
          When Supabase is configured, this panel reads/writes the server-backed short-course CMS (additive schema: courses/chapters/lessons with blocks, draft/published status, versions). In local/dev mode it falls back to static data plus the browser admin store.
          Use <strong>Edit</strong> for details and slug, <strong>Content</strong> for curriculum (autosaved locally as a draft while editing), and <strong>Publish/Unpublish/Delete</strong> for lifecycle actions (audited). Saves use optimistic locking; if a conflict is reported, reload the latest course and reapply changes.
        </p>
      </Card>

      {creating && (
        <Modal title="Create new course" onClose={() => setCreating(null)}>
          <div className="grid sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <Field label="Title"><Input value={creating.title} onChange={e => setCreating({ ...creating, title: e.target.value, slug: creating.slug ? creating.slug : slugifyCourse(e.target.value) })} placeholder="e.g. Foundations of Biblical Interpretation" /></Field>
            </div>
            <div className="sm:col-span-2">
              <Field label="Slug (URL)"><Input value={creating.slug} onChange={e => setCreating({ ...creating, slug: slugifyCourse(e.target.value) })} placeholder="foundations-of-biblical-interpretation" /></Field>
            </div>
            <div className="sm:col-span-2">
              <Field label="Subtitle"><Input value={creating.subtitle} onChange={e => setCreating({ ...creating, subtitle: e.target.value })} /></Field>
            </div>
            <div className="sm:col-span-2">
              <Field label="Description"><Textarea value={creating.description} onChange={e => setCreating({ ...creating, description: e.target.value })} rows={4} /></Field>
            </div>
            <Field label="Instructor"><Input value={creating.instructor} onChange={e => setCreating({ ...creating, instructor: e.target.value })} /></Field>
            <Field label="Price (₦)">
              <Input type="number" min={0} value={creating.priceNGN} onChange={e => setCreating({ ...creating, priceNGN: Number(e.target.value) })} />
            </Field>
            <Field label="Category">
              <Select value={creating.category} onChange={e => setCreating({ ...creating, category: e.target.value })}>
                {categories.map(c => <option key={c} value={c}>{c}</option>)}
              </Select>
            </Field>
            <Field label="Level">
              <Select value={creating.level} onChange={e => setCreating({ ...creating, level: e.target.value })}>
                {levels.map(l => <option key={l} value={l}>{l}</option>)}
              </Select>
            </Field>
            <label className="flex items-end gap-2 pb-2 text-sm">
              <input type="checkbox" checked={creating.isPublished} onChange={e => setCreating({ ...creating, isPublished: e.target.checked })} />
              Published (visible in the public catalogue)
            </label>
            <label className="flex items-end gap-2 pb-2 text-sm">
              <input type="checkbox" checked={creating.voice_enabled} onChange={e => setCreating({ ...creating, voice_enabled: e.target.checked })} />
              Voice read-aloud enabled for this course
            </label>
            {createError && <p className="sm:col-span-2 text-sm text-red-600">{createError}</p>}
            <div className="sm:col-span-2 flex justify-end gap-2">
              <Btn variant="ghost" onClick={() => setCreating(null)}>Cancel</Btn>
              <Btn onClick={createCourse} disabled={saveCourse.isPending}>{saveCourse.isPending ? 'Creating…' : 'Create course'}</Btn>
            </div>
          </div>
        </Modal>
      )}

      {draft && (
        <Modal title="Edit course details" onClose={() => setDraft(null)}>
          <div className="grid sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <Field label="Title"><Input value={draft.title} onChange={e => setDraft({ ...draft, title: e.target.value })} /></Field>
            </div>
            <div className="sm:col-span-2">
              <Field label="Slug (URL)"><Input value={draft.slug} onChange={e => setDraft({ ...draft, slug: slugifyCourse(e.target.value) })} /></Field>
            </div>
            <div className="sm:col-span-2">
              <Field label="Subtitle"><Input value={draft.subtitle} onChange={e => setDraft({ ...draft, subtitle: e.target.value })} /></Field>
            </div>
            <div className="sm:col-span-2">
              <Field label="Description"><Textarea value={draft.description} onChange={e => setDraft({ ...draft, description: e.target.value })} rows={4} /></Field>
            </div>
            <Field label="Category">
              <Select value={draft.category} onChange={e => setDraft({ ...draft, category: e.target.value })}>
                {categories.map(c => <option key={c} value={c}>{c}</option>)}
              </Select>
            </Field>
            <Field label="Level">
              <Select value={draft.level} onChange={e => setDraft({ ...draft, level: e.target.value })}>
                {levels.map(l => <option key={l} value={l}>{l}</option>)}
              </Select>
            </Field>
            <Field label="Price (₦)">
              <Input type="number" min={0} value={draft.priceNGN} onChange={e => setDraft({ ...draft, priceNGN: Number(e.target.value) })} />
            </Field>
            <label className="flex items-end gap-2 pb-2 text-sm">
              <input type="checkbox" checked={draft.isPublished} onChange={e => setDraft({ ...draft, isPublished: e.target.checked })} />
              Published (visible in the public catalogue)
            </label>
            <label className="flex items-end gap-2 pb-2 text-sm">
              <input type="checkbox" checked={draft.voice_enabled} onChange={e => setDraft({ ...draft, voice_enabled: e.target.checked })} />
              Voice read-aloud enabled for this course
            </label>
            {draft.expectedVersion != null && <p className="sm:col-span-2 text-xs text-slate-500">Server version: v{draft.expectedVersion} (optimistic locking enabled).</p>}
            <div className="sm:col-span-2 flex justify-end gap-2">
              <Btn variant="ghost" onClick={() => setDraft(null)}>Cancel</Btn>
              <Btn onClick={saveMeta} disabled={saveCourse.isPending}>{saveCourse.isPending ? 'Saving…' : 'Save course'}</Btn>
            </div>
          </div>
        </Modal>
      )}

      {contentCourse && (
        <CourseContentEditor
          course={contentCourse}
          onSave={saveContent}
          onCancel={() => setContentCourse(null)}
        />
      )}
    </div>
  )
}
