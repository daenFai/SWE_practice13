import { strict as assert } from 'node:assert'
import { rooms } from '../src/data/rooms.js'
import { checkAvailability } from '../src/utils/availability.js'

const now = 540
const engineeringLab = rooms.find((room) => room.id === 'eng-110')
const blockedRoom = rooms.find((room) => room.id === 'art-012')
const before = JSON.stringify(rooms)

const checks = [
  { ac: 'AC1', name: 'Start time is current time', room: engineeringLab, start: 540, end: 570, available: false, code: 'START_IN_PAST' },
  { ac: 'AC1', name: 'Start time at zero', room: engineeringLab, start: 0, end: 30, available: false, code: 'INVALID_START' },
  { ac: 'AC1', name: 'Start time at 1440', room: engineeringLab, start: 1440, end: 1470, available: false, code: 'INVALID_START' },
  { ac: 'AC2', name: 'Exactly 120 minutes', room: engineeringLab, start: 720, end: 840, available: true, code: 'AVAILABLE' },
  { ac: 'AC2', name: '121 minutes', room: engineeringLab, start: 720, end: 841, available: false, code: 'TOO_LONG' },
  { ac: 'AC3', name: 'Blocked room', room: blockedRoom, start: 660, end: 720, available: false, code: 'ROOM_BLOCKED' },
  { ac: 'AC4', name: 'Touching endpoints', room: engineeringLab, start: 660, end: 720, available: true, code: 'AVAILABLE' },
  { ac: 'AC4', name: 'Overlapping interval', room: engineeringLab, start: 630, end: 690, available: false, code: 'OVERLAP' },
]

for (const check of checks) {
  const result = checkAvailability({ ...check, now })
  assert.equal(result.available, check.available, `${check.ac}: ${check.name}`)
  assert.equal(result.code, check.code, `${check.ac}: ${check.name}`)
  console.log(`${check.ac} ${check.name}: PASS — ${result.code}`)
}

assert.equal(JSON.stringify(rooms), before, 'AC5: room data must remain unchanged')
console.log('AC5 Read-only check: PASS')
console.log(`Automated checks passed: ${checks.length}/${checks.length}`)
