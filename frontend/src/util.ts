const TZ = 'Asia/Ho_Chi_Minh';

export function todayStr(d: Date = new Date()): string {
  return d.toLocaleDateString('en-CA', { timeZone: TZ });
}

export function nowHM(d: Date = new Date()): string {
  return d.toLocaleTimeString('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit' });
}

export function addDays(date: string, n: number): string {
  const d = new Date(date + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function dowOf(date: string): number {
  return new Date(date + 'T00:00:00Z').getUTCDay();
}

const DOW_FULL = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'];
export const DOW_SHORT = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

export function fmtDate(date: string, withYear = false): string {
  const [y, m, d] = date.split('-');
  return `${DOW_FULL[dowOf(date)]}, ${d}/${m}${withYear ? '/' + y : ''}`;
}

export function fmtShort(date: string): string {
  const [y, m, d] = date.split('-');
  return `${d}/${m}/${y}`;
}

export function daysUntil(date: string): number {
  const a = new Date(todayStr() + 'T00:00:00Z').getTime();
  const b = new Date(date + 'T00:00:00Z').getTime();
  return Math.round((b - a) / 86400000);
}

/** Thứ Hai đầu tuần chứa `date` (tuần chạy từ thứ Hai đến Chủ nhật). */
export function weekStartOf(date: string): string {
  return addDays(date, -((dowOf(date) + 6) % 7));
}

/** Ngày/tháng, ví dụ 08/03. */
export function fmtDM(date: string): string {
  const [, m, d] = date.split('-');
  return `${d}/${m}`;
}

/** Các tuần (thứ Hai đầu tuần) có ít nhất một ngày nằm trong tháng đó. */
export function monthWeeks(year: number, month: number): string[] {
  const first = `${year}-${String(month).padStart(2, '0')}-01`;
  const last = addDays(first, daysInMonth(first.slice(0, 7)) - 1);
  const out: string[] = [];
  for (let w = weekStartOf(first); w <= last; w = addDays(w, 7)) out.push(w);
  return out;
}

export function monthOf(date: string) {
  return date.slice(0, 7);
}

export function addMonths(ym: string, n: number) {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return d.toISOString().slice(0, 7);
}

export function daysInMonth(ym: string) {
  const [y, m] = ym.split('-').map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

export function fmtMinutes(min: number) {
  if (!min) return '0 phút';
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h ? (m ? `${h} giờ ${m} phút` : `${h} giờ`) : `${m} phút`;
}

export function hmToMin(hm: string) {
  const [h, m] = hm.split(':').map(Number);
  return h * 60 + m;
}

export function minToHM(min: number) {
  const m = Math.max(0, Math.min(23 * 60 + 59, Math.round(min)));
  return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
}

export const greeting = () => {
  const h = parseInt(nowHM().slice(0, 2), 10);
  if (h < 11) return 'Chào buổi sáng';
  if (h < 14) return 'Chào buổi trưa';
  if (h < 18) return 'Chào buổi chiều';
  return 'Chào buổi tối';
};

/** Tiếng chuông nhẹ bằng WebAudio (không cần file âm thanh). */
export function beep() {
  try {
    const AC = (window as any).AudioContext || (window as any).webkitAudioContext;
    const ctx = new AC();
    const notes = [880, 1175, 1568];
    notes.forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, ctx.currentTime + i * 0.18);
      g.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + i * 0.18 + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + i * 0.18 + 0.4);
      o.connect(g);
      g.connect(ctx.destination);
      o.start(ctx.currentTime + i * 0.18);
      o.stop(ctx.currentTime + i * 0.18 + 0.45);
    });
    setTimeout(() => ctx.close(), 1500);
  } catch {
    /* trình duyệt chặn âm thanh thì bỏ qua */
  }
}

export function notify(title: string, body: string) {
  try {
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification(title, { body, icon: '/cam-icon.svg' });
    }
  } catch {
    /* một số điện thoại chỉ cho phép qua service worker, bỏ qua */
  }
}
