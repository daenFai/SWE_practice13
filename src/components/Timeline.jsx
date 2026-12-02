import { fmt } from '../utils/availability.js'

// Visual 24-hour timeline showing existing bookings and the candidate slot.
// 0–1440 mapped to 0–100% width.

const DAY_START = 0
const DAY_END = 1440

export default function Timeline({ bookings, candidate, now, blocked }) {
  const toPct = (min) => ((min - DAY_START) / (DAY_END - DAY_START)) * 100

  const nowPct = toPct(now)
  const ticks = []
  for (let h = 0; h <= 24; h += 3) {
    ticks.push({ min: h * 60, pct: toPct(h * 60), label: fmt(h * 60) })
  }

  return (
    <div className="w-full">
      <div className="mb-2 flex items-center justify-between text-xs font-medium text-slate-500">
        <span>Daily schedule (00:00 – 24:00)</span>
        {blocked && (
          <span className="rounded-full bg-red-50 px-2 py-0.5 font-semibold text-red-600">
            Room blocked
          </span>
        )}
      </div>

      {/* Track */}
      <div className="relative h-14 w-full overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
        {/* hour gridlines */}
        {ticks.map((t) => (
          <div
            key={t.min}
            className="absolute top-0 bottom-0 border-l border-slate-200"
            style={{ left: `${t.pct}%` }}
          />
        ))}

        {/* existing bookings */}
        {bookings.map((bk) => (
          <div
            key={bk.id}
            className="absolute top-1 bottom-1 flex items-center justify-center overflow-hidden rounded bg-slate-400/80 px-1 text-[10px] font-medium text-white"
            style={{ left: `${toPct(bk.start)}%`, width: `${toPct(bk.end) - toPct(bk.start)}%` }}
            title={`${fmt(bk.start)}–${fmt(bk.end)}${bk.label ? ' · ' + bk.label : ''}`}
          >
            <span className="truncate">{bk.label}</span>
          </div>
        ))}

        {/* candidate slot */}
        {candidate && (
          <div
            className={`absolute top-1 bottom-1 flex items-center justify-center overflow-hidden rounded border-2 px-1 text-[10px] font-bold ${
              candidate.available
                ? 'border-emerald-500 bg-emerald-200/70 text-emerald-800'
                : 'border-rose-500 bg-rose-200/70 text-rose-800'
            }`}
            style={{ left: `${toPct(candidate.start)}%`, width: `${toPct(candidate.end) - toPct(candidate.start)}%` }}
          >
            <span className="truncate">You</span>
          </div>
        )}

        {/* now marker */}
        {nowPct >= 0 && nowPct <= 100 && (
          <div
            className="absolute top-0 bottom-0 w-0.5 bg-blue-500"
            style={{ left: `${nowPct}%` }}
            title={`Now: ${fmt(now)}`}
          >
            <div className="absolute -top-0.5 left-1/2 h-2 w-2 -translate-x-1/2 rounded-full bg-blue-500" />
          </div>
        )}
      </div>

      {/* hour labels */}
      <div className="relative mt-1 h-4 w-full">
        {ticks.map((t) => (
          <span
            key={t.min}
            className="absolute -translate-x-1/2 text-[10px] text-slate-400"
            style={{ left: `${t.pct}%` }}
          >
            {t.label}
          </span>
        ))}
      </div>

      {/* legend */}
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-3 w-3 rounded bg-slate-400" /> Existing booking
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-3 w-3 rounded border-2 border-emerald-500 bg-emerald-200/70" />
          Your slot — available
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-3 w-3 rounded border-2 border-rose-500 bg-rose-200/70" />
          Your slot — unavailable
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-3 w-0.5 bg-blue-500" /> Now
        </span>
      </div>
    </div>
  )
}
