import { useMemo, useState } from 'react'
import { checkRoomB204, REFERENCE_NOW, STORED_BOOKINGS, MAINTENANCE_WINDOW, parseB204Start } from '../utils/roomB204.js'

function fmt(epochMs) {
  return new Date(epochMs).toISOString().slice(0, 16).replace('T', ' ')
}

// Converts a raw datetime-local value ("YYYY-MM-DDTHH:mm") to epoch ms.
function toEpoch(value) {
  if (!value) return NaN
  return parseB204Start(`${value}`)
}

export default function RoomB204Checker() {
  // datetime-local input; user picks any date/time, we validate against contract.
  const [startValue, setStartValue] = useState('2026-11-26T13:00')
  const [duration, setDuration] = useState('60')

  const requestedStart = toEpoch(startValue)
  // Keep raw for field-level messages; pass through to checker which validates.
  const durationNumber = duration === '' ? NaN : Number(duration)

  const result = useMemo(
    () => checkRoomB204({ requestedStart, durationMinutes: durationNumber }),
    [requestedStart, durationNumber],
  )

  const startInvalid = Number.isNaN(requestedStart)
  const durationInvalid = result.code === 'DURATION_OUT_OF_RANGE'
  const startFutureInvalid = result.code === 'START_NOT_IN_FUTURE'

  const available = result.decision === 'AVAILABLE'

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
      <div className="mb-1 flex items-center gap-2">
        <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-slate-900 text-[10px] font-bold text-white">
          B-204
        </span>
        <h2 className="text-lg font-bold tracking-tight text-slate-900">Seminar Room B-204 — Contract Checker</h2>
      </div>
      <p className="text-xs text-slate-500">
        Fixed reference time: {fmt(REFERENCE_NOW)} (campus time). Half-open intervals [start, end).
      </p>

      {/* Stored bookings + maintenance, read-only */}
      <div className="mt-4 grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
        <div className="rounded-lg bg-slate-50 p-3">
          <p className="font-semibold text-slate-700">Existing bookings</p>
          <ul className="mt-1 list-inside list-disc text-slate-600">
            {STORED_BOOKINGS.map((b, i) => (
              <li key={i}>{fmt(b.start)} – {fmt(b.end)}</li>
            ))}
          </ul>
        </div>
        <div className="rounded-lg bg-amber-50 p-3">
          <p className="font-semibold text-amber-800">Maintenance window</p>
          <p className="mt-1 text-amber-700">{fmt(MAINTENANCE_WINDOW.start)} – {fmt(MAINTENANCE_WINDOW.end)}</p>
        </div>
      </div>

      {/* Inputs */}
      <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="b204-start" className="mb-1.5 block text-sm font-semibold text-slate-700">
            Requested start
          </label>
          <input
            id="b204-start"
            type="datetime-local"
            value={startValue}
            onChange={(e) => setStartValue(e.target.value)}
            className={`w-full rounded-lg border px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:ring-2 ${
              startInvalid || startFutureInvalid
                ? 'border-rose-300 focus:ring-rose-900/10'
                : 'border-slate-300 focus:ring-slate-900/10'
            }`}
          />
          {(startInvalid || startFutureInvalid) && (
            <p className="mt-1 text-xs font-medium text-rose-600" role="alert">
              {result.message}
            </p>
          )}
        </div>
        <div>
          <label htmlFor="b204-duration" className="mb-1.5 block text-sm font-semibold text-slate-700">
            Duration (minutes, 1–120)
          </label>
          <input
            id="b204-duration"
            type="number"
            min="1"
            max="120"
            step="1"
            value={duration}
            onChange={(e) => setDuration(e.target.value)}
            className={`w-full rounded-lg border px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:ring-2 ${
              durationInvalid
                ? 'border-rose-300 focus:ring-rose-900/10'
                : 'border-slate-300 focus:ring-slate-900/10'
            }`}
          />
          {durationInvalid && (
            <p className="mt-1 text-xs font-medium text-rose-600" role="alert">
              {result.message}
            </p>
          )}
        </div>
      </div>

      {/* Decision output */}
      <div
        className={`mt-5 rounded-xl border p-4 ${
          available ? 'border-emerald-200 bg-emerald-50' : 'border-rose-200 bg-rose-50'
        }`}
        aria-live="polite"
      >
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
              available ? 'bg-emerald-500 text-white' : 'bg-rose-500 text-white'
            }`}
          >
            {result.decision}
          </span>
          <code className="rounded bg-slate-900/5 px-2 py-0.5 text-xs font-semibold text-slate-700">
            {result.code}
          </code>
        </div>
        <p className={`mt-2 text-sm font-medium ${available ? 'text-emerald-800' : 'text-rose-800'}`}>
          {result.message}
        </p>
        <p className={`mt-0.5 text-xs ${available ? 'text-emerald-700' : 'text-rose-700'}`}>
          {result.reason}
        </p>
        {result.requestedEnd && !startInvalid && !startFutureInvalid && !durationInvalid && (
          <p className="mt-1 text-xs text-slate-500">
            Requested slot: {fmt(requestedStart)} – {fmt(result.requestedEnd)} (campus time)
          </p>
        )}
      </div>
    </div>
  )
}
