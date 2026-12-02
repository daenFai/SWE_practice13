// Legacy boolean adapter — delegates to the canonical checkAvailability.
// Existing imports of canBook keep working; new code should import checkAvailability directly.
import { checkAvailability } from './src/utils/availability.js'

export function canBook({ start, end, now = 540, blocked = false, bookings = [] }) {
  const result = checkAvailability({
    start,
    end,
    now,
    room: { blocked, bookings },
  })
  return result.available
}

export { checkAvailability }
