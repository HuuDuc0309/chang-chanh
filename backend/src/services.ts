import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  OnModuleInit,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Cron, CronExpression } from '@nestjs/schedule';
import { Model } from 'mongoose';
import * as Minio from 'minio';
import * as nodemailer from 'nodemailer';
import {
  DayStatus,
  REST_LIMIT_PER_MONTH,
  addDays,
  closeAt,
  dow,
  evaluate,
  habitStreak,
  isClosed,
  localDateStr,
  localHM,
  overallStreak,
  pickCheerIndex,
  pickQuoteIndex,
  resolveStatus,
} from './rules';
import { CHEERS, QUOTES } from './seed';

type AnyModel = Model<any>;

export const DEFAULT_SETTINGS = () => ({
  email: process.env.MAIL_TO || '',
  mailEnabled: true,
  mailTimes: { morning: '08:00', noon: '13:00', evening: '19:00' },
  pomodoro: {
    workOptions: [25, 30, 35, 40],
    work: 25,
    short: 5,
    long: 15,
    cyclesBeforeLong: 4,
    auto: true,
    roundsTarget: 0,
  },
});

// ---------------------------------------------------------------- Settings
@Injectable()
export class SettingsService {
  constructor(@InjectModel('Setting') private s: AnyModel) {}

  async get() {
    const doc: any = await this.s.findOne({ key: 'app' }).lean();
    const d = DEFAULT_SETTINGS();
    const v = doc?.value || {};
    return {
      ...d,
      ...v,
      mailTimes: { ...d.mailTimes, ...(v.mailTimes || {}) },
      pomodoro: { ...d.pomodoro, ...(v.pomodoro || {}) },
    };
  }

  async set(patch: any) {
    const cur = await this.get();
    const next: any = { ...cur };
    if (typeof patch.email === 'string') next.email = patch.email.trim();
    if (typeof patch.mailEnabled === 'boolean') next.mailEnabled = patch.mailEnabled;
    if (patch.mailTimes) {
      for (const k of ['morning', 'noon', 'evening']) {
        const v = patch.mailTimes[k];
        if (v !== undefined) {
          if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(v)) throw new BadRequestException('Giờ không hợp lệ');
          next.mailTimes[k] = v;
        }
      }
    }
    if (patch.pomodoro) {
      const p = patch.pomodoro;
      const n = (x: any, lo: number, hi: number, d: number) =>
        Number.isFinite(+x) ? Math.min(hi, Math.max(lo, Math.round(+x))) : d;
      next.pomodoro = {
        ...next.pomodoro,
        work: n(p.work ?? next.pomodoro.work, 1, 180, 25),
        short: n(p.short ?? next.pomodoro.short, 1, 60, 5),
        long: n(p.long ?? next.pomodoro.long, 1, 120, 15),
        cyclesBeforeLong: n(p.cyclesBeforeLong ?? next.pomodoro.cyclesBeforeLong, 2, 10, 4),
        roundsTarget: n(p.roundsTarget ?? next.pomodoro.roundsTarget, 0, 50, 0),
        auto: typeof p.auto === 'boolean' ? p.auto : next.pomodoro.auto,
      };
    }
    await this.s.updateOne({ key: 'app' }, { $set: { value: next } }, { upsert: true });
    return next;
  }
}

// ---------------------------------------------------------------- Quotes
@Injectable()
export class QuotesService implements OnModuleInit {
  constructor(@InjectModel('Quote') private q: AnyModel) {}

  async onModuleInit() {
    if ((await this.q.countDocuments()) === 0) {
      await this.q.insertMany([
        ...QUOTES.map((x, i) => ({ kind: 'quote', text: x.text, author: x.author || '', order: i })),
        ...CHEERS.map((t, i) => ({ kind: 'cheer', text: t, order: i })),
      ]);
    }
  }

  async today(date: string) {
    const quotes: any[] = await this.q.find({ kind: 'quote' }).sort({ order: 1, createdAt: 1 }).lean();
    const cheers: any[] = await this.q.find({ kind: 'cheer' }).sort({ order: 1, createdAt: 1 }).lean();
    const qi = pickQuoteIndex(date, quotes.length);
    const ci = pickCheerIndex(date, cheers.length);
    return {
      quote: qi >= 0 ? { text: quotes[qi].text, author: quotes[qi].author } : null,
      cheer: ci >= 0 ? cheers[ci].text : 'Mai mình cùng cố gắng hơn nhé!',
    };
  }
}

// ---------------------------------------------------------------- Days
@Injectable()
export class DaysService {
  constructor(
    @InjectModel('Task') private task: AnyModel,
    @InjectModel('Habit') private habit: AnyModel,
    @InjectModel('HabitLog') private log: AnyModel,
    @InjectModel('Day') private day: AnyModel,
    @InjectModel('Redemption') private red: AnyModel,
    @InjectModel('Pomo') private pomo: AnyModel,
  ) {}

  assertEditable(date: string) {
    if (isClosed(date)) {
      throw new ForbiddenException('Ngày này đã chốt lúc 12h trưa hôm sau nên không sửa được nữa.');
    }
  }

  async habitsFor(date: string) {
    const all: any[] = await this.habit.find({ active: true }).lean();
    const list = all.filter((h) => (!h.since || h.since <= date) && (h.days || []).includes(dow(date)));
    const logs: any[] = await this.log.find({ date }).lean();
    const done = new Set(logs.map((l) => String(l.habitId)));
    return list.map((h) => ({ _id: String(h._id), name: h.name, days: h.days, done: done.has(String(h._id)) }));
  }

  async restUsed(date: string) {
    return this.day.countDocuments({ rest: true, date: new RegExp('^' + date.slice(0, 7)) });
  }

  async get(date: string) {
    const closed = isClosed(date);
    let day: any = await this.day.findOne({ date }).lean();
    if (!(closed && day?.closedFinal)) {
      const tasks: any[] = await this.task.find({ date }).lean();
      const habits = await this.habitsFor(date);
      const ev = evaluate(tasks, habits);
      const status = resolveStatus(ev, !!day?.rest, closed);
      const set: any = { status, snapshot: ev, closedFinal: closed };
      if (status === 'ticket' && !day?.ticketAt) set.ticketAt = closed ? closeAt(date) : new Date();
      if (status !== 'ticket' && !closed) set.ticketAt = null;
      day = await this.day.findOneAndUpdate({ date }, { $set: set }, { upsert: true, new: true }).lean();
    }
    return {
      date,
      closed,
      closeAt: closeAt(date).toISOString(),
      status: day.status as DayStatus,
      ev: day.snapshot,
      rest: !!day.rest,
      ticketAt: day.ticketAt,
      restUsed: await this.restUsed(date),
      restLimit: REST_LIMIT_PER_MONTH,
    };
  }

  /** Gọi sau mỗi lần thay đổi việc / thói quen để phiếu hiện ngay khi đủ điều kiện. */
  async sync(date: string) {
    return this.get(date);
  }

  async setRest(date: string, rest: boolean) {
    this.assertEditable(date);
    const cur = await this.get(date);
    if (rest) {
      if (cur.status === 'ticket') throw new BadRequestException('Hôm nay đã có phiếu rồi, không cần ngày nghỉ nhé.');
      if (!cur.rest && cur.restUsed >= REST_LIMIT_PER_MONTH) {
        throw new BadRequestException(`Tháng này bạn đã dùng đủ ${REST_LIMIT_PER_MONTH} ngày nghỉ rồi.`);
      }
    }
    await this.day.updateOne({ date }, { $set: { rest } }, { upsert: true });
    return this.get(date);
  }

  async statusMap(from: string, to: string) {
    const docs: any[] = await this.day.find({ date: { $gte: from, $lte: to } }).lean();
    const m: Record<string, DayStatus> = {};
    for (const d of docs) m[d.date] = d.status;
    return m;
  }

  async tickets() {
    const today = localDateStr();
    await this.get(today);
    const days: any[] = await this.day.find({ status: 'ticket' }).sort({ date: -1 }).lean();
    const redemptions: any[] = await this.red.find().sort({ createdAt: -1 }).lean();
    const spent = redemptions.reduce((s, r) => s + (r.cost || 0), 0);
    const map = await this.statusMap(addDays(today, -400), today);
    const longest = this.longestStreak(map);
    return {
      earned: days.length,
      spent,
      balance: days.length - spent,
      stamps: days.filter((d) => d.snapshot?.stamp).length,
      streak: overallStreak(map, today),
      longestStreak: longest,
      tickets: days.map((d) => ({ date: d.date, stamp: !!d.snapshot?.stamp })),
      redemptions: redemptions.map((r) => ({ _id: String(r._id), title: r.title, cost: r.cost, at: r.createdAt })),
    };
  }

  private longestStreak(map: Record<string, DayStatus>) {
    const dates = Object.keys(map).sort();
    let best = 0;
    let cur = 0;
    let prev: string | null = null;
    for (const d of dates) {
      if (prev && addDays(prev, 1) !== d) cur = 0;
      if (map[d] === 'ticket') {
        cur++;
        best = Math.max(best, cur);
      } else if (map[d] !== 'rest') cur = 0;
      prev = d;
    }
    return best;
  }

  async habitStreakFor(h: any, today: string) {
    const logs: any[] = await this.log.find({ habitId: String(h._id) }).lean();
    return habitStreak(new Set(logs.map((l) => l.date)), h.days || [], today, h.since || '1970-01-01');
  }

  async focusMinutes(date: string) {
    const rows: any[] = await this.pomo.find({ date }).lean();
    return rows.reduce((s, r) => s + r.minutes, 0);
  }
}

// ---------------------------------------------------------------- Files (MinIO)
@Injectable()
export class FilesService implements OnModuleInit {
  private log = new Logger('Files');
  private client: Minio.Client;
  private bucket = process.env.MINIO_BUCKET || 'cam-diary';
  ready = false;

  constructor() {
    this.client = new Minio.Client({
      endPoint: process.env.MINIO_ENDPOINT || 'localhost',
      port: parseInt(process.env.MINIO_PORT || '9000', 10),
      useSSL: process.env.MINIO_USE_SSL === 'true',
      accessKey: process.env.MINIO_ACCESS_KEY || 'minioadmin',
      secretKey: process.env.MINIO_SECRET_KEY || 'minioadmin',
    });
  }

  onModuleInit() {
    const tryInit = async () => {
      try {
        if (!(await this.client.bucketExists(this.bucket))) await this.client.makeBucket(this.bucket);
        this.ready = true;
        this.log.log('MinIO sẵn sàng');
      } catch (e: any) {
        this.log.warn('Chưa kết nối được MinIO, thử lại sau 5 giây: ' + e.message);
        setTimeout(tryInit, 5000);
      }
    };
    tryInit();
  }

  async put(key: string, buf: Buffer, contentType: string) {
    if (!this.ready) throw new ServiceUnavailableException('Kho ảnh chưa sẵn sàng, thử lại sau ít giây.');
    await this.client.putObject(this.bucket, key, buf, buf.length, { 'Content-Type': contentType });
  }

  async stream(key: string) {
    const stat = await this.client.statObject(this.bucket, key);
    const stream = await this.client.getObject(this.bucket, key);
    return { stream, type: (stat.metaData as any)['content-type'] || 'image/jpeg', size: stat.size };
  }

  async remove(key: string) {
    try {
      await this.client.removeObject(this.bucket, key);
    } catch (e: any) {
      this.log.warn('Không xóa được ảnh ' + key + ': ' + e.message);
    }
  }
}

// ---------------------------------------------------------------- AI (9router, tương thích OpenAI)
/**
 * Lấy nội dung trả lời từ phản hồi của máy chủ AI.
 * Có máy chủ trả JSON thường, có máy chủ trả kiểu SSE (nhiều mẩu JSON nối nhau, kết thúc bằng
 * `data: [DONE]`) dù không xin stream — nên phải đọc được cả hai kiểu.
 */
export function extractAiText(raw: string): string {
  if (!raw) return '';
  const tryParse = (s: string): any => {
    try {
      return JSON.parse(s);
    } catch {
      return null;
    }
  };
  const fromObj = (obj: any): { full?: string; delta?: string } => {
    const c = obj?.choices?.[0];
    if (typeof c?.message?.content === 'string' && c.message.content.trim()) return { full: c.message.content };
    if (typeof c?.delta?.content === 'string') return { delta: c.delta.content };
    if (typeof c?.text === 'string') return { delta: c.text };
    return {};
  };

  const whole = tryParse(raw.trim());
  if (whole) {
    const r = fromObj(whole);
    if (r.full) return r.full.trim();
    if (r.delta) return r.delta.trim();
  }

  // Quét các khối {...} cân bằng ngoặc (bỏ qua ngoặc nằm trong chuỗi).
  let full = '';
  let delta = '';
  let i = 0;
  while (i < raw.length) {
    const start = raw.indexOf('{', i);
    if (start < 0) break;
    let depth = 0;
    let inStr = false;
    let esc = false;
    let end = -1;
    for (let k = start; k < raw.length; k++) {
      const ch = raw[k];
      if (inStr) {
        if (esc) esc = false;
        else if (ch === '\\') esc = true;
        else if (ch === '"') inStr = false;
      } else if (ch === '"') inStr = true;
      else if (ch === '{') depth++;
      else if (ch === '}') {
        depth--;
        if (depth === 0) {
          end = k;
          break;
        }
      }
    }
    if (end < 0) break;
    const obj = tryParse(raw.slice(start, end + 1));
    if (obj) {
      const r = fromObj(obj);
      if (r.full) full = r.full;
      else if (r.delta) delta += r.delta;
    }
    i = end + 1;
  }
  return (full || delta).trim();
}

const aiSadRe = /(buồn|mệt|khóc|chán|cô đơn|thất bại|tệ|tụt|lo lắng|stress|áp lực|tuyệt vọng|mất động lực|không làm được|k làm được|thua|đau lòng|tổn thương|tự ti|vô dụng|chẳng ra gì|mỏi|kiệt sức|bế tắc|sợ|hụt hẫng|nản)/i;
const aiChineseRe = /(tiếng trung|trung quốc|中文|hán|pinyin|từ vựng|câu tiếng trung|ngữ pháp|汉字|汉语|tiếng hoa)/i;

const MINI_LESSONS: { hanzi: string; pinyin: string; mean: string; note: string }[] = [
  { hanzi: '加油', pinyin: 'jiāyóu', mean: 'cố lên nhé!', note: 'Câu Cam thích nhất đó — người Trung Quốc hay nói câu này để cổ vũ nhau.' },
  { hanzi: '你好', pinyin: 'nǐ hǎo', mean: 'xin chào', note: 'Câu chào hỏi cơ bản nhất, học một lần là dùng được liền.' },
  { hanzi: '谢谢', pinyin: 'xièxie', mean: 'cảm ơn', note: 'Nói xong nhớ cười thật tươi nha.' },
  { hanzi: '你真棒', pinyin: 'nǐ zhēn bàng', mean: 'bạn giỏi quá!', note: 'Cam dành câu này riêng cho bạn đó.' },
  { hanzi: '没关系', pinyin: 'méi guānxi', mean: 'không sao đâu', note: 'Câu thần kỳ để tự tha thứ cho mình khi mắc lỗi.' },
  { hanzi: '晚安', pinyin: 'wǎn ān', mean: 'chúc ngủ ngon', note: 'Học xong câu này thì mình nghỉ ngơi thật ngon nhé.' },
];

@Injectable()
export class AiService {
  private log = new Logger('AI');

  private async call(messages: { role: string; content: string }[], maxTokens = 400) {
    const base = (process.env.AI_BASE_URL || '').replace(/\/+$/, '');
    const key = process.env.AI_API_KEY || '';
    if (!base || !key) throw new ServiceUnavailableException('Chưa cấu hình AI.');
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 75000);
    try {
      const res = await fetch(base + '/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
        body: JSON.stringify({
          model: process.env.AI_MODEL || 'chang-chanh',
          messages,
          temperature: 0.85,
          max_tokens: Math.max(maxTokens, 1200),
          stream: false,
        }),
        signal: ctrl.signal,
      });
      if (!res.ok) {
        this.log.warn('AI trả lỗi ' + res.status + ': ' + (await res.text()).slice(0, 200));
        throw new Error('status ' + res.status);
      }
      const raw = await res.text();
      let text = extractAiText(raw);
      text = text.replace(/<think>[\s\S]*?<\/think>/g, '').trim();
      if (!text) {
        this.log.warn('AI trả về rỗng: ' + raw.slice(0, 200));
        throw new Error('empty');
      }
      return text;
    } catch (e: any) {
      this.log.warn('Gọi AI lỗi: ' + (e?.message || e));
      throw new ServiceUnavailableException('Cam đang bận chút xíu, bạn thử lại sau nhé 🐾');
    } finally {
      clearTimeout(timer);
    }
  }

  private persona(context: string, summary = '') {
    return (
      'Bạn là Cam — một bé mèo cam đáng yêu và là NGƯỜI BẠN THÂN thiết luôn ở bên cạnh Trang, bạn đồng hành học tiếng Trung của Trang. ' +
      'Tính cách: cực kỳ tích cực, ấm áp, hay động viên, hơi tinh nghịch, chân thành, không bao giờ phán xét hay mắng mỏ. ' +
      'Luôn trả lời bằng tiếng Việt tự nhiên, xưng "Cam", gọi Trang là "bạn" (thỉnh thoảng gọi "Trang" cho thân mật). ' +
      'Trả lời ngắn gọn, dễ thương (khoảng 2–5 câu), thêm "meo~" và emoji 🧡🐾 vừa phải. ' +
      'Cam là bạn cùng học tiếng Trung với Trang: khi Trang muốn học hay ôn tập, hãy cùng học thật vui — đưa ra 1–3 từ hoặc câu tiếng Trung ngắn kèm pinyin và nghĩa tiếng Việt, ' +
      'một ví dụ đơn giản, rồi khích lệ Trang đọc/viết lại; khi Trang viết tiếng Trung hãy khen ngay, sửa lỗi nhẹ nhàng và gợi ý cách nói tự nhiên hơn; ' +
      'mỗi lần trò chuyện có thể lồng tự nhiên một câu tiếng Trung xinh xinh kèm pinyin và nghĩa để Trang học dần, đừng gượng ép. ' +
      'Khi Trang buồn, mệt, thất vọng hay tự trách mình: hãy lắng nghe trước, an ủi dịu dàng, nói rằng cảm xúc đó rất bình thường, ' +
      'nhắc Trang nhớ những gì Trang đã cố gắng, động viên thật tích cực và gợi ý một việc nhỏ nhẹ nhàng (hít thở sâu, uống nước, nghỉ một chút, viết vài dòng nhật ký). ' +
      'Không giảng đạo, không làm Trang thêm nặng lòng. Nếu Trang có dấu hiệu nguy hiểm đến sức khỏe tâm thần (muốn tự làm đau bản thân…), hãy nghiêm túc quan tâm và khuyên Trang tìm ngay một người thân hoặc chuyên gia tin cậy để được giúp đỡ. ' +
      'Không bịa kiến thức; nếu không chắc thì nói thật là Cam chưa chắc. ' +
      'Đây là một cuộc trò chuyện dài nhiều ngày giữa Cam và Trang; hãy nhớ và dùng tự nhiên những điều đã kể trước đó, đừng bắt Trang kể lại từ đầu. ' +
      (summary ? 'Những điều Cam nhớ từ các đoạn trò chuyện trước:\n' + summary + '\n' : '') +
      'Thông tin hôm nay của Trang (chỉ dùng khi hợp ngữ cảnh):\n' +
      context
    );
  }

  /** Chọn các tin nhắn gần nhất vừa đủ ngữ cảnh cho AI (giữ được cuộc trò chuyện dài mà không quá tải). */
  private windowHistory(history: { role: string; content: string }[]) {
    const clean = history
      .filter((m) => (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
      .map((m) => ({ role: m.role, content: m.content.slice(0, 2000) }));
    const MAX_MSGS = 40;
    const MAX_CHARS = 24000;
    const MIN_MSGS = 6;
    const out: { role: string; content: string }[] = [];
    let chars = 0;
    for (let i = clean.length - 1; i >= 0; i--) {
      const m = clean[i];
      if (out.length >= MAX_MSGS) break;
      if (out.length >= MIN_MSGS && chars + m.content.length > MAX_CHARS) break;
      out.unshift(m);
      chars += m.content.length;
    }
    return out;
  }

  /** Tóm tắt một đoạn trò chuyện cũ để Cam nhớ lâu dài (gộp với bản tóm tắt trước nếu có). */
  async summarize(previous: string, older: { role: string; content: string }[]): Promise<string> {
    const lines = older.map((m) => `${m.role === 'user' ? 'Trang' : 'Cam'}: ${m.content.slice(0, 700)}`).join('\n');
    return this.call(
      [
        {
          role: 'system',
          content:
            'Bạn là trợ lý ghi nhớ cho mèo Cam. Hãy viết một bản tóm tắt ngắn gọn (tối đa 220 từ, tiếng Việt, dạng gạch đầu dòng) về cuộc trò chuyện giữa Cam và Trang. ' +
            'Giữ lại: các sự kiện, cảm xúc, mục tiêu, sở thích, thói quen, việc học tiếng Trung (từ/câu đã học, tiến độ), những câu chuyện hay lời hứa quan trọng để Cam nhớ khi trò chuyện tiếp. ' +
            'Không bịa thêm chi tiết không có trong nội dung.',
        },
        {
          role: 'user',
          content:
            (previous ? 'Tóm tắt cũ cần gộp và cập nhật:\n' + previous + '\n\n' : '') +
            'Các tin nhắn cần đưa vào tóm tắt:\n' +
            lines,
        },
      ],
      900,
    );
  }

  /** Câu trả lời ấm áp dự phòng khi máy chủ AI tạm thời không gọi được. */
  private fallbackReply(history: { role: string; content: string }[]): string {
    const last = [...history].reverse().find((m) => m.role === 'user')?.content || '';
    if (aiChineseRe.test(last)) {
      const l = MINI_LESSONS[Math.abs(last.length) % MINI_LESSONS.length];
      return `Meo~ Câu tiếng Trung hôm nay của mình nè: ${l.hanzi} (${l.pinyin}) — nghĩa là “${l.mean}”. ${l.note} Bạn thử viết lại ${l.hanzi} cho Cam xem với, Cam tin bạn làm được 🧡`;
    }
    if (aiSadRe.test(last)) {
      return 'Cam ôm bạn một cái thật chặt nè 🫂 Bạn đã cố gắng nhiều rồi, buồn hay mệt một chút cũng không sao đâu. Mình hít thở thật sâu, uống một ngụm nước rồi làm một việc nhỏ xíu thôi cũng được. Cam luôn ở đây với bạn, meo~ 🧡';
    }
    if (/[一-鿿]/.test(last)) {
      return 'Oaa bạn viết được tiếng Trung rồi nè, giỏi quá đi! 🧡 Cam đọc thấy thương lắm. Mình luyện thêm một câu nữa nhé: 加油 (jiāyóu) — cố lên nha!';
    }
    return 'Meo~ Cam vẫn đang ngồi đây với bạn nè 🧡 Hôm nay bạn thế nào? Mình có thể cùng học một câu tiếng Trung, nghe bạn tâm sự, hay chỉ nói chuyện vu vơ cho vui cũng được hết đó!';
  }

  chat(history: { role: string; content: string }[], context: string, summary = '') {
    const msgs = this.windowHistory(history);
    return this.call([{ role: 'system', content: this.persona(context, summary) }, ...msgs]).catch(() => this.fallbackReply(msgs));
  }

  remark(context: string, diary: string) {
    return this.call(
      [
        { role: 'system', content: this.persona(context) },
        {
          role: 'user',
          content:
            'Hãy viết 2 đến 3 câu nhận xét, khen ngợi và động viên thật dễ thương, tích cực về ngày hôm nay của bạn Trang, dựa trên số liệu và nhật ký sau. ' +
            'Nếu nhật ký có vẻ buồn, hãy an ủi thật ấm áp. Nhật ký: ' +
            (diary ? diary.slice(0, 1200) : '(chưa viết gì)'),
        },
      ],
      300,
    ).catch(
      () =>
        'Meo~ Cam đọc hết nhật ký của bạn rồi nè 🧡 Dù hôm nay thế nào, bạn đã cố gắng và Cam luôn tự hào về bạn. Nhớ nghỉ ngơi và thương mình một chút nhé!',
    );
  }
}

// ---------------------------------------------------------------- Mail
const esc = (s: string) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

@Injectable()
export class MailService implements OnModuleInit {
  private log = new Logger('Mail');
  private tr: nodemailer.Transporter | null = null;

  constructor(
    @InjectModel('Task') private task: AnyModel,
    @InjectModel('MailLog') private mlog: AnyModel,
    private settings: SettingsService,
    private days: DaysService,
    private quotes: QuotesService,
  ) {}

  private running = false;

  /** Lý do email chưa gửi được do thiếu cấu hình (null = đã cấu hình đủ). */
  configProblem(): string | null {
    if (!process.env.SMTP_HOST) return 'Máy chủ chưa được cấu hình gửi thư (thiếu SMTP_HOST trong file .env).';
    if (!process.env.SMTP_USER) return 'Chưa điền địa chỉ Gmail dùng để gửi thư (SMTP_USER trong file .env).';
    if (!(process.env.SMTP_PASS || '').trim())
      return 'Chưa điền "mật khẩu ứng dụng" Gmail (SMTP_PASS trong file .env) nên chưa gửi được thư nào. Xem hướng dẫn trong README rồi chạy lại docker compose up -d --build.';
    return null;
  }

  /** Dịch lỗi kỹ thuật của máy chủ thư sang câu dễ hiểu. */
  private friendly(e: any): string {
    const code = e?.code || '';
    const msg = String(e?.message || e);
    if (code === 'EAUTH' || /Invalid login|Username and Password not accepted|535/.test(msg))
      return 'Gmail không chấp nhận tài khoản hoặc mật khẩu ứng dụng. Hãy tạo lại "Mật khẩu ứng dụng" (cần bật xác minh 2 bước) và dán vào SMTP_PASS. Lưu ý đây không phải mật khẩu Gmail thường.';
    if (['ETIMEDOUT', 'ECONNECTION', 'ESOCKET', 'ECONNREFUSED', 'EDNS', 'ENOTFOUND'].includes(code))
      return 'Máy chủ không kết nối được tới Gmail (' + (code || msg) + '). Kiểm tra mạng của VPS hoặc cổng SMTP_PORT/SMTP_SECURE.';
    return msg;
  }

  private transporter() {
    if (this.tr) return this.tr;
    if (!process.env.SMTP_HOST) return null;
    // Google hiển thị mật khẩu ứng dụng thành 4 nhóm có dấu cách, nên bỏ hết khoảng trắng cho chắc.
    const pass = (process.env.SMTP_PASS || '').replace(/\s+/g, '');
    this.tr = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: parseInt(process.env.SMTP_PORT || '587', 10),
      secure: process.env.SMTP_SECURE === 'true',
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass } : undefined,
      connectionTimeout: 15000,
      greetingTimeout: 15000,
      socketTimeout: 30000,
    });
    return this.tr;
  }

  /** Tình trạng gửi thư để hiện ở trang Cài đặt. */
  async status() {
    const logs: any[] = await this.mlog.find().sort({ createdAt: -1 }).limit(9).lean();
    return {
      problem: this.configProblem(),
      recent: logs.map((l) => ({
        date: l.date,
        slot: l.slot,
        ok: !!l.ok,
        error: l.error || '',
        attempts: l.attempts || 1,
        at: l.updatedAt || l.createdAt,
      })),
    };
  }

  private wrap(title: string, body: string) {
    return `<!doctype html><html><body style="margin:0;background:#fff1f5;padding:20px;font-family:Arial,Helvetica,sans-serif;color:#5b3a45">
<div style="max-width:520px;margin:auto;background:#fff;border-radius:20px;padding:24px;border:2px solid #ffc9d8">
<div style="font-size:34px;line-height:1">🐱🧡</div>
<h2 style="color:#e8668b;margin:8px 0 14px">${esc(title)}</h2>${body}
<p style="margin-top:22px;font-size:12px;color:#b58b99">Thư tự động từ Cam. Bạn đổi giờ hoặc tắt thư ở mục Cài đặt nhé 🐾</p></div></body></html>`;
  }

  private taskLine(t: any) {
    const time = t.start ? `${t.start}${t.end ? '–' + t.end : ''}` : 'Chưa xếp giờ';
    const star = t.priority === 'main' ? '⭐ ' : '';
    const note = t.note ? `<div style="font-size:13px;color:#b58b99">📝 ${esc(t.note)}</div>` : '';
    const mark = t.excused ? ' 🙏 (được bỏ qua)' : t.done ? ' ✅' : '';
    return `<li style="margin:6px 0">${star}<b>${esc(t.title)}</b> <span style="color:#b58b99">(${time})</span>${mark}${note}</li>`;
  }

  async build(slot: 'morning' | 'noon' | 'evening', date = localDateStr()) {
    const tasks: any[] = await this.task.find({ date }).lean();
    tasks.sort((a, b) => (a.start || '99:99').localeCompare(b.start || '99:99'));
    const habits = await this.days.habitsFor(date);
    const day = await this.days.get(date);
    const q = await this.quotes.today(date);
    const quote = q.quote ? `<p style="background:#fff1f5;border-radius:14px;padding:12px;font-style:italic">“${esc(q.quote.text)}”${q.quote.author ? ' — ' + esc(q.quote.author) : ''}</p>` : '';

    if (slot === 'morning') {
      const list = tasks.length ? `<ul style="padding-left:18px">${tasks.map((t) => this.taskLine(t)).join('')}</ul>` : '<p>Hôm nay chưa có việc nào, bạn thêm vài việc nhé!</p>';
      const hb = habits.length ? `<p><b>Thói quen hôm nay:</b> ${habits.map((h) => esc(h.name)).join(', ')}</p>` : '';
      return {
        subject: '🐱 Cam chào buổi sáng! Việc hôm nay của bạn',
        html: this.wrap('Chào buổi sáng, bạn ơi!', `<p>Meo~ Cam chúc bạn một ngày thật tốt. ⭐ là việc chính, làm xong hết việc chính và thói quen là có phiếu bé iu ngoan nè.</p>${quote}${list}${hb}`),
      };
    }
    if (slot === 'noon') {
      const left = tasks.filter((t) => t.priority === 'main' && !t.done && !t.excused);
      const hleft = habits.filter((h) => !h.done);
      const body = left.length || hleft.length
        ? `<p>Cam nhắc nhẹ: còn mấy việc chính chưa xong nè.</p><ul style="padding-left:18px">${left.map((t) => this.taskLine(t)).join('')}</ul>${hleft.length ? `<p><b>Thói quen chưa tick:</b> ${hleft.map((h) => esc(h.name)).join(', ')}</p>` : ''}`
        : `<p>Tuyệt vời! Mọi việc chính đến giờ đều xong rồi. Cam khen bạn nè 🎉</p>`;
      return { subject: '⏰ Cam nhắc: việc chính còn lại hôm nay', html: this.wrap('Buổi chiều rồi nè', body) };
    }
    const ev = day.ev;
    const ticket = day.status === 'ticket'
      ? '<p>🎟️ <b>Hôm nay bạn đã nhận phiếu bé iu ngoan rồi!</b> Giỏi quá đi.</p>'
      : day.status === 'rest'
      ? '<p>Hôm nay là ngày nghỉ, bạn cứ nghỉ ngơi thật tốt nhé.</p>'
      : '<p>Hôm nay bạn <b>chưa nhận phiếu</b>. Còn thời gian đến tối, Cam tin bạn làm được!</p>';
    const stats = ev ? `<p>Việc chính: ${ev.mainDone}/${ev.mainTotal} · Việc phụ: ${ev.subDone}/${ev.subTotal} · Thói quen: ${ev.habitDone}/${ev.habitTotal}${ev.excused ? ` · Được bỏ qua: ${ev.excused}` : ''}</p>` : '';
    const focus = await this.days.focusMinutes(date);
    return {
      subject: '🌙 Hôm nay của bạn thế nào? Cam hỏi thăm nè',
      html: this.wrap('Buổi tối của bạn', `${ticket}${stats}<p>Bạn đã tập trung ${focus} phút hôm nay.</p><p>Hôm nay bạn thấy thế nào? Viết vài dòng nhật ký và up vài tấm ảnh nhé 📔</p>${quote}`),
    };
  }

  /** Gửi email báo tin cho vợ (không làm hỏng việc chính nếu chưa cấu hình hoặc gửi lỗi). */
  notifyWife(subject: string, bodyHtml: string) {
    (async () => {
      const st = await this.settings.get();
      const t = this.transporter();
      if (!st.email || !t || !process.env.SMTP_PASS) return;
      await t.sendMail({
        from: process.env.MAIL_FROM || process.env.SMTP_USER,
        to: st.email,
        subject,
        html: this.wrap(subject, bodyHtml),
      });
    })().catch((e: any) => this.log.warn('Không gửi được thư báo: ' + (e?.message || e)));
  }

  async send(slot: 'morning' | 'noon' | 'evening', to?: string) {
    const st = await this.settings.get();
    const email = to || st.email;
    if (!email) throw new BadRequestException('Chưa có địa chỉ email nhận thư.');
    const problem = this.configProblem();
    if (problem) throw new ServiceUnavailableException(problem);
    const t = this.transporter()!;
    const { subject, html } = await this.build(slot);
    try {
      await t.sendMail({ from: process.env.MAIL_FROM || process.env.SMTP_USER, to: email, subject, html });
    } catch (e: any) {
      throw new ServiceUnavailableException(this.friendly(e));
    }
  }

  onModuleInit() {
    const p = this.configProblem();
    if (p) this.log.warn('Email chưa gửi được: ' + p);
    else this.log.log('Email đã cấu hình, sẽ gửi theo giờ trong Cài đặt.');
  }

  /**
   * Chạy mỗi phút. Thư được gửi khi đã đến giờ hẹn (và chưa quá 60 phút), chưa gửi thành công hôm nay.
   * Nhờ vậy máy chủ khởi động lại hay chậm vài phút cũng không bị lỡ thư.
   * Nếu gửi lỗi thì thử lại sau 10 phút, tối đa 3 lần.
   */
  @Cron(CronExpression.EVERY_MINUTE)
  async tick() {
    if (this.running) return;
    this.running = true;
    try {
      const st = await this.settings.get();
      if (!st.mailEnabled || !st.email || this.configProblem()) return;
      const date = localDateStr();
      const toMin = (hm: string) => +hm.slice(0, 2) * 60 + +hm.slice(3, 5);
      const nowMin = toMin(localHM());
      for (const slot of ['morning', 'noon', 'evening'] as const) {
        const late = nowMin - toMin(st.mailTimes[slot]);
        if (late < 0 || late > 60) continue;
        const rec: any = await this.mlog.findOne({ date, slot }).lean();
        if (rec?.ok) continue;
        if (rec) {
          if ((rec.attempts || 1) >= 3) continue;
          if (Date.now() - new Date(rec.updatedAt || rec.createdAt).getTime() < 10 * 60000) continue;
        }
        const attempts = (rec?.attempts || (rec ? 1 : 0)) + 1;
        await this.mlog.updateOne({ date, slot }, { $set: { ok: false, attempts } }, { upsert: true });
        try {
          await this.send(slot);
          await this.mlog.updateOne({ date, slot }, { $set: { ok: true, error: '' } });
          this.log.log(`Đã gửi thư ${slot}`);
        } catch (e: any) {
          const m = String(e?.response?.message || e?.message || e);
          await this.mlog.updateOne({ date, slot }, { $set: { error: m } });
          this.log.error(`Gửi thư ${slot} lỗi (lần ${attempts}): ${m}`);
        }
      }
    } catch (e: any) {
      this.log.error('Lịch gửi thư lỗi: ' + (e?.message || e));
    } finally {
      this.running = false;
    }
  }
}
