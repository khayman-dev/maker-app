/**
 * Date acquired, with how much of it is known (requirements Section 6).
 * Stored as a date plus a precision. Month and year precision store the
 * first day of the month or year.
 */
export type DatePrecision = "day" | "month" | "year";

const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Shows a stored date at its precision: "2023", "May 2023", or "May 5, 2023". */
export function formatDateAcquired(date: string | null, precision: string | null): string | null {
  if (!date) return null;
  const [y, m, d] = date.split("-").map(Number);
  if (!y) return null;
  if (precision === "year") return String(y);
  if (precision === "month") return `${months[m - 1]} ${y}`;
  return `${months[m - 1]} ${d}, ${y}`;
}

/**
 * Reads the date fields from the edit form into a stored date.
 * `value` is "2023" for a year, "2023-05" for a month, or "2023-05-05" for a day.
 */
export function readDateAcquired(
  precision: DatePrecision,
  value: string,
  today = new Date(),
): { ok: true; date: string | null; precision: DatePrecision | null } | { ok: false; error: string } {
  const v = value.trim();
  if (v === "") return { ok: true, date: null, precision: null };

  const thisYear = today.getFullYear();
  const check = (y: number, m = 1, d = 1) => {
    const when = new Date(Date.UTC(y, m - 1, d));
    if (when.getUTCFullYear() !== y || when.getUTCMonth() !== m - 1 || when.getUTCDate() !== d) return false;
    return y >= 1900 && y <= thisYear;
  };
  const pad = (n: number) => String(n).padStart(2, "0");

  if (precision === "year") {
    const m = /^(\d{4})$/.exec(v);
    if (!m || !check(Number(m[1]))) return { ok: false, error: `Enter a year from 1900 to ${thisYear}.` };
    return { ok: true, date: `${m[1]}-01-01`, precision };
  }
  if (precision === "month") {
    const m = /^(\d{4})-(\d{2})$/.exec(v);
    if (!m || !check(Number(m[1]), Number(m[2]))) return { ok: false, error: "Choose a month and year." };
    return { ok: true, date: `${m[1]}-${m[2]}-01`, precision };
  }
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  if (!m || !check(Number(m[1]), Number(m[2]), Number(m[3]))) return { ok: false, error: "Choose a date." };
  return { ok: true, date: `${m[1]}-${pad(Number(m[2]))}-${pad(Number(m[3]))}`, precision };
}

/** The form value for a stored date at its precision. */
export function dateFormValue(date: string | null, precision: string | null): string {
  if (!date) return "";
  if (precision === "year") return date.slice(0, 4);
  if (precision === "month") return date.slice(0, 7);
  return date.slice(0, 10);
}
