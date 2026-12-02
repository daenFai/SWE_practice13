// Regression test: booking.js canBook must delegate to checkAvailability
// with identical decisions, and the new end>1440 boundary (END_BEYOND_DAY)
// is enforced by both paths. Verifies AC5 (no fixture mutation).
import { strict as assert } from 'node:assert'
import { canBook } from '../booking.js'
import { checkAvailability } from '../src/utils/availability.js'
import { rooms } from '../src/data/rooms.js'

const NOW = 540
const before = JSON.stringify(rooms)
const engineeringLab = rooms.find((r) => r.id === 'eng-110')
const blockedRoom = rooms.find((r) => r.id === 'art-012')

// Adapter so both functions receive the same logical inputs.
function check({ start, end, blocked = false, bookings }) {
  const room = { blocked, bookings }
  const bool = canBook({ start, end, now: NOW, blocked, bookings: bookings ?? [] })
  const structured = checkAvailability({ start, end, now: NOW, room })
  return { bool, structured }
}

const cases = [
  // label, args, expectedBool, expectedCode
  { name: 'Touching endpoints allowed', args: { start: 660, end: 720, bookings: [{ start: 600, end: 660 }] }, bool: true, code: 'AVAILABLE' },
  { name: 'Overlap rejected', args: { start: 630, end: 690, bookings: [{ start: 600, end: 660 }] }, bool: false, code: 'OVERLAP' },
  { name: 'Blocked room rejected', args: { start: 660, end: 720, blocked: true, bookings: [] }, bool: false, code: 'ROOM_BLOCKED' },
  { name: 'Exactly 120 min allowed', args: { start: 720, end: 840, bookings: [] }, bool: true, code: 'AVAILABLE' },
  { name: '121 min rejected', args: { start: 720, end: 841, bookings: [] }, bool: false, code: 'TOO_LONG', reason: 'Bookings cannot be longer than 120 minutes.' },
  { name: 'Zero duration rejected', args: { start: 720, end: 720, bookings: [] }, bool: false, code: 'INVALID_DURATION' },
  { name: 'Negative duration rejected', args: { start: 750, end: 720, bookings: [] }, bool: false, code: 'INVALID_DURATION' },
  { name: 'Start in past rejected', args: { start: 540, end: 570, bookings: [] }, bool: false, code: 'START_IN_PAST' },
  { name: 'End beyond day rejected', args: { start: 1380, end: 1441, bookings: [] }, bool: false, code: 'END_BEYOND_DAY' },
]

let passed = 0
for (const c of cases) {
  const { bool, structured } = check(c.args)
  assert.equal(bool, c.bool, `${c.name}: canBook returned ${bool}, expected ${c.bool}`)
  assert.equal(structured.code, c.code, `${c.name}: checkAvailability code ${structured.code}, expected ${c.code}`)
  assert.equal(structured.available, c.bool, `${c.name}: structured.available must match canBook boolean`)
  if (c.reason) {
    assert.equal(structured.reason, c.reason, `${c.name}: unexpected reason "${structured.reason}"`)
  }
  console.log(`${c.name}: PASS — canBook=${bool}, code=${structured.code}`)
  passed++
}

// AC5: fixtures untouched by all checks.
assert.equal(JSON.stringify(rooms), before, 'AC5: room data must remain unchanged')
console.log('AC5 fixture-immutability check: PASS')

// Smoke-check the real fixtures too — delegate must agree on real room data.
const realCases = [
  { room: engineeringLab, start: 660, end: 720 },
  { room: engineeringLab, start: 630, end: 690 },
  { room: blockedRoom, start: 660, end: 720 },
]
for (const rc of realCases) {
  const bool = canBook({ start: rc.start, end: rc.end, now: NOW, blocked: rc.room.blocked, bookings: rc.room.bookings })
  const structured = checkAvailability({ start: rc.start, end: rc.end, now: NOW, room: rc.room })
  assert.equal(bool, structured.available, `fixture ${rc.room.id}: canBook must match checkAvailability`)
}
console.log(`Real-fixture consistency: PASS (${realCases.length} rooms)`)

assert.equal(JSON.stringify(rooms), before, 'AC5: room data unchanged after real-fixture checks')
console.log(`Delegation consistency tests passed: ${passed}/${cases.length}`)
