import { useEffect, useMemo, useState } from 'react'
import { courses as staticCourses } from '../../data/courses'
import type { Course } from '../../types'
import { catalogCourses, slugifyCourse } from '../../lib/admin/courseCms'
import { clearCourseDraft, loadCourseDraft } from '../../lib/admin/courseDrafts'
import { useAdminCourses, useCheckCourseSlug, usePermanentlyDeleteCourse, useRestoreCourse, useSaveAdminCourse, useSetCourseStatus } from '../../lib/admin/hooks'
import { CourseConflictError } from '../../lib/api/courses'
import { CourseContentEditor } from './CourseContentEditor'
import { Badge, Btn, Card, Empty, Field, Input, Modal, PageTitle, Select, Textarea, downloadCsv, fmtDate } from './adminUi'
import { listContentReports, fetchCourseReviews, hideCourseReview, type ContentReport } from '../../lib/api/feedback'

const categories = [
  'Biblical Studies', 'Pastoral Studies', 'Comparative Studies', 'Theological Studies',
  'Christian Education', 'Mission Studies', 'Religious Studies', 'Church History',
  'Islamic Education', 'African/Yoruba Traditional Education',
  'Christianity', 'Islam', 'Judaism', 'Hinduism', 'Buddhism', 'Sikhism',
  'African Traditional Religions', 'Indigenous Traditions', 'Comparative Interfaith Ethics',
  'Programming', 'Business', 'Design', 'Productivity',
]
const levels = ['Beginner', 'Intermediate', 'Advanced']
const credentialTypes = ['certificate', 'diploma'] as const
const PAGE_SIZE = 12

type SortKey = 'title' | 'price' | 'category'

type Draft = {
  id: string
  title: string; subtitle: string; description: string
  slug: string
  category: string; level: string; priceNGN: number; isPublished: boolean; voice_enabled: boolean
  objectives: string; prerequisites: string; estimatedHours: number; certificateEnabled: boolean; certificatePassMark: number
  credentialType: 'certificate' | 'diploma'
  expectedVersion?: number | null
  original: Course
}

function courseState(c: any): 'draft' | 'published' | 'archived' {
  const s = c?._server?.dbStatus
  if (s === 'published' || s === 'draft' || s === 'archived') return s
  return c?.isPublished === false ? 'draft' : 'published'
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
  const restoreCourse = useRestoreCourse()
  const permanentDelete = usePermanentlyDeleteCourse()
  const checkSlug = useCheckCourseSlug()

  const rows = (coursesQ.data && coursesQ.data.length ? coursesQ.data : catalogCourses(staticCourses)) as Array<Course & { _server?: any }>

  const [draft, setDraft] = useState<Draft | null>(null)
  const [contentCourse, setContentCourse] = useState<Course | null>(null)
  const [reports, setReports] = useState<ContentReport[]>([])
  const [reviewCourseId, setReviewCourseId] = useState('')
  const [reviews, setReviews] = useState<any[]>([])
  useEffect(() => { listContentReports().then(setReports).catch(() => setReports([])) }, [])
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
      const st = courseState(c)
      if (categoryFilter !== 'all' && c.category !== categoryFilter) return false
      if (stateFilter !== 'all' && st !== stateFilter) return false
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
    ['Title', 'Slug', 'Category', 'Level', 'State', 'Created', 'Version'],
    ...visible.map((c) => [
      c.title, c.slug, c.category, c.level,
      courseState(c), c.createdAt ?? '', (c as any)._server?.dbVersion ?? '',
    ]),
  ])

  const startEdit = (c: Course & { _server?: any }) => {
    setActionError('')
    const st = courseState(c)
    setDraft({
      id: c.id,
      title: c.title, subtitle: c.subtitle, description: c.description,
      slug: c.slug,
      category: c.category, level: c.level, priceNGN: c.priceNGN,
      isPublished: st === 'published',
      voice_enabled: c.voice_enabled !== false,
      objectives: (c.objectives || c.outcomes || []).join('\n'),
      prerequisites: (c.prerequisites || []).join('\n'),
      estimatedHours: c.estimatedHours || 2,
      certificateEnabled: c.certificateEnabled !== false,
      certificatePassMark: Math.max(80, Number((c as any).certificatePassMark ?? 80)),
      credentialType: (c as any).credentialType === 'diploma' ? 'diploma' : 'certificate',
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
        objectives: draft.objectives.split('\n').map(s => s.trim()).filter(Boolean),
        prerequisites: draft.prerequisites.split('\n').map(s => s.trim()).filter(Boolean),
        estimatedHours: Number(draft.estimatedHours) || 2,
        certificateEnabled: draft.certificateEnabled,
        certificatePassMark: draft.certificateEnabled ? Math.min(100, Math.max(80, Number(draft.certificatePassMark) || 80)) : Math.min(100, Math.max(0, Number(draft.certificatePassMark) || 80)),
        credentialType: draft.credentialType,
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
    const st = courseState(course)
    if (st === 'archived') {
      setActionError('Archived courses cannot be published. Restore the course first.')
      return
    }
    const next = st === 'published' ? 'draft' : 'published'
    try {
      await setStatus.mutateAsync({ course, status: next as any })
      setActionInfo(next === 'published' ? 'Course published.' : 'Course unpublished.')
    } catch (e: any) {
      setActionError(e?.message || 'Could not update publish state.')
    }
  }

  const archiveCourse = async (course: any) => {
    if (!window.confirm(`Archive "${course.title}"? It will be hidden from learners and the public catalog, but can be restored. Version history is kept.`)) return
    setActionError('')
    try {
      await setStatus.mutateAsync({ course, status: 'archived' as any })
      clearCourseDraft(course.id)
      setActionInfo('Course archived.')
    } catch (e: any) {
      setActionError(e?.message || 'Could not archive course.')
    }
  }

  const doRestoreCourse = async (course: any) => {
    setActionError('')
    try {
      await restoreCourse.mutateAsync(course)
      setActionInfo('Course restored as a draft.')
    } catch (e: any) {
      setActionError(e?.message || 'Could not restore course.')
    }
  }

  const doPermanentDelete = async (course: any) => {
    const st = courseState(course)
    const ever = !!course?._server?.everPublished
    if (st !== 'archived' || ever) {
      setActionError('Permanent deletion is allowed only for archived, never-published courses (super admin only).')
      return
    }
    if (!window.confirm(`Permanently delete "${course.title}"? This cannot be undone. Allowed only for archived, never-published courses.`)) return
    setActionError('')
    try {
      await permanentDelete.mutateAsync(course)
      clearCourseDraft(course.id)
      setActionInfo('Course permanently deleted.')
    } catch (e: any) {
      setActionError(e?.message || 'Could not permanently delete course.')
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

  const publishedCount = rows.filter(c => courseState(c) === 'published').length
  const archivedCount = rows.filter(c => courseState(c) === 'archived').length

  return (
    <div className="space-y-4">
      <PageTitle
        title="Short Courses CMS"
        sub={`Server-backed short-course CMS (with local/dev fallback). ${publishedCount} published, ${archivedCount} archived, ${rows.length} total.`}
        actions={
          <div className="flex gap-2">
            <Btn variant="ghost" onClick={exportCsv} disabled={!visible.length}>Export CSV</Btn>
            <Btn onClick={() => { setCreating(emptyNew()); setCreateError('') }}>+ New course</Btn>
          </div>
        }
      />

      {(coursesQ.isLoading) && <Card><p className="text-sm text-[var(--muted)]">Loading courses…</p></Card>}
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
          <Select value={stateFilter} onChange={(e) => { setStateFilter(e.target.value); setPage(0) }} className="max-w-[180px]" aria-label="Filter by state">
            <option value="all">All states</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
            <option value="archived">Archived</option>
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
                  <th className="py-2 pr-3 font-medium text-right">Access</th>
                  <th className="py-2 pr-3 font-medium">State</th>
                  <th className="py-2 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map(c => {
                  const st = courseState(c)
                  const ever = !!(c as any)?._server?.everPublished
                  return (
                    <tr key={c.id} className="border-b border-slate-100 align-top">
                      <td className="py-2 pr-3">
                        <p className="font-medium text-[var(--ink)]">{c.title}</p>
                        <p className="text-xs text-slate-500">{c.subtitle}</p>
                        <p className="text-xs text-slate-400 font-mono">{c.slug} · added {fmtDate(c.createdAt)}{(c as any)._server?.dbVersion ? ` · v${(c as any)._server.dbVersion}` : ''}{ever ? ' · ever published' : ''}</p>
                      </td>
                      <td className="py-2 pr-3 text-[var(--muted)]">{c.category}</td>
                      <td className="py-2 pr-3">{c.level}</td>
                      <td className="py-2 pr-3 text-right whitespace-nowrap text-emerald-700">Free</td>
                      <td className="py-2 pr-3">
                        {st === 'published' ? <Badge tone="green">Published</Badge> : st === 'archived' ? <Badge tone="red">Archived</Badge> : <Badge tone="amber">Draft</Badge>}
                      </td>
                      <td className="py-2 text-right whitespace-nowrap">
                        <div className="flex justify-end gap-1 flex-wrap">
                          <Btn variant="ghost" onClick={() => startEdit(c)}>Edit</Btn>
                          <Btn variant="ghost" onClick={() => openContentEditor(c)}>Content</Btn>
                          {st !== 'archived' && <Btn variant="ghost" onClick={() => togglePublish(c)}>{st === 'published' ? 'Unpublish' : 'Publish'}</Btn>}
                          {st === 'archived' ? (
                            <>
                              <Btn variant="ghost" onClick={() => doRestoreCourse(c)}>Restore</Btn>
                              {!ever && <Btn variant="danger" onClick={() => doPermanentDelete(c)}>Delete permanently</Btn>}
                            </>
                          ) : (
                            <Btn variant="danger" onClick={() => archiveCourse(c)}>Archive</Btn>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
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
        <p className="text-[var(--muted)]">
          When Supabase is configured, this panel reads/writes the server-backed short-course CMS (additive schema: courses/chapters/lessons with blocks, draft/published/archived status, lesson version history). In local/dev mode it falls back to static data plus the browser admin store.
          Use <strong>Edit</strong> for details and slug, <strong>Content</strong> for curriculum (autosaved locally as a draft while editing), <strong>Publish/Unpublish</strong> for visibility, <strong>Archive</strong> to hide from learners/public while keeping it restorable, and <strong>Restore</strong> for archived courses. Permanent deletion is allowed only for super admin on archived, never-published courses. Actions are audited and saves use optimistic locking; if a conflict is reported, reload the latest course and reapply changes.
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
            <div className="flex items-end pb-2 text-sm text-[var(--muted)]">Courses are free to learn; no price field.</div>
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
            <div className="flex items-end pb-2 text-sm text-[var(--muted)]">Courses are free to learn; no price field.</div>
            <label className="flex items-end gap-2 pb-2 text-sm">
              <input type="checkbox" checked={draft.isPublished} onChange={e => setDraft({ ...draft, isPublished: e.target.checked })} />
              Published (visible in the public catalogue)
            </label>
            <label className="flex items-end gap-2 pb-2 text-sm">
              <input type="checkbox" checked={draft.voice_enabled} onChange={e => setDraft({ ...draft, voice_enabled: e.target.checked })} />
              Voice read-aloud enabled for this course
            </label>
            <div className="sm:col-span-2">
              <Field label="Learning objectives (one per line)"><Textarea value={draft.objectives} onChange={e => setDraft({ ...draft, objectives: e.target.value })} rows={3} /></Field>
            </div>
            <div className="sm:col-span-2">
              <Field label="Prerequisites (one per line)"><Textarea value={draft.prerequisites} onChange={e => setDraft({ ...draft, prerequisites: e.target.value })} rows={2} /></Field>
            </div>
            <Field label="Estimated hours">
              <Input type="number" min={0} value={draft.estimatedHours} onChange={e => setDraft({ ...draft, estimatedHours: Number(e.target.value) })} />
            </Field>
            <Field label="Credential type">
              <Select value={draft.credentialType} onChange={e => setDraft({ ...draft, credentialType: e.target.value as 'certificate' | 'diploma' })}>
                {credentialTypes.map(t => <option key={t} value={t}>{t === 'diploma' ? 'Diploma' : 'Certificate'}</option>)}
              </Select>
            </Field>
            <label className="flex items-end gap-2 pb-2 text-sm">
              <input
                type="checkbox"
                checked={draft.certificateEnabled}
                onChange={e => setDraft({
                  ...draft,
                  certificateEnabled: e.target.checked,
                  certificatePassMark: e.target.checked && (!draft.certificatePassMark || draft.certificatePassMark < 80)
                    ? 80
                    : draft.certificatePassMark,
                })}
              />
              Credential track enabled
            </label>
            <Field label="Pass mark (%)">
              <Input type="number" min={draft.certificateEnabled ? 80 : 0} max={100} value={draft.certificatePassMark} onChange={e => setDraft({ ...draft, certificatePassMark: Number(e.target.value) })} />
              {draft.certificateEnabled && <p className="mt-1 text-xs text-[var(--muted)]">Credential-enabled courses require a pass mark of 80% or higher.</p>}
            </Field>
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

      <Card title="Content review">
        <p className="text-sm text-[var(--muted)] mb-3">Review learner-submitted factual/editorial reports and manage course reviews. No commercial or personal-contact actions are shown here.</p>
        <div className="grid gap-4 lg:grid-cols-2">
          <div>
            <h3 className="font-medium mb-2">Content reports</h3>
            {reports.length === 0 ? <p className="text-sm text-[var(--muted)]">No reports.</p> : <div className="space-y-2 max-h-72 overflow-auto">{reports.slice(0, 20).map(r => <div key={r.id} className="rounded border border-[var(--border)] p-2 text-xs"><p><strong>{r.reason}</strong> · {r.status}</p><p className="text-[var(--muted)]">{r.details || 'No details'}</p></div>)}</div>}
          </div>
          <div>
            <h3 className="font-medium mb-2">Course reviews</h3>
            <div className="flex gap-2 mb-2"><Select value={reviewCourseId} onChange={e => setReviewCourseId(e.target.value)}><option value="">Select course…</option>{rows.map(c => <option key={c.id} value={(c as any)._server?.dbId || c.id}>{c.title}</option>)}</Select><Btn variant="ghost" onClick={async () => { if (!reviewCourseId) return; setReviews(await fetchCourseReviews(reviewCourseId).catch(() => [])) }}>Load</Btn></div>
            <div className="space-y-2 max-h-72 overflow-auto">{reviews.map(rv => <div key={rv.id} className="rounded border border-[var(--border)] p-2 text-xs"><p>{rv.rating}/5 {rv.reported ? '· reported' : ''}</p><p className="text-[var(--muted)]">{rv.review_text}</p><Btn variant="ghost" onClick={async () => { await hideCourseReview(rv.id); setReviews(await fetchCourseReviews(reviewCourseId).catch(() => [])) }}>Hide</Btn></div>)}</div>
          </div>
        </div>
      </Card>
    </div>
  )
}
