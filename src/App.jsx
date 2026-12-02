import { useEffect, useMemo, useState } from 'react'
import { rooms as initialRooms } from './data/rooms.js'
import { checkAvailability, fmt, parseTime } from './utils/availability.js'
import { explainAvailability } from './services/explain.js'
import Timeline from './components/Timeline.jsx'
import RoomB204Checker from './components/RoomB204Checker.jsx'

export default function App() {
  // Rooms state is never mutated by checking — AC5: no changes to existing data.
  const [rooms] = useState(initialRooms)
  const [selectedRoomId, setSelectedRoomId] = useState(rooms[0].id)
  const [startTime, setStartTime] = useState('09:30')
  const [duration, setDuration] = useState(60)

  // Optional AI explanation state (secondary to the deterministic result).
  const [explanation, setExplanation] = useState(null)
  const [explaining, setExplaining] = useState(false)

  // current minute-of-day, updates every 30s so the "now" line stays fresh
  const [now, setNow] = useState(currentMinutes())
  useEffect(() => {
    const id = setInterval(() => setNow(currentMinutes()), 30000)
    return () => clearInterval(id)
  }, [])

  const selectedRoom = useMemo(
    () => rooms.find((room) => room.id === selectedRoomId) ?? rooms[0],
    [rooms, selectedRoomId],
  )

  const startMin = parseTime(startTime)
  const durationText = String(duration).trim()
  const durationNum = durationText === '' ? NaN : Number(durationText)
  const endMin =
    Number.isNaN(startMin) || !Number.isFinite(durationNum)
      ? NaN
      : startMin + durationNum

  // Run the check reactively so the result + timeline update as the user types.
  const result = useMemo(() => {
    if (Number.isNaN(startMin)) {
      return { available: false, code: 'INVALID_TIME', reason: 'Enter a valid start time in HH:MM format.' }
    }
    if (!Number.isFinite(durationNum)) {
      return { available: false, code: 'INVALID_DURATION', reason: 'Enter a duration in minutes (1–120).' }
    }
    return checkAvailability({ start: startMin, end: endMin, now, room: selectedRoom })
  }, [startMin, durationNum, endMin, now, selectedRoom])

  const durationError = result.code === 'TOO_LONG' || result.code === 'INVALID_DURATION'

  const candidate =
    !Number.isNaN(startMin) && !Number.isNaN(endMin) && endMin > startMin
      ? { start: startMin, end: endMin, available: result.available }
      : null

  // Clear stale explanation whenever inputs change (room, time, duration).
  useEffect(() => {
    setExplanation(null)
  }, [selectedRoomId, startTime, duration])

  async function handleExplain() {
    if (Number.isNaN(startMin) || !candidate) return
    setExplaining(true)
    try {
      const out = await explainAvailability(
        buildExplainInput({ selectedRoom, startMin, endMin, result }),
      )
      setExplanation(out)
    } finally {
      setExplaining(false)
    }
  }

  const durationOptions = [30, 60, 90, 120]

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-100 to-slate-50">
      <div className="mx-auto max-w-3xl px-4 py-8 sm:py-12">
        {/* Header */}
        <header className="mb-8 text-center">
          <div className="mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-900 text-white">
            <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 12l9-9 9 9M5 10v10a1 1 0 001 1h3v-6h6v6h3a1 1 0 001-1V10" />
            </svg>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Smart Campus Room Availability
          </h1>
          <p className="mt-2 text-sm text-slate-600 sm:text-base">
            Check whether a campus room is free for your desired time slot.
          </p>
          <p className="mt-1 text-xs font-medium text-slate-400">
            Current time: {fmt(now)} · Sample data only
          </p>
        </header>

        {/* Card */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          {/* Room selector */}
          <label className="mb-1.5 block text-sm font-semibold text-slate-700">Select a room</label>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {rooms.map((room) => {
              const active = room.id === selectedRoomId
              return (
                <button
                  key={room.id}
                  type="button"
                  onClick={() => setSelectedRoomId(room.id)}
                  className={`group flex items-start justify-between rounded-xl border p-3 text-left transition-all ${
                    active
                      ? 'border-slate-900 bg-slate-50 ring-1 ring-slate-900'
                      : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">{room.name}</p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {room.building} · {room.capacity} seats
                    </p>
                  </div>
                  {room.blocked ? (
                    <span className="ml-2 shrink-0 rounded-full bg-red-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-red-600">
                      Blocked
                    </span>
                  ) : (
                    <span className="ml-2 shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-600">
                      Open
                    </span>
                  )}
                </button>
              )
            })}
          </div>

          {/* Time inputs */}
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="start-time" className="mb-1.5 block text-sm font-semibold text-slate-700">
                Start time
              </label>
              <input
                id="start-time"
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10"
              />
            </div>
            <div>
              <label htmlFor="custom-duration" className="mb-1.5 block text-sm font-semibold text-slate-700">
                Duration (1–120 min)
              </label>
              <div className="flex gap-2">
                {durationOptions.map((durationMinutes) => (
                  <button
                    key={durationMinutes}
                    type="button"
                    onClick={() => setDuration(durationMinutes)}
                    className={`flex-1 rounded-lg border py-2.5 text-sm font-semibold transition ${
                      durationNum === durationMinutes
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-300 text-slate-700 hover:border-slate-400'
                    }`}
                  >
                    {durationMinutes}m
                  </button>
                ))}
                <input
                  id="custom-duration"
                  type="number"
                  min="1"
                  max="120"
                  step="1"
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                  aria-label="Duration in minutes"
                  aria-invalid={durationError}
                  className={`w-20 rounded-lg border px-2.5 py-2.5 text-center text-sm text-slate-900 outline-none transition focus:ring-2 ${
                    durationError
                      ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-900/10'
                      : 'border-slate-300 focus:border-slate-900 focus:ring-slate-900/10'
                  }`}
                />
              </div>
              {durationError && (
                <p className="mt-1 text-xs font-medium text-rose-600" role="alert">
                  {result.reason}
                </p>
              )}
            </div>
          </div>

          {/* Summary line */}
          <div className="mt-4 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
            {Number.isNaN(startMin) || Number.isNaN(endMin) || durationNum <= 0 ? (
              <span>Enter a valid start time and positive duration to see your slot summary.</span>
            ) : (
              <span>
                Requested slot: <strong className="text-slate-900">{fmt(startMin)}–{fmt(endMin)}</strong> ({durationNum} min) on{' '}
                <strong className="text-slate-900">{selectedRoom.name}</strong>
              </span>
            )}
          </div>

          {/* Timeline */}
          <div className="mt-6">
            <Timeline
              bookings={selectedRoom.bookings}
              candidate={candidate}
              now={now}
              blocked={selectedRoom.blocked}
            />
          </div>

          {/* Result panel */}
          <div
            aria-live="polite"
            className={`mt-6 flex items-start gap-3 rounded-xl border p-4 transition-all ${
              result.available
                ? 'border-emerald-200 bg-emerald-50'
                : 'border-rose-200 bg-rose-50'
            }`}
          >
            <div
              className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                result.available ? 'bg-emerald-500' : 'bg-rose-500'
              }`}
            >
              {result.available ? (
                <svg className="h-4 w-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              ) : (
                <svg className="h-4 w-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p
                className={`text-base font-bold ${
                  result.available ? 'text-emerald-800' : 'text-rose-800'
                }`}
              >
                {result.available ? 'Available' : 'Unavailable'}
              </p>
              <p
                className={`mt-0.5 text-sm ${
                  result.available ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                {result.reason}
              </p>
            </div>
          </div>

          {/* Optional AI explanation (Feature AC5: clearly separated, secondary) */}
          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                AI explanation
              </p>
              <button
                type="button"
                onClick={handleExplain}
                disabled={explaining || Number.isNaN(startMin) || !candidate}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-slate-400 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {explaining ? 'Explaining…' : 'Explain availability'}
              </button>
            </div>
            {explanation && (
              <div className="mt-3">
                <p className="text-sm text-slate-700">{explanation.explanation}</p>
                <p className="mt-1 text-[10px] font-medium uppercase tracking-wide text-slate-400">
                  Source: {explanation.source}
                </p>
              </div>
            )}
          </div>

          {/* AC5 note */}
          <p className="mt-4 text-center text-xs text-slate-400">
            Checking availability does not create or modify any booking.
          </p>
        </div>

        <footer className="mt-6 text-center text-xs text-slate-400">
          Fictional sample data for demonstration purposes only.
        </footer>

        {/* Room B-204 contract checker (separate fixed-data contract) */}
        <div className="mt-10">
          <RoomB204Checker />
        </div>
      </div>
    </div>
  )
}

function currentMinutes() {
  const d = new Date()
  return d.getHours() * 60 + d.getMinutes()
}

export function buildExplainInput({ selectedRoom, startMin, endMin, result }) {
  return {
    roomLabel: selectedRoom.name,
    startLabel: fmt(startMin),
    endLabel: fmt(endMin),
    available: result.available,
    code: result.code,
    reason: result.reason,
  }
}
