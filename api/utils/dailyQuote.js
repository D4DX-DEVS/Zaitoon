// Date helpers for the daily quote. Dates are calendar days as 'YYYY-MM-DD'
// strings so a quote is tied to a day, not to a server timezone.

function isValidDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value);
}

// Used when the app doesn't send its local date (most users are in India).
function todayInIndia() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
}

// Same index for everyone on a given day, moving to the next quote each day.
function rotationIndex(date, poolSize) {
  const dayNumber = Math.floor(Date.parse(`${date}T00:00:00Z`) / 86400000);
  return ((dayNumber % poolSize) + poolSize) % poolSize;
}

module.exports = { isValidDate, todayInIndia, rotationIndex };
