// A day is the reader's own calendar day. `toISOString()` names the UTC day,
// which is still yesterday in the morning east of Greenwich.
const pad = (number) => String(number).padStart(2, '0');

// How a date field arrives: the day alone, or that day at UTC midnight.
const DAY_ONLY = /^(\d{4})-(\d{2})-(\d{2})(?:T00:00(?::00(?:\.0+)?)?(?:Z|\+00:00))?$/;

/** The calendar day of a moment, as YYYY-MM-DD, where the reader is. */
export const localDay = (now = new Date()) => {
  const date = new Date(now);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

/** A day-only value as that same day here; anything else as the moment it names. */
export const asDate = (value) => {
  const day = DAY_ONLY.exec(String(value));
  return day ? new Date(Number(day[1]), Number(day[2]) - 1, Number(day[3])) : new Date(value);
};

/** True for a value that names a day and no time of day: print no clock for it. */
export const isDayOnly = (value) => DAY_ONLY.test(String(value));

/** Calendar days from `now` to a day-only value; elapsed days to a real moment. */
export const daysAway = (value, now = Date.now()) => {
  const day = DAY_ONLY.exec(String(value));
  if (!day) return (Date.parse(value) - new Date(now).getTime()) / 86_400_000;
  return (Date.UTC(Number(day[1]), Number(day[2]) - 1, Number(day[3])) - Date.parse(localDay(now))) / 86_400_000;
};
