import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { courses } from '../../data/courses'
import type { Course } from '../../types'
import { applyCourseEdit, catalogCourses } from '../../lib/admin/courseCms'
import { recordAudit } from '../../lib/api/admin'
import { useActor } from '../../lib/admin/hooks'
import { Badge, Btn, Card, Empty, Field, Input, Modal, PageTitle, Select, Textarea, fmtDate } from './adminUi'

// Mirrors the Category union in src/types/index.ts
const categories = [
  'Biblical Studies', 'Pastoral Studies', 'Comparative Studies', 'Theological Studies',
  'Christian Education', 'Mission Studies', 'Religious Studies', 'Church History',
  'Islamic Education', 'African/Yoruba Traditional Education',
  'Programming', 'Business', 'Design', 'Productivity',
]
const levels = ['Beginner', 'Intermediate', 'Advanced']

type Draft = {
  id: string
  title: string; subtitle: string; description: string
  category: string; level: string; priceNGN: number; isPublished: boolean
}

export function AdminCoursesPage() {
  const actor = useActor()
  const qc = useQueryClient()
  const rows = catalogCourses(courses)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [q, setQ] = useState('')

  const needle = q.trim().toLowerCase()
  const visible = needle
    ? rows.filter(c => [c.title, c.category, c.level].some(v => v.toLowerCase().includes(needle)))
    : rows

  const startEdit = (c: Course) => setDraft({
    id: c.id,
    title: c.title, subtitle: c.subtitle, description: c.description,
    category: c.category, level: c.level, priceNGN: c.priceNGN,
    isPublished: c.isPublished !== false,
  })

  const save = () => {
    if (!draft) return
    applyCourseEdit(draft.id, {
      title: draft.title, subtitle: draft.subtitle, description: draft.description,
      category: draft.category as Course['category'], level: draft.level as Course['level'],
      priceNGN: Number(draft.priceNGN) || 0, isPublished: draft.isPublished,
    })
    recordAudit(actor, 'course.update', 'course', draft.id,
      `${draft.title} · ₦${draft.priceNGN} · ${draft.isPublished ? 'published' : 'unpublished'}`)
    qc.invalidateQueries({ queryKey: ['admin', 'dashboard'] })
    setDraft(null)
  }

  const publishedCount = rows.filter(c => c.isPublished !== false).length

  return (
    <div className="space-y-4">
      <PageTitle
        title="Short Courses CMS"
        sub={`Edit the public short-course catalogue: title, copy, category, level, price and publish state. Changes apply immediately — no redeploy needed. ${publishedCount} of ${rows.length} courses published.`}
        actions={<Input placeholder="Search courses…" value={q} onChange={e => setQ(e.target.value)} className="w-auto" />}
      />

      <Card title="Catalogue">
        {!rows.length && <Empty text="No courses in the catalogue." />}
        {!!rows.length && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[760px]">
              <thead>
                <tr className="text-left text-slate-500 border-b">
                  <th className="py-2 pr-3 font-medium">Course</th>
                  <th className="py-2 pr-3 font-medium">Category</th>
                  <th className="py-2 pr-3 font-medium">Level</th>
                  <th className="py-2 pr-3 font-medium text-right">Price</th>
                  <th className="py-2 pr-3 font-medium">State</th>
                  <th className="py-2 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {visible.map(c => (
                  <tr key={c.id} className="border-b border-slate-100 align-top">
                    <td className="py-2 pr-3">
                      <p className="font-medium text-slate-900">{c.title}</p>
                      <p className="text-xs text-slate-500">{c.subtitle}</p>
                      <p className="text-xs text-slate-400 font-mono">{c.slug} · added {fmtDate(c.createdAt)}</p>
                    </td>
                    <td className="py-2 pr-3 text-slate-700">{c.category}</td>
                    <td className="py-2 pr-3">{c.level}</td>
                    <td className="py-2 pr-3 text-right whitespace-nowrap">₦{c.priceNGN.toLocaleString('en-NG')}</td>
                    <td className="py-2 pr-3">
                      {c.isPublished !== false
                        ? <Badge tone="green">Published</Badge>
                        : <Badge tone="amber">Unpublished</Badge>}
                    </td>
                    <td className="py-2 text-right">
                      <Btn variant="ghost" onClick={() => startEdit(c)}>Edit</Btn>
                    </td>
                  </tr>
                ))}
                {!visible.length && (
                  <tr><td colSpan={6}><Empty text={`No courses match “${q}”.`} /></td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card title="How it works">
        <p className="text-slate-600">
          The catalogue ships as code in <code>src/data/courses.ts</code>; this panel stores your edits as an overlay in the admin store
          and every public page (<code>/courses</code>, course detail, cart, reader) reads the edited values. Unpublishing hides a course
          from the public catalogue while learners already enrolled keep their access.
        </p>
      </Card>

      {draft && (
        <Modal title="Edit course" onClose={() => setDraft(null)}>
          <div className="grid sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <Field label="Title"><Input value={draft.title} onChange={e => setDraft({ ...draft, title: e.target.value })} /></Field>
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
            <div className="sm:col-span-2 flex justify-end gap-2">
              <Btn variant="ghost" onClick={() => setDraft(null)}>Cancel</Btn>
              <Btn onClick={save}>Save course</Btn>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}
