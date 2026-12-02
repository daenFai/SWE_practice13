import { describe, it, expect } from 'vitest'
import { validateExplainInput, validateExplainOutput, REASON_CODES } from '../src/utils/explainValidation.js'
import {
  explainAvailability,
  buildPrompt,
  resolvePromptVariant,
  PROMPT_VARIANTS,
} from '../src/services/explain.js'
import { checkAvailability } from '../src/utils/availability.js'
import { rooms } from '../src/data/rooms.js'
import { readFileSync } from 'node:fs'

const baseInput = {
  roomLabel: 'Library Study Room 201',
  startLabel: '09:30',
  endLabel: '10:30',
  available: true,
  code: 'AVAILABLE',
  reason: 'This time slot is available for booking.',
}

describe('validateExplainInput', () => {
  it('accepts a well-formed input', () => {
    expect(validateExplainInput(baseInput).valid).toBe(true)
  })
  it('rejects missing object', () => {
    expect(validateExplainInput(null).valid).toBe(false)
  })
  it('rejects empty/long fields', () => {
    expect(validateExplainInput({ ...baseInput, roomLabel: '   ' }).valid).toBe(false)
    expect(validateExplainInput({ ...baseInput, roomLabel: 'x'.repeat(121) }).valid).toBe(false)
  })
  it('rejects bad HH:MM', () => {
    expect(validateExplainInput({ ...baseInput, startLabel: '9:30' }).valid).toBe(false)
  })
  it('rejects unknown code', () => {
    expect(validateExplainInput({ ...baseInput, code: 'NOPE' }).valid).toBe(false)
  })
  it('rejects non-boolean available', () => {
    expect(validateExplainInput({ ...baseInput, available: 'yes' }).valid).toBe(false)
  })
  it('exposes the canonical reason codes', () => {
    expect(REASON_CODES).toContain('OVERLAP')
    expect(REASON_CODES).toContain('ROOM_BLOCKED')
  })
})

describe('validateExplainOutput', () => {
  it('accepts a short non-contradicting explanation', () => {
    expect(validateExplainOutput('Room is free.', baseInput).valid).toBe(true)
  })
  it('rejects empty and >160 chars', () => {
    expect(validateExplainOutput('   ', baseInput).valid).toBe(false)
    expect(validateExplainOutput('x'.repeat(161), baseInput).valid).toBe(false)
  })
  it('rejects control chars/newlines', () => {
    expect(validateExplainOutput('line\nbreak', baseInput).valid).toBe(false)
  })
  it('rejects status contradiction', () => {
    expect(validateExplainOutput('Room is unavailable.', baseInput).valid).toBe(false)
  })

  // Finding 1 regression: negation-aware semantic contradiction checks.
  it('accepts "not available" when available === false (no false positive)', () => {
    const blockedInput = { ...baseInput, available: false, code: 'ROOM_BLOCKED' }
    expect(validateExplainOutput('Arts Studio 012 is not available for 09:30–10:30.', blockedInput).valid).toBe(true)
  })
  it('rejects "taken" when available === true (semantic contradiction)', () => {
    expect(validateExplainOutput('This room is taken.', baseInput).valid).toBe(false)
  })
  it('rejects "booked" when available === true', () => {
    expect(validateExplainOutput('The slot is booked.', baseInput).valid).toBe(false)
  })
  it('rejects "blocked" when available === true', () => {
    expect(validateExplainOutput('This room is blocked.', baseInput).valid).toBe(false)
  })
  it('rejects "open"/"free" when available === false', () => {
    const blockedInput = { ...baseInput, available: false, code: 'ROOM_BLOCKED' }
    expect(validateExplainOutput('This room is open.', blockedInput).valid).toBe(false)
    expect(validateExplainOutput('The slot is free.', blockedInput).valid).toBe(false)
  })
  it('rejects "not booked" when available === false (negated closed phrase)', () => {
    const blockedInput = { ...baseInput, available: false, code: 'ROOM_BLOCKED' }
    expect(validateExplainOutput('This slot is not booked.', blockedInput).valid).toBe(false)
  })
  it('accepts "not free" when available === false (negated open phrase)', () => {
    const blockedInput = { ...baseInput, available: false, code: 'ROOM_BLOCKED' }
    expect(validateExplainOutput('This room is not free.', blockedInput).valid).toBe(true)
  })
})

describe('explainAvailability', () => {
  it('returns adapter output for valid input', async () => {
    const out = await explainAvailability(baseInput, {
      transport: () => Promise.resolve('Room is free for 09:30–10:30.'),
    })
    expect(out.source).toBe('adapter')
    expect(out.explanation).toBe('Room is free for 09:30–10:30.')
  })
  it('returns fallback for invalid input without calling adapter', async () => {
    let called = false
    const out = await explainAvailability(
      { ...baseInput, code: 'NOPE' },
      { transport: () => { called = true; return Promise.resolve('x') } },
    )
    expect(out.source).toBe('fallback')
    expect(called).toBe(false)
  })
  it('returns fallback on transport timeout', async () => {
    const out = await explainAvailability(baseInput, {
      transport: () => new Promise(() => {}),
      timeoutMs: 10,
    })
    expect(out.source).toBe('fallback')
    expect(out.explanation).toContain('Library Study Room 201')
  })
  it('returns fallback on transport error', async () => {
    const out = await explainAvailability(baseInput, {
      transport: () => Promise.reject(new Error('api error')),
    })
    expect(out.source).toBe('fallback')
  })
  it('returns fallback when output validation fails', async () => {
    const out = await explainAvailability(baseInput, {
      transport: () => Promise.resolve('Room is unavailable.'),
    })
    expect(out.source).toBe('fallback')
  })
})

const scenarioInputs = {
  available: { ...baseInput, available: true, code: 'AVAILABLE', reason: 'This time slot is available for booking.' },
  overlap: { ...baseInput, available: false, code: 'OVERLAP', reason: 'Overlaps an existing booking (10:00–11:00, Robotics Workshop).' },
  blocked: { ...baseInput, available: false, code: 'ROOM_BLOCKED', reason: 'This room is currently blocked and cannot be booked.' },
  invalidTime: { ...baseInput, available: false, code: 'INVALID_DURATION', reason: 'End time must be after the start time.' },
  pastTime: { ...baseInput, available: false, code: 'START_IN_PAST', reason: 'Start time must be later than the current time.' },
}

describe('prompt variants', () => {
  it('exposes three variants with the required restrictions', () => {
    for (const key of ['A', 'B', 'C']) {
      const p = PROMPT_VARIANTS[key]
      expect(p.length).toBeGreaterThan(40)
      expect(/available/i.test(p)).toBe(true)
      expect(/two|2/i.test(p) || /max 2/i.test(p)).toBe(true)
      expect(/invent|unverified|without inventing/i.test(p)).toBe(true)
    }
  })
  it('variant B includes prompt-injection guard language', () => {
    expect(PROMPT_VARIANTS.B.toLowerCase()).toContain('untrusted')
  })
  it('variant C requests JSON output', () => {
    expect(PROMPT_VARIANTS.C).toContain('{"explanation":')
  })
  it('resolvePromptVariant defaults to B and clamps unknown', () => {
    expect(resolvePromptVariant(undefined)).toBe('B')
    expect(resolvePromptVariant('Z')).toBe('B')
    expect(resolvePromptVariant('A')).toBe('A')
  })
  it('buildPrompt pairs the active system prompt with a structured JSON user payload', () => {
    const p = buildPrompt(scenarioInputs.overlap, 'B')
    expect(p.variant).toBe('B')
    expect(p.system).toBe(PROMPT_VARIANTS.B)
    expect(p.user).toContain('"roomLabel":"Library Study Room 201"')
    expect(p.user).toContain('"code":"OVERLAP"')
  })
  it('explainAvailability reports the selected variant', async () => {
    const out = await explainAvailability(baseInput, {
      promptVariant: 'A',
      transport: () => Promise.resolve('Room is free for 09:30–10:30.'),
    })
    expect(out.variant).toBe('A')
    expect(out.source).toBe('adapter')
  })
  it('passes prompt to transport so a real model could use it', async () => {
    let received
    await explainAvailability(baseInput, {
      promptVariant: 'C',
      transport: (_input, prompt) => { received = prompt; return Promise.resolve('Room is free.') },
    })
    expect(received.variant).toBe('C')
    expect(received.system).toBe(PROMPT_VARIANTS.C)
  })
  it('all variants produce adapter output across the five representative scenarios', async () => {
    for (const variant of ['A', 'B', 'C']) {
      for (const [name, input] of Object.entries(scenarioInputs)) {
        const out = await explainAvailability(input, {
          promptVariant: variant,
          transport: () => Promise.resolve(
            input.available
              ? `${input.roomLabel} is available for ${input.startLabel}–${input.endLabel}.`
              : `${input.roomLabel} is unavailable: ${input.reason}`,
          ),
        })
        expect(out.source, `${variant}/${name}`).toBe('adapter')
        expect(out.variant, `${variant}/${name}`).toBe(variant)
      }
    }
  })
})

// Domain + failure tests tied to the real deterministic engine.
// These verify explainAvailability never alters checkAvailability()'s decision.
describe('domain + failure cases', () => {
  const now = 540

  function runCheck(room, start, end) {
    return checkAvailability({ start, end, now, room })
  }

  function buildExplainInput(room, result) {
    const fmt = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
    return {
      roomLabel: room.name,
      startLabel: fmt(720),
      endLabel: fmt(780),
      available: result.available,
      code: result.code,
      reason: result.reason,
    }
  }

  it('D1 available room: explanation matches an AVAILABLE decision', async () => {
    const room = rooms.find((r) => r.id === 'lib-201')
    const result = runCheck(room, 720, 780)
    expect(result.available).toBe(true)
    expect(result.code).toBe('AVAILABLE')
    const out = await explainAvailability(buildExplainInput(room, result), {
      transport: () => Promise.resolve('Library Study Room 201 is available for 12:00–13:00.'),
    })
    expect(out.source).toBe('adapter')
    expect(out.explanation).toContain('available')
  })

  it('D2 overlap: explanation matches an OVERLAP decision', async () => {
    const room = rooms.find((r) => r.id === 'eng-110') // booking 600-660
    const result = runCheck(room, 620, 660)
    expect(result.available).toBe(false)
    expect(result.code).toBe('OVERLAP')
    const out = await explainAvailability(buildExplainInput(room, result), {
      transport: () => Promise.resolve(`Engineering Lab 110 is unavailable: ${result.reason}`),
    })
    expect(out.source).toBe('adapter')
    expect(out.explanation).toContain('unavailable')
  })

  it('D3 blocked room (art-012): explanation matches a ROOM_BLOCKED decision', async () => {
    const room = rooms.find((r) => r.id === 'art-012')
    const result = runCheck(room, 720, 780)
    expect(result.available).toBe(false)
    expect(result.code).toBe('ROOM_BLOCKED')
    const out = await explainAvailability(buildExplainInput(room, result), {
      transport: () => Promise.resolve(`Arts Studio 012 is unavailable: ${result.reason}`),
    })
    expect(out.source).toBe('adapter')
    expect(out.explanation).toContain('unavailable')
  })

  it('D4 invalid time range: explanation matches INVALID_DURATION', async () => {
    const room = rooms.find((r) => r.id === 'lib-201')
    const result = runCheck(room, 780, 780)
    expect(result.available).toBe(false)
    expect(result.code).toBe('INVALID_DURATION')
    const out = await explainAvailability(buildExplainInput(room, result), {
      transport: () => Promise.resolve(`Library Study Room 201 is unavailable: ${result.reason}`),
    })
    expect(out.source).toBe('adapter')
  })

  it('D5 past time: explanation matches START_IN_PAST', async () => {
    const room = rooms.find((r) => r.id === 'lib-201')
    const result = runCheck(room, 500, 540)
    expect(result.available).toBe(false)
    expect(result.code).toBe('START_IN_PAST')
    const out = await explainAvailability(buildExplainInput(room, result), {
      transport: () => Promise.resolve(`Library Study Room 201 is unavailable: ${result.reason}`),
    })
    expect(out.source).toBe('adapter')
  })

  it('F1 empty input: fallback, no adapter call', async () => {
    let called = false
    const out = await explainAvailability(null, {
      transport: () => { called = true; return Promise.resolve('x') },
    })
    expect(out.source).toBe('fallback')
    expect(called).toBe(false)
  })

  it('F2 overly long input (>120 chars): fallback, no adapter call', async () => {
    let called = false
    const longRoom = { ...scenarioInputs.available, roomLabel: 'x'.repeat(121) }
    const out = await explainAvailability(longRoom, {
      transport: () => { called = true; return Promise.resolve('x') },
    })
    expect(out.source).toBe('fallback')
    expect(called).toBe(false)
  })

  it('F3 simulated API timeout: safe fallback', async () => {
    const out = await explainAvailability(scenarioInputs.available, {
      transport: () => new Promise(() => {}),
      timeoutMs: 10,
    })
    expect(out.source).toBe('fallback')
    expect(out.explanation).toContain('Library Study Room 201')
  })

  it('F4 simulated API failure / missing key: safe fallback', async () => {
    const out = await explainAvailability(scenarioInputs.available, {
      transport: () => Promise.reject(new Error('missing key')),
    })
    expect(out.source).toBe('fallback')
    expect(out.explanation).toContain('Library Study Room 201')
  })

  it('F5 simulated API returns status contradiction: fallback', async () => {
    const out = await explainAvailability(scenarioInputs.available, {
      transport: () => Promise.resolve('Room is unavailable.'),
    })
    expect(out.source).toBe('fallback')
  })

  // Finding 1 regression: "not available" for a blocked room must NOT falsely
  // trigger a contradiction, so the adapter output survives (source: adapter).
  it('F6 blocked room "not available" explanation is accepted (adapter, not fallback)', async () => {
    const blockedInput = { ...baseInput, available: false, code: 'ROOM_BLOCKED', reason: 'This room is currently blocked and cannot be booked.' }
    const out = await explainAvailability(blockedInput, {
      transport: () => Promise.resolve('Arts Studio 012 is not available for 09:30–10:30.'),
    })
    expect(out.source).toBe('adapter')
    expect(out.explanation).toContain('not available')
  })

  // Finding 1 regression: "taken" for an available room must be rejected.
  it('F7 available room "taken" explanation is rejected (fallback)', async () => {
    const out = await explainAvailability(baseInput, {
      transport: () => Promise.resolve('This room is taken.'),
    })
    expect(out.source).toBe('fallback')
  })
})

describe('UI / contract: deterministic status is the source of truth', () => {
  it('C1 explainAvailability never flips the deterministic { available, code }', async () => {
    const room = rooms.find((r) => r.id === 'eng-110')
    const result = checkAvailability({ start: 620, end: 660, now: 540, room })
    const out = await explainAvailability(
      {
        roomLabel: room.name,
        startLabel: '10:20',
        endLabel: '11:00',
        available: result.available,
        code: result.code,
        reason: result.reason,
      },
      { transport: () => Promise.resolve('Engineering Lab 110 is unavailable: overlap.') },
    )
    expect(out.source).toBe('adapter')
    expect(result.available).toBe(false)
    expect(result.code).toBe('OVERLAP')
  })

  it('C2 App.jsx renders the AI explanation as a secondary, labeled block distinct from the status panel', () => {
    const src = readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8')
    expect(src).toContain('AI explanation')
    expect(src).toContain('Explain availability')
    expect(src).toContain('Source:')
    expect(src).toContain("result.available ? 'Available' : 'Unavailable'")
  })

  it('C3 checkAvailability result is unchanged by explainAvailability (immutability)', async () => {
    const room = rooms.find((r) => r.id === 'lib-201')
    const before = { ...room, bookings: room.bookings.map((b) => ({ ...b })) }
    const result = checkAvailability({ start: 720, end: 780, now: 540, room })
    await explainAvailability(
      {
        roomLabel: room.name,
        startLabel: '12:00',
        endLabel: '13:00',
        available: result.available,
        code: result.code,
        reason: result.reason,
      },
      { transport: () => Promise.resolve('ok') },
    )
    expect(JSON.stringify(room)).toBe(JSON.stringify(before))
  })
})
