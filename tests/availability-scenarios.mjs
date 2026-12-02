import { strict as assert } from 'node:assert'
import { rooms } from '../src/data/rooms.js'
import { checkAvailability } from '../src/utils/availability.js'

const now = 540
const engineeringLab = rooms.find((room) => room.id === 'eng-110')
const blockedRoom = rooms.find((room) => room.id === 'art-012')
const before = JSON.stringify(rooms)

const scenarios = [
  {
    name: 'Touching endpoints',
    room: engineeringLab,
    start: 660,
    end: 720,
    expected: { available: true, code: 'AVAILABLE' },
  },
  {
    name: 'Overlap',
    room: engineeringLab,
    start: 630,
    end: 690,
    expected: { available: false, code: 'OVERLAP' },
  },
  {
    name: 'Blocked room',
    room: blockedRoom,
    start: 660,
    end: 720,
    expected: { available: false, code: 'ROOM_BLOCKED' },
  },
  {
    name: 'Exactly 2 hours',
    room: engineeringLab,
    start: 720,
    end: 840,
    expected: { available: true, code: 'AVAILABLE' },
  },
  {
    name: 'Over 2 hours',
    room: engineeringLab,
    start: 720,
    end: 841,
    expected: { available: false, code: 'TOO_LONG' },
  },
  {
    name: 'Starts now',
    room: engineeringLab,
    start: 540,
    end: 570,
    expected: { available: false, code: 'START_IN_PAST' },
  },
]

for (const scenario of scenarios) {
  const result = checkAvailability({ ...scenario, now })
  assert.equal(result.available, scenario.expected.available, scenario.name)
  assert.equal(result.code, scenario.expected.code, scenario.name)
  console.log(`${scenario.name}: ${result.available ? 'Available' : 'Unavailable'} (${result.code}) — ${result.reason}`)
}

assert.equal(JSON.stringify(rooms), before, 'Availability checks must not change existing room data')
console.log('Existing room data unchanged: PASS')
console.log(`Scenarios passed: ${scenarios.length}/${scenarios.length}`)
