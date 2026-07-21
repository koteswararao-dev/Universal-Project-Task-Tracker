/**
 * MySQL / Sequelize sometimes returns JSON columns as strings (or double-encoded).
 * Always normalize to a real object/array before use.
 */
const parseJsonField = (value, fallback = null) => {
  if (value == null) return fallback;
  if (typeof value === 'object') return value;
  if (typeof value !== 'string') return fallback;

  const trimmed = value.trim();
  if (!trimmed) return fallback;

  try {
    let parsed = JSON.parse(trimmed);
    // Handle accidental double-encoding: "\"{...}\"" or "{\"a\":1}" already parsed once to string
    if (typeof parsed === 'string') {
      try {
        parsed = JSON.parse(parsed);
      } catch {
        /* keep string parse result only if first parse failed into usable object */
      }
    }
    return parsed;
  } catch {
    return fallback;
  }
};

module.exports = { parseJsonField };
