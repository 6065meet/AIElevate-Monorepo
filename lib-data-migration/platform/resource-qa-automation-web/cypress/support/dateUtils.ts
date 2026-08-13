const monthShort = (d: Date) => d.toLocaleString('en-US', { month: 'short' }); // e.g., "Nov"
const y4 = (d: Date) => d.getFullYear();

export const startOfMonth = (d: Date) => new Date(d.getFullYear(), d.getMonth(), 1);
export const endOfMonth = (d: Date) => new Date(d.getFullYear(), d.getMonth() + 1, 0);

const fmtMYYYY = (d: Date) => `${monthShort(d)} ${y4(d)}`;
const fmtDM = (d: Date) => `${monthShort(d)} ${String(d.getDate()).padStart(2, '0')}`;

export function buildDateFilterLabels(todayInput?: Date) {
  const today = todayInput ?? new Date();

  // Last 7 Days
  const end7 = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const start7 = new Date(end7); start7.setDate(end7.getDate() - 6);
  const last7 = `Last 7 Days (${fmtDM(start7)} – ${fmtDM(end7)})`;

  // Current Month (uses start/end internally even if label is "Mon YYYY")
  const som = startOfMonth(today);
  const eom = endOfMonth(today);
  const currMonth = `Current Month (${fmtMYYYY(today)})`;

  // Last Month
  const anyLastMonth = new Date(today.getFullYear(), today.getMonth() - 1, 15);
  const solm = startOfMonth(anyLastMonth);
  const eolm = endOfMonth(anyLastMonth);
  const lastMonth = `Last Month (${fmtMYYYY(anyLastMonth)})`;

  // Quarters (unchanged if your UI shows only months, not day bounds)
  const qIndex = Math.floor(today.getMonth() / 3);
  const qStart = new Date(today.getFullYear(), qIndex * 3, 1);
  const qEnd = new Date(today.getFullYear(), qIndex * 3 + 3, 0);
  const currentQuarter = `Current Quarter (${monthShort(qStart)} – ${monthShort(qEnd)} ${y4(qEnd)})`;

  let lqYear = today.getFullYear(), lqIdx = qIndex - 1;
  if (lqIdx < 0) { lqIdx = 3; lqYear -= 1; }
  const lqStart = new Date(lqYear, lqIdx * 3, 1);
  const lqEnd = new Date(lqYear, lqIdx * 3 + 3, 0);
  const lastQuarter = `Last Quarter (${monthShort(lqStart)} – ${monthShort(lqEnd)} ${y4(lqEnd)})`;

  return { last7, currMonth, lastMonth, currentQuarter, lastQuarter,
           som, eom, solm, eolm };
}

export function formatTodayMMMdy(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}