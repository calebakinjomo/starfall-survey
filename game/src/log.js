// The mission log: every find, stamped with the mission clock.
//
// The log is the game's memory — it is drawn on screen at all times, and it
// is what makes a screenshot read as exploration rather than just flying.
// Entries are kept short so five of them fit in the HUD panel.

/** A fresh, empty log. */
export function createLog() {
  return { entries: [] };
}

/** Mission clock as mm:ss. */
export function clockText(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const m = String(Math.floor(total / 60)).padStart(2, '0');
  const s = String(total % 60).padStart(2, '0');
  return `${m}:${s}`;
}

/** Add one stamped entry; keeps the last eight. */
export function addLog(log, clock, text) {
  log.entries.push({ t: clockText(clock), text });
  if (log.entries.length > 8) log.entries.shift();
}

/** The last n entries, oldest first, for the HUD panel. */
export function recentLog(log, n) {
  return log.entries.slice(-n);
}
