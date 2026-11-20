#!/usr/bin/env node
/**
 * Migrate/transform short courses from a browser-local admin store snapshot
 * (cct:admin:v1 shape) into server-backed CMS course payloads.
 *
 * Usage:
 *   node scripts/migrate-local-course-store.mjs --input path/to/admin-store.json --output out.json
 *   node scripts/migrate-local-course-store.mjs --input path/to/admin-store.json --print
 *
 * The input may be:
 *  - the full AdminData object (with customCourses/courseEdits), or
 *  - an object containing { customCourses, courseEdits }.
 *
 * Output is an array of Course objects (static base + custom overrides/edits merged)
 * suitable for review or for seeding via the server-backed course CMS.
 */
import fs from 'node:fs'
import path from 'node:path'

function readJson(file) {
  return JSON.parse(fs.readFileSync(path.resolve(process.cwd(), file), 'utf8'))
}

function slugifyCourse(s) {
  return String(s || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'course'
}

function coursesFromLocalStoreSnapshot(input) {
  const baseCourses = Array.isArray(input.baseCourses) ? input.baseCourses : []
  const custom = Array.isArray(input.customCourses) ? input.customCourses : []
  const edits = input.courseEdits && typeof input.courseEdits === 'object' ? input.courseEdits : {}
  const byId = new Map(custom.map(c => [c.id, c]))
  const merged = baseCourses.map(c => ({ ...(byId.get(c.id) || c) }))
  const baseIds = new Set(baseCourses.map(c => c.id))
  for (const c of custom) if (!baseIds.has(c.id)) merged.push({ ...c })
  const seen = new Set()
  return merged
    .filter(c => (seen.has(c.id) ? false : (seen.add(c.id), true)))
    .map(c => (edits[c.id] ? ({ ...c, ...edits[c.id] }) : c))
    .map(c => ({ ...c, slug: slugifyCourse(c.slug || c.title) }))
}

async function main() {
  const args = process.argv.slice(2)
  const get = (flag) => {
    const i = args.indexOf(flag)
    return i >= 0 ? args[i + 1] : null
  }
  const input = get('--input')
  if (!input) {
    console.error('Usage: node scripts/migrate-local-course-store.mjs --input <admin-store.json> [--output <file>|--print] [--base <base-courses.json>]')
    process.exit(2)
  }
  const snapshot = readJson(input)
  const baseArg = get('--base')
  const baseCourses = baseArg ? readJson(baseArg) : (Array.isArray(snapshot.baseCourses) ? snapshot.baseCourses : [])
  const source = snapshot.customCourses || snapshot.courseEdits ? snapshot : (snapshot.admin || snapshot.data || snapshot)
  const payload = coursesFromLocalStoreSnapshot({
    baseCourses,
    customCourses: source.customCourses || snapshot.customCourses || [],
    courseEdits: source.courseEdits || snapshot.courseEdits || {},
  })

  if (get('--print') || !get('--output')) {
    console.log(JSON.stringify({ count: payload.length, courses: payload }, null, 2))
  }
  const out = get('--output')
  if (out) {
    fs.mkdirSync(path.dirname(path.resolve(process.cwd(), out)), { recursive: true })
    fs.writeFileSync(path.resolve(process.cwd(), out), JSON.stringify(payload, null, 2) + '\n', 'utf8')
    console.error(`Wrote ${payload.length} courses to ${out}`)
  }
}

main().catch((e) => { console.error(e?.message || e); process.exit(1) })
