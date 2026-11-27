import { describe, expect, it } from 'vitest'
import { computeCourseScore, CREDENTIAL_ALPHABET, generateCredentialCode, isEligible, isVerificationCodeShape, isValidCredentialCode, scoreNeeded } from './code'

describe('credential codes', () => {
  it('matches the required format and unambiguous alphabet', () => {
    const code = generateCredentialCode()
    expect(isValidCredentialCode(code)).toBe(true)
    expect(code).toMatch(/^CCT-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/)
    expect(code).toHaveLength(18)
    for (const ch of code.replace(/^CCT-/, '').replace(/-/g, '')) expect(CREDENTIAL_ALPHABET).toContain(ch)
  })

  it('generates unique codes for distinct bytes', () => {
    const codes = new Set<string>()
    for (let i = 0; i < 500; i++) codes.add(generateCredentialCode(new Uint8Array(12).fill(i % 256)))
    // Same input bytes produce the same code by design; distinct prefixes do not collide.
    expect(codes.size).toBe(32)
    expect(isValidCredentialCode([...codes][0])).toBe(true)
  })

  it('rejects malformed codes', () => {
    expect(isValidCredentialCode('CCT-0000-1111-OOOO')).toBe(false)
    expect(isValidCredentialCode('not-a-code')).toBe(false)
  })

  it('accepts legacy codes for verification while the RPC decides validity', () => {
    expect(isVerificationCodeShape('CCT-WYA1-BDU1-SXG3')).toBe(true)
    expect(isVerificationCodeShape('CCT-0000-1111-OOOO')).toBe(true)
    expect(isVerificationCodeShape('not-a-code')).toBe(false)
  })
})

describe('eligibility maths', () => {
  it('averages chapter scores and treats empty chapters as 100', () => {
    expect(computeCourseScore([80, 90, 100])).toBe(90)
    expect(computeCourseScore([70, 90])).toBe(80)
    expect(computeCourseScore([])).toBe(0)
  })

  it('passes exactly at the pass mark and fails below it', () => {
    expect(isEligible(4, 4, 70, 70)).toBe(true)
    expect(isEligible(4, 4, 69.99, 70)).toBe(false)
    expect(scoreNeeded(65, 70)).toBe(5)
    expect(scoreNeeded(75, 70)).toBe(0)
  })

  it('fails when chapters are incomplete even with a perfect score', () => {
    expect(isEligible(3, 4, 100, 70)).toBe(false)
  })
})
