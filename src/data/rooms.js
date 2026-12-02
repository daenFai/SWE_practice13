// Fictional sample data — no real rooms or bookings.
// Times are stored as minutes-of-day (0–1440).

function deepFreeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value)
    for (const item of Object.values(value)) {
      deepFreeze(item)
    }
  }
  return value
}

export const rooms = deepFreeze([
  {
    id: 'lib-201',
    name: 'Library Study Room 201',
    building: 'Main Library',
    capacity: 8,
    blocked: false,
    bookings: [
      { id: 'b1', start: 540, end: 600, label: 'Study Group A' },   // 09:00–10:00
      { id: 'b2', start: 780, end: 840, label: 'Research Seminar' }, // 13:00–14:00
    ],
  },
  {
    id: 'eng-110',
    name: 'Engineering Lab 110',
    building: 'Engineering Block',
    capacity: 30,
    blocked: false,
    bookings: [
      { id: 'b3', start: 600, end: 660, label: 'Robotics Workshop' }, // 10:00–11:00
    ],
  },
  {
    id: 'sci-305',
    name: 'Science Seminar Room 305',
    building: 'Science Wing',
    capacity: 20,
    blocked: false,
    bookings: [
      { id: 'b4', start: 480, end: 540, label: 'Faculty Meeting' },  // 08:00–09:00
      { id: 'b5', start: 960, end: 1020, label: 'Guest Lecture' },    // 16:00–17:00
    ],
  },
  {
    id: 'art-012',
    name: 'Arts Studio 012',
    building: 'Arts Centre',
    capacity: 15,
    blocked: true, // AC3: room is blocked
    bookings: [
      { id: 'b6', start: 600, end: 660, label: 'Maintenance' },
    ],
  },
  {
    id: 'bus-220',
    name: 'Business Classroom 220',
    building: 'Business School',
    capacity: 40,
    blocked: false,
    bookings: [
      { id: 'b7', start: 630, end: 690, label: 'Case Workshop' },   // 10:30–11:30
      { id: 'b8', start: 840, end: 900, label: 'Alumni Talk' },     // 14:00–15:00
      { id: 'b9', start: 1020, end: 1080, label: 'Networking Event' }, // 17:00–18:00
    ],
  },
])
