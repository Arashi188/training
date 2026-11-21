/**
 * Shared runtime configuration for Zod 4.
 *
 * Zod's optional JIT/AOT compilation uses `new Function()`, which violates a
 * Content-Security-Policy without `unsafe-eval`. Per Zod's documentation
 * (https://zod.dev/compile#content-security-policy), `z.config({ jitless: true })`
 * disables global JIT compilation. This module must be imported before any
 * module that defines Zod schemas — main.tsx imports it first.
 */
import * as z from 'zod'

z.config({ jitless: true })
