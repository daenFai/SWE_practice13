// Pure validation for the optional "Explain availability" feature.
// checkAvailability() remains the single source of booking rules; these
// helpers only validate the adapter's input and output shapes.

export const REASON_CODES = [
  'AVAILABLE',
  'INVALID_START',
  'START_IN_PAST',
  'INVALID_END',
  'INVALID_DURATION',
  'END_BEYOND_DAY',
  'TOO_LONG',
  'ROOM_BLOCKED',
  'OVERLAP',
]

const MAX_FIELD = 120
const MAX_EXPLANATION = 160
const TIME_RE = /^\d{2}:\d{2}$/

function isNonEmptyString(v) {
  return typeof v === 'string' && v.trim().length > 0
}

function hasControlChars(s) {
  // Reject newlines, tabs, and other C0 control characters.
  return /[\u0000-\u001F\u007F]/.test(s)
}

// Phrases that signal "the slot is open" vs "the slot is taken".
const OPEN_PHRASES = ['available', 'free', 'open']
const CLOSED_PHRASES = ['unavailable', 'not available', 'taken', 'booked', 'blocked', 'occupied', 'reserved']

function containsPhrase(lower, phrase) {
  // Use word boundaries for single words; substring for multi-word phrases.
  if (phrase.includes(' ')) return lower.includes(phrase)
  return new RegExp(`\\b${phrase}\\b`).test(lower)
}

// "not free" / "not open" / "not available" negates an open phrase.
// `\bnot\b` avoids matching "cannot", so "cannot be booked" is NOT a negation.
function hasNegatedPhrase(lower, phrase) {
  if (!containsPhrase(lower, phrase)) return false
  const re = new RegExp(`\\bnot\\b\\s+(?:\\w+\\s+){0,2}${phrase}`)
  return re.test(lower)
}

function statusContradicts(explanation, input) {
  const lower = explanation.toLowerCase()

  const openMentions = OPEN_PHRASES.filter((p) => containsPhrase(lower, p))
  const closedMentions = CLOSED_PHRASES.filter((p) => containsPhrase(lower, p))

  if (input.available) {
    // Decision is AVAILABLE; contradicting if any closed phrase appears
    // without being negated, or any open phrase is negated.
    const closedUnnegated = closedMentions.filter((p) => !hasNegatedPhrase(lower, p))
    const openNegated = openMentions.filter((p) => hasNegatedPhrase(lower, p))
    return closedUnnegated.length > 0 || openNegated.length > 0
  }

  // Decision is UNAVAILABLE; contradicting if any open phrase appears
  // without being negated, or any closed phrase is negated ("not booked").
  const openUnnegated = openMentions.filter((p) => !hasNegatedPhrase(lower, p))
  const closedNegated = closedMentions.filter((p) => hasNegatedPhrase(lower, p))
  return openUnnegated.length > 0 || closedNegated.length > 0
}

/**
 * Validate adapter input before any LLM call.
 * @param {unknown} input
 * @returns {{ valid: boolean, error?: string }}
 */
export function validateExplainInput(input) {
  if (!input || typeof input !== 'object') {
    return { valid: false, error: 'Input must be an object.' }
  }
  const { roomLabel, startLabel, endLabel, available, code, reason } = input

  for (const [name, value] of [
    ['roomLabel', roomLabel],
    ['startLabel', startLabel],
    ['endLabel', endLabel],
    ['reason', reason],
  ]) {
    if (!isNonEmptyString(value)) {
      return { valid: false, error: `${name} must be a non-empty string.` }
    }
    if (value.trim().length > MAX_FIELD) {
      return { valid: false, error: `${name} must be at most ${MAX_FIELD} characters.` }
    }
  }

  if (!TIME_RE.test(startLabel.trim())) {
    return { valid: false, error: 'startLabel must be HH:MM.' }
  }
  if (!TIME_RE.test(endLabel.trim())) {
    return { valid: false, error: 'endLabel must be HH:MM.' }
  }

  if (typeof available !== 'boolean') {
    return { valid: false, error: 'available must be a boolean.' }
  }

  if (!REASON_CODES.includes(code)) {
    return { valid: false, error: 'code must be a valid ReasonCode.' }
  }

  return { valid: true }
}

/**
 * Validate adapter output. Rejects malformed or contradictory explanations.
 * @param {unknown} explanation
 * @param {{ available: boolean, code: string }} input
 * @returns {{ valid: boolean, error?: string }}
 */
export function validateExplainOutput(explanation, input) {
  if (typeof explanation !== 'string') {
    return { valid: false, error: 'explanation must be a string.' }
  }
  const trimmed = explanation.trim()
  if (trimmed.length < 1 || trimmed.length > MAX_EXPLANATION) {
    return { valid: false, error: `explanation must be 1..${MAX_EXPLANATION} chars.` }
  }
  if (hasControlChars(explanation)) {
    return { valid: false, error: 'explanation must not contain control chars.' }
  }
  if (statusContradicts(trimmed, input)) {
    return { valid: false, error: 'explanation contradicts the availability status.' }
  }
  return { valid: true }
}
