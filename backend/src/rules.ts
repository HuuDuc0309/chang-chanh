// Các quy tắc thuần (không phụ thuộc database) để dễ kiểm tra.
// Múi giờ cố định: Asia/Saigon (UTC+7, không có giờ mùa hè).

export const TZ_OFFSET_MIN = 7 * 60;
export const REST_LIMIT_PER_MONTH = 3;

export function localDateStr(d: Date = new Date()): string {
  return new Date(d.getTime() + TZ_OFFSET_MIN * 60000).toISOString().slice(0, 10);
}

export function localHM(d: Date = new Date()): string {
  return new Date(d.getTime() + TZ_OFFSET_MIN * 60000).toISOString().slice(11, 16);
}

export function addDays(date: string, n: number): string {
  const d = new Date(date + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** 0 = Chủ nhật ... 6 = Thứ bảy */
export function dow(date: string): number {
  return new Date(date + 'T00:00:00Z').getUTCDay();
}

/** 0 = Thứ hai ... 6 = Chủ nhật */
export function dowMon(date: string): number {
  return (dow(date) + 6) % 7;
}

/** Thời điểm chốt ngày: 12h trưa hôm sau (giờ Việt Nam). */
export function closeAt(date: string): Date {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + 1, 12, 0) - TZ_OFFSET_MIN * 60000);
}

export function isClosed(date: string, now: Date = new Date()): boolean {
  return now.getTime() >= closeAt(date).getTime();
}

export type Priority = 'main' | 'sub';
export type DayStatus = 'open' | 'ticket' | 'missed' | 'rest' | 'empty';

export interface DayEval {
  mainTotal: number;
  mainDone: number;
  subTotal: number;
  subDone: number;
  habitTotal: number;
  habitDone: number;
  /** Số việc được bỏ qua vì có lý do chính đáng (không tính vào phiếu). */
  excused: number;
  qualified: boolean;
  stamp: boolean;
}

/**
 * Đạt = xong hết việc chính + xong hết thói quen của ngày (và ngày đó có ít nhất 1 mục).
 * Việc được đánh dấu `excused` (bỏ qua vì lý do chính đáng) không được tính vào ngày.
 */
export function evaluate(
  allTasks: { priority: Priority; done: boolean; excused?: boolean }[],
  habits: { done: boolean }[],
): DayEval {
  const tasks = allTasks.filter((t) => !t.excused);
  const main = tasks.filter((t) => t.priority === 'main');
  const sub = tasks.filter((t) => t.priority !== 'main');
  const mainDone = main.filter((t) => t.done).length;
  const subDone = sub.filter((t) => t.done).length;
  const habitDone = habits.filter((h) => h.done).length;
  const qualified =
    main.length + habits.length > 0 && mainDone === main.length && habitDone === habits.length;
  const stamp = qualified && sub.length > 0 && subDone === sub.length;
  return {
    mainTotal: main.length,
    mainDone,
    subTotal: sub.length,
    subDone,
    habitTotal: habits.length,
    habitDone,
    excused: allTasks.length - tasks.length,
    qualified,
    stamp,
  };
}

export function resolveStatus(ev: DayEval, rest: boolean, closed: boolean): DayStatus {
  if (rest) return 'rest';
  if (ev.qualified) return 'ticket';
  if (!closed) return 'open';
  return ev.mainTotal + ev.habitTotal === 0 ? 'empty' : 'missed';
}

/** Chuỗi ngày đạt liên tiếp. Ngày nghỉ không cộng nhưng không làm đứt chuỗi. */
export function overallStreak(status: Record<string, DayStatus>, today: string): number {
  let d = today;
  let count = 0;
  const s0 = status[d];
  if (s0 === undefined || s0 === 'open') d = addDays(d, -1);
  for (let i = 0; i < 400; i++) {
    const s = status[d];
    if (s === 'ticket') count++;
    else if (s === 'rest') {
      /* không đứt, không cộng */
    } else break;
    d = addDays(d, -1);
  }
  return count;
}

/** Chuỗi ngày của một thói quen (chỉ tính những ngày thói quen có lịch). */
export function habitStreak(
  logs: Set<string>,
  days: number[],
  today: string,
  since: string,
): number {
  let d = today;
  let count = 0;
  for (let i = 0; i < 400; i++) {
    if (d < since) break;
    if (days.includes(dow(d))) {
      if (logs.has(d)) count++;
      else if (d !== today) break;
    }
    d = addDays(d, -1);
  }
  return count;
}

export function weekIndex(date: string): number {
  const base = Date.UTC(2024, 0, 1); // thứ Hai
  const t = new Date(date + 'T00:00:00Z').getTime();
  return Math.floor((t - base) / (7 * 86400000));
}

/** 7 ngày trong một tuần luôn ra 7 câu khác nhau (khi có từ 7 câu trở lên). */
export function pickQuoteIndex(date: string, n: number): number {
  if (n <= 0) return -1;
  return (((weekIndex(date) * 7 + dowMon(date)) % n) + n) % n;
}

export function pickCheerIndex(date: string, n: number): number {
  if (n <= 0) return -1;
  const days = Math.floor(new Date(date + 'T00:00:00Z').getTime() / 86400000);
  return ((days % n) + n) % n;
}

export const HM_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

// ---------------------------------------------------------------- Phiếu bé vợ ngoan (theo tuần)
export const VOUCHER_MIN_DAYS = 5; // cần ít nhất 5/7 phiếu bé iu ngoan trong tuần
export const VOUCHER_DEFAULT_AMOUNT = 100000;

/** Ngày thứ Hai đầu tuần chứa `date` (tuần chạy từ thứ Hai đến Chủ nhật). */
export function weekStartOf(date: string): string {
  return addDays(date, -dowMon(date));
}

/** 7 ngày của tuần bắt đầu từ `weekStart`. */
export function weekDates(weekStart: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
}

export function countTicketDays(status: Record<string, DayStatus>, weekStart: string): number {
  return weekDates(weekStart).filter((d) => status[d] === 'ticket').length;
}
