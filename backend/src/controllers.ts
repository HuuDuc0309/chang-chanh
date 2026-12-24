import {
  BadRequestException,
  Body,
  CanActivate,
  Controller,
  Delete,
  ExecutionContext,
  ForbiddenException,
  Get,
  Injectable,
  NotFoundException,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
  Res,
  SetMetadata,
  UnauthorizedException,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import { FileInterceptor } from '@nestjs/platform-express';
import { Model } from 'mongoose';
import { randomUUID, timingSafeEqual } from 'crypto';
import { DATE_RE, HM_RE, addDays, dowMon, localDateStr, weekStartOf } from './rules';
import {
  AiService,
  DaysService,
  FilesService,
  MailService,
  QuotesService,
  SettingsService,
} from './services';

type AnyModel = Model<any>;
export const bad = (m: string) => new BadRequestException(m);
export const chkDate = (d: string) => {
  if (!DATE_RE.test(d || '')) throw bad('Ngày không hợp lệ');
  return d;
};
const chkHM = (v: any) => {
  if (v === null || v === undefined || v === '') return null;
  if (!HM_RE.test(v)) throw bad('Giờ không hợp lệ (dạng 08:30)');
  return v as string;
};
export const cleanText = (v: any, max = 300) => String(v ?? '').trim().slice(0, max);

export async function prepareImage(file: any): Promise<{ buf: Buffer; type: string; ext: string }> {
  if (!file) throw bad('Chưa chọn ảnh');
  if (!/^image\//.test(file.mimetype)) throw bad('Chỉ up được file ảnh');
  try {
    const sharp = require('sharp');
    const buf = await sharp(file.buffer).rotate().resize({ width: 1800, height: 1800, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 82 }).toBuffer();
    return { buf, type: 'image/jpeg', ext: 'jpg' };
  } catch {
    const ext = (file.mimetype.split('/')[1] || 'jpg').replace(/[^a-z0-9]/gi, '').slice(0, 5) || 'jpg';
    return { buf: file.buffer, type: file.mimetype, ext };
  }
}

// ---------------------------------------------------------------- Auth
export const Public = () => SetMetadata('public', true);

/** Vai trò: vợ (chủ web) và chồng (chỉ xem việc của vợ + viết phiếu bé vợ ngoan). Mặc định chỉ vợ được vào. */
export type Role = 'wife' | 'husband';
export const Roles = (...roles: Role[]) => SetMetadata('roles', roles);

const sameSecret = (a: string, b: string) => b.length > 0 && a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private jwt: JwtService, private reflector: Reflector) {}
  canActivate(ctx: ExecutionContext) {
    if (this.reflector.getAllAndOverride<boolean>('public', [ctx.getHandler(), ctx.getClass()])) return true;
    const req = ctx.switchToHttp().getRequest();
    const token = req.cookies?.cam_token;
    if (!token) throw new UnauthorizedException('Bạn cần đăng nhập');
    let role: Role;
    try {
      const p: any = this.jwt.verify(token);
      role = p?.role === 'husband' ? 'husband' : 'wife'; // token cũ không có role = vợ
    } catch {
      throw new UnauthorizedException('Phiên đăng nhập đã hết hạn');
    }
    const allowed = this.reflector.getAllAndOverride<Role[]>('roles', [ctx.getHandler(), ctx.getClass()]) || ['wife'];
    if (!allowed.includes(role)) throw new ForbiddenException('Phần này không dành cho tài khoản của bạn nhé.');
    req.role = role;
    return true;
  }
}

const attempts = new Map<string, { n: number; at: number }>();

@Controller('auth')
@Roles('wife', 'husband')
export class AuthController {
  constructor(private jwt: JwtService) {}

  @Public()
  @Post('login')
  login(@Body() body: any, @Req() req: any, @Res({ passthrough: true }) res: any) {
    const ip = req.ip || 'x';
    const a = attempts.get(ip);
    if (a && Date.now() - a.at < 60000 && a.n >= 6) throw bad('Thử sai nhiều lần rồi, đợi 1 phút nhé.');
    const pw = String(body?.password ?? '');
    // Mật khẩu của vợ và của chồng khác nhau; nhập đúng mật khẩu nào thì vào vai đó.
    const role: Role | null = sameSecret(pw, process.env.APP_PASSWORD || '')
      ? 'wife'
      : sameSecret(pw, process.env.HUSBAND_PASSWORD || '')
      ? 'husband'
      : null;
    if (!role) {
      attempts.set(ip, { n: a && Date.now() - a.at < 60000 ? a.n + 1 : 1, at: Date.now() });
      throw new UnauthorizedException('Sai mật khẩu rồi');
    }
    attempts.delete(ip);
    res.cookie('cam_token', this.jwt.sign({ sub: role === 'wife' ? 'me' : 'husband', role }), {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.COOKIE_SECURE === 'true',
      maxAge: 30 * 24 * 3600 * 1000,
    });
    return { ok: true, role };
  }

  @Post('logout')
  logout(@Res({ passthrough: true }) res: any) {
    res.clearCookie('cam_token');
    return { ok: true };
  }

  @Get('me')
  me(@Req() req: any) {
    return { ok: true, role: req.role || 'wife' };
  }

  @Public()
  @Get('health')
  health() {
    return { ok: true };
  }
}

// ---------------------------------------------------------------- Tasks
@Controller('tasks')
export class TasksController {
  constructor(
    @InjectModel('Task') private t: AnyModel,
    @InjectModel('Subject') private subj: AnyModel,
    private days: DaysService,
  ) {}

  private async fields(b: any, partial: boolean) {
    const out: any = {};
    if (!partial || b.title !== undefined) {
      out.title = cleanText(b.title, 200);
      if (!out.title) throw bad('Việc cần có tên');
    }
    if (b.priority !== undefined) out.priority = b.priority === 'sub' ? 'sub' : 'main';
    if (b.done !== undefined) out.done = !!b.done;
    if (b.start !== undefined) out.start = chkHM(b.start);
    if (b.end !== undefined) out.end = chkHM(b.end);
    if (b.goalId !== undefined) out.goalId = b.goalId || null;
    if (b.subjectId !== undefined) {
      out.subjectId = b.subjectId || null;
      if (out.subjectId && b.goalId === undefined) {
        const s: any = await this.subj.findById(out.subjectId).lean();
        if (s?.goalId) out.goalId = s.goalId;
      }
    }
    if (b.date !== undefined) out.date = chkDate(b.date);
    if (b.note !== undefined) out.note = cleanText(b.note, 1000);
    if (b.excused !== undefined) out.excused = !!b.excused;
    return out;
  }

  /** Bỏ qua việc thì phải ghi lý do. */
  private excuseOk(o: { note?: string; excused?: boolean }) {
    if (o.excused && !(o.note || '').trim()) throw bad('Bạn ghi lý do ở ô ghi chú để được bỏ qua việc này nhé.');
  }

  private timeOk(o: { start?: string | null; end?: string | null }) {
    if (o.start && o.end && o.end <= o.start) throw bad('Giờ kết thúc phải sau giờ bắt đầu');
    if (o.end && !o.start) throw bad('Cần chọn giờ bắt đầu trước');
  }

  @Get()
  @Roles('wife', 'husband') // chồng được xem việc của vợ (chỉ xem)
  async list(@Query('date') date: string) {
    chkDate(date);
    const rows: any[] = await this.t.find({ date }).lean();
    rows.sort((a, b) => (a.start || '99:99').localeCompare(b.start || '99:99') || +new Date(a.createdAt) - +new Date(b.createdAt));
    return rows;
  }

  @Post()
  async create(@Body() b: any) {
    const f = await this.fields(b, false);
    if (!f.date) throw bad('Thiếu ngày');
    this.days.assertEditable(f.date);
    this.timeOk(f);
    this.excuseOk(f);
    const doc = await this.t.create(f);
    return { task: doc, day: await this.days.sync(f.date) };
  }

  @Patch(':id')
  async update(@Param('id') id: string, @Body() b: any) {
    const cur: any = await this.t.findById(id).lean();
    if (!cur) throw new NotFoundException();
    this.days.assertEditable(cur.date);
    const f = await this.fields(b, true);
    if (f.date) this.days.assertEditable(f.date);
    this.timeOk({ start: f.start !== undefined ? f.start : cur.start, end: f.end !== undefined ? f.end : cur.end });
    if (f.start === null) f.end = null;
    this.excuseOk({ note: f.note !== undefined ? f.note : cur.note, excused: f.excused !== undefined ? f.excused : cur.excused });
    const doc = await this.t.findByIdAndUpdate(id, { $set: f }, { new: true }).lean();
    const dates = new Set([cur.date, (doc as any).date]);
    let day: any = null;
    for (const d of dates) day = d === (doc as any).date ? await this.days.sync(d) : (await this.days.sync(d), day);
    return { task: doc, day };
  }

  @Delete(':id')
  async remove(@Param('id') id: string) {
    const cur: any = await this.t.findById(id).lean();
    if (!cur) throw new NotFoundException();
    this.days.assertEditable(cur.date);
    await this.t.deleteOne({ _id: id });
    return { day: await this.days.sync(cur.date) };
  }
}

// ---------------------------------------------------------------- Habits
@Controller('habits')
export class HabitsController {
  constructor(
    @InjectModel('Habit') private h: AnyModel,
    @InjectModel('HabitLog') private log: AnyModel,
    private days: DaysService,
  ) {}

  private daysArr(v: any) {
    const a = Array.isArray(v) ? v.map(Number).filter((n) => n >= 0 && n <= 6) : [0, 1, 2, 3, 4, 5, 6];
    const u = [...new Set(a)].sort();
    if (!u.length) throw bad('Chọn ít nhất một ngày trong tuần');
    return u;
  }

  @Get()
  async list() {
    const today = localDateStr();
    const rows: any[] = await this.h.find({ active: true }).sort({ createdAt: 1 }).lean();
    const out = [];
    for (const h of rows) out.push({ ...h, streak: await this.days.habitStreakFor(h, today) });
    return out;
  }

  @Post()
  async create(@Body() b: any) {
    const name = cleanText(b.name, 100);
    if (!name) throw bad('Thói quen cần có tên');
    const doc = await this.h.create({ name, days: this.daysArr(b.days), since: localDateStr() });
    await this.days.sync(localDateStr());
    return doc;
  }

  @Patch(':id')
  async update(@Param('id') id: string, @Body() b: any) {
    const set: any = {};
    if (b.name !== undefined) set.name = cleanText(b.name, 100) || undefined;
    if (b.days !== undefined) set.days = this.daysArr(b.days);
    const doc = await this.h.findByIdAndUpdate(id, { $set: set }, { new: true }).lean();
    if (!doc) throw new NotFoundException();
    await this.days.sync(localDateStr());
    return doc;
  }

  @Delete(':id')
  async remove(@Param('id') id: string) {
    await this.h.updateOne({ _id: id }, { $set: { active: false } });
    await this.days.sync(localDateStr());
    return { ok: true };
  }

  @Get('today')
  @Roles('wife', 'husband')
  today(@Query('date') date: string) {
    return this.days.habitsFor(chkDate(date || localDateStr()));
  }

  @Put(':id/log/:date')
  async setLog(@Param('id') id: string, @Param('date') date: string, @Body() b: any) {
    chkDate(date);
    this.days.assertEditable(date);
    const h = await this.h.findById(id).lean();
    if (!h) throw new NotFoundException();
    if (b?.done) await this.log.updateOne({ habitId: id, date }, { $set: { habitId: id, date } }, { upsert: true });
    else await this.log.deleteOne({ habitId: id, date });
    return { day: await this.days.sync(date) };
  }

  /** Bảng đánh dấu cả tháng: ym = YYYY-MM */
  @Get('month/:ym')
  async month(@Param('ym') ym: string) {
    if (!/^\d{4}-\d{2}$/.test(ym)) throw bad('Tháng không hợp lệ');
    const habits: any[] = await this.h.find({ active: true }).sort({ createdAt: 1 }).lean();
    const logs: any[] = await this.log.find({ date: new RegExp('^' + ym) }).lean();
    return {
      habits: habits.map((h) => ({ _id: String(h._id), name: h.name, days: h.days, since: h.since })),
      logs: logs.map((l) => ({ habitId: l.habitId, date: l.date })),
    };
  }
}

// ---------------------------------------------------------------- Goals
@Controller('goals')
export class GoalsController {
  constructor(@InjectModel('Goal') private g: AnyModel, @InjectModel('Task') private t: AnyModel) {}

  @Get()
  async list() {
    const goals: any[] = await this.g.find().sort({ deadline: 1, createdAt: 1 }).lean();
    const tasks: any[] = await this.t.find({ goalId: { $ne: null } }, { goalId: 1, done: 1 }).lean();
    const stat = new Map<string, { total: number; done: number }>();
    for (const t of tasks) {
      const s = stat.get(String(t.goalId)) || { total: 0, done: 0 };
      s.total++;
      if (t.done) s.done++;
      stat.set(String(t.goalId), s);
    }
    return goals.map((g) => {
      const ids = [String(g._id), ...goals.filter((c) => c.parentId === String(g._id)).map((c) => String(c._id))];
      let total = 0;
      let done = 0;
      for (const id of ids) {
        const s = stat.get(id);
        if (s) {
          total += s.total;
          done += s.done;
        }
      }
      // Mục tiêu cũ (tạo trước khi chia theo năm/tháng/tuần) thì suy ra năm/tháng từ ngày hạn hoặc ngày tạo.
      const ref: string = g.deadline || localDateStr(new Date(g.createdAt || Date.now()));
      const year = g.year ?? +ref.slice(0, 4);
      const month = g.type === 'month' ? g.month ?? +ref.slice(5, 7) : g.month ?? null;
      return { ...g, year, month, tasksTotal: total, tasksDone: done, progress: total ? Math.round((done / total) * 100) : null };
    });
  }

  private fields(b: any, partial: boolean) {
    const o: any = {};
    if (!partial || b.title !== undefined) {
      o.title = cleanText(b.title, 200);
      if (!o.title) throw bad('Mục tiêu cần có tên');
    }
    if (b.type !== undefined) o.type = b.type === 'month' ? 'month' : b.type === 'week' ? 'week' : 'year';
    if (b.year !== undefined) {
      const y = Math.round(+b.year);
      if (!(y >= 2000 && y <= 2100)) throw bad('Năm không hợp lệ');
      o.year = y;
    }
    if (b.month !== undefined) {
      const m = Math.round(+b.month);
      if (!(m >= 1 && m <= 12)) throw bad('Tháng không hợp lệ');
      o.month = m;
    }
    if (b.weekStart !== undefined) o.weekStart = b.weekStart ? weekStartOf(chkDate(b.weekStart)) : null;
    if (b.deadline !== undefined) o.deadline = b.deadline ? chkDate(b.deadline) : null;
    if (b.parentId !== undefined) o.parentId = b.parentId || null;
    if (b.pinned !== undefined) o.pinned = !!b.pinned;
    if (b.done !== undefined) o.done = !!b.done;
    if (b.note !== undefined) o.note = cleanText(b.note, 2000);
    if (!partial) {
      if (o.type === 'year' && !o.year) throw bad('Thiếu năm của mục tiêu');
      if (o.type === 'month' && !(o.year && o.month)) throw bad('Thiếu tháng của mục tiêu');
      if (o.type === 'week' && !o.weekStart) throw bad('Thiếu tuần của mục tiêu');
    }
    return o;
  }

  @Post()
  async create(@Body() b: any) {
    const o = this.fields(b, false);
    if (o.pinned) await this.checkPins(null);
    return this.g.create(o);
  }

  private async checkPins(selfId: string | null) {
    const n = await this.g.countDocuments({ pinned: true, ...(selfId ? { _id: { $ne: selfId } } : {}) });
    if (n >= 3) throw bad('Chỉ ghim được tối đa 3 mục tiêu lên trang chủ.');
  }

  @Patch(':id')
  async update(@Param('id') id: string, @Body() b: any) {
    const o = this.fields(b, true);
    if (o.pinned) await this.checkPins(id);
    const doc = await this.g.findByIdAndUpdate(id, { $set: o }, { new: true }).lean();
    if (!doc) throw new NotFoundException();
    return doc;
  }

  @Delete(':id')
  async remove(@Param('id') id: string) {
    await this.g.updateMany({ parentId: id }, { $set: { parentId: null } });
    await this.t.updateMany({ goalId: id }, { $set: { goalId: null } });
    await this.g.deleteOne({ _id: id });
    return { ok: true };
  }
}

// ---------------------------------------------------------------- Subjects (Học tập)
@Controller('subjects')
export class SubjectsController {
  constructor(
    @InjectModel('Subject') private s: AnyModel,
    @InjectModel('Pomo') private p: AnyModel,
    @InjectModel('Task') private t: AnyModel,
  ) {}

  @Get()
  async list() {
    const subs: any[] = await this.s.find().sort({ createdAt: 1 }).lean();
    const today = localDateStr();
    const weekStart = addDays(today, -dowMon(today));
    const pomos: any[] = await this.p.find({ subjectId: { $ne: null } }).lean();
    return subs.map((s) => {
      const mine = pomos.filter((p) => p.subjectId === String(s._id));
      return {
        ...s,
        totalMinutes: mine.reduce((a, p) => a + p.minutes, 0),
        weekMinutes: mine.filter((p) => p.date >= weekStart).reduce((a, p) => a + p.minutes, 0),
      };
    });
  }

  @Post()
  create(@Body() b: any) {
    const name = cleanText(b.name, 100);
    if (!name) throw bad('Môn học cần có tên');
    return this.s.create({ name, goalId: b.goalId || null, color: cleanText(b.color, 20) || '#ffb3c7' });
  }

  @Patch(':id')
  async update(@Param('id') id: string, @Body() b: any) {
    const set: any = {};
    if (b.name !== undefined) set.name = cleanText(b.name, 100);
    if (b.goalId !== undefined) set.goalId = b.goalId || null;
    if (b.notes !== undefined) set.notes = String(b.notes).slice(0, 100000);
    if (b.color !== undefined) set.color = cleanText(b.color, 20);
    const doc = await this.s.findByIdAndUpdate(id, { $set: set }, { new: true }).lean();
    if (!doc) throw new NotFoundException();
    return doc;
  }

  @Delete(':id')
  async remove(@Param('id') id: string) {
    await this.t.updateMany({ subjectId: id }, { $set: { subjectId: null } });
    await this.s.deleteOne({ _id: id });
    return { ok: true };
  }
}

// ---------------------------------------------------------------- Pomodoro
@Controller('pomodoro')
export class PomodoroController {
  constructor(@InjectModel('Pomo') private p: AnyModel, @InjectModel('Task') private t: AnyModel) {}

  @Post()
  async log(@Body() b: any) {
    const minutes = Math.round(+b.minutes);
    if (!(minutes >= 1 && minutes <= 240)) throw bad('Số phút không hợp lệ');
    let subjectId = b.subjectId || null;
    const taskId = b.taskId || null;
    if (taskId) {
      const t: any = await this.t.findById(taskId).lean();
      if (t) {
        subjectId = subjectId || t.subjectId || null;
        await this.t.updateOne({ _id: taskId }, { $inc: { focusMinutes: minutes } });
      }
    }
    const endedAt = b.endedAt ? new Date(b.endedAt) : new Date();
    return this.p.create({ taskId, subjectId, minutes, endedAt, date: localDateStr(endedAt) });
  }

  @Get('summary')
  async summary(@Query('date') date: string) {
    chkDate(date);
    const rows: any[] = await this.p.find({ date }).lean();
    const byTask: Record<string, number> = {};
    for (const r of rows) if (r.taskId) byTask[r.taskId] = (byTask[r.taskId] || 0) + r.minutes;
    return { date, totalMinutes: rows.reduce((a, r) => a + r.minutes, 0), rounds: rows.length, byTask };
  }
}

// ---------------------------------------------------------------- Diary
@Controller('diary')
export class DiaryController {
  constructor(
    @InjectModel('Diary') private d: AnyModel,
    @InjectModel('Task') private t: AnyModel,
    private files: FilesService,
    private days: DaysService,
  ) {}

  @Get()
  async month(@Query('month') ym: string) {
    if (!/^\d{4}-\d{2}$/.test(ym || '')) throw bad('Tháng không hợp lệ');
    const rows: any[] = await this.d.find({ date: new RegExp('^' + ym) }).lean();
    return rows.map((r) => ({
      date: r.date,
      mood: r.mood,
      hasText: !!(r.content || '').trim(),
      photoCount: r.photos.length,
      cover: r.photos[0]?.key || null,
    }));
  }

  @Get('album')
  async album() {
    const rows: any[] = await this.d.find({ 'photos.0': { $exists: true } }).sort({ date: -1 }).limit(300).lean();
    return rows.flatMap((r) => r.photos.map((p: any) => ({ date: r.date, key: p.key, caption: p.caption })));
  }

  @Get(':date')
  async get(@Param('date') date: string) {
    chkDate(date);
    const doc: any = await this.d.findOne({ date }).lean();
    const day = await this.days.get(date);
    const focus = await this.days.focusMinutes(date);
    const tasks: any[] = await this.t.find({ date }).lean();
    return {
      date,
      mood: doc?.mood || 'happy',
      content: doc?.content || '',
      photos: doc?.photos || [],
      remark: doc?.remark || '',
      summary: {
        status: day.status,
        ev: day.ev,
        focusMinutes: focus,
        doneTasks: tasks.filter((x) => x.done).map((x) => x.title),
      },
    };
  }

  @Put(':date')
  async save(@Param('date') date: string, @Body() b: any) {
    chkDate(date);
    const set: any = {};
    if (b.mood !== undefined) set.mood = cleanText(b.mood, 20) || 'happy';
    if (b.content !== undefined) set.content = String(b.content).slice(0, 50000);
    if (b.remark !== undefined) set.remark = cleanText(b.remark, 1000);
    await this.d.updateOne({ date }, { $set: set, $setOnInsert: { date } }, { upsert: true });
    return { ok: true };
  }

  @Post(':date/photos')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 15 * 1024 * 1024 } }))
  async upload(@Param('date') date: string, @UploadedFile() file: any, @Body() b: any) {
    chkDate(date);
    const { buf, type, ext } = await prepareImage(file);
    const key = `diary/${date}/${randomUUID()}.${ext}`;
    await this.files.put(key, buf, type);
    const photo = { key, caption: cleanText(b?.caption, 200) };
    await this.d.updateOne({ date }, { $push: { photos: photo }, $setOnInsert: { date } }, { upsert: true });
    return photo;
  }

  @Patch(':date/photos')
  async caption(@Param('date') date: string, @Body() b: any) {
    chkDate(date);
    await this.d.updateOne({ date, 'photos.key': b.key }, { $set: { 'photos.$.caption': cleanText(b.caption, 200) } });
    return { ok: true };
  }

  @Delete(':date/photos')
  async removePhoto(@Param('date') date: string, @Query('key') key: string) {
    chkDate(date);
    await this.d.updateOne({ date }, { $pull: { photos: { key } } });
    if (key && key.startsWith('diary/')) await this.files.remove(key);
    return { ok: true };
  }
}

@Controller('files')
@Roles('wife', 'husband')
export class FilesController {
  constructor(private files: FilesService) {}

  @Post('upload')
  @Roles('wife')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 15 * 1024 * 1024 } }))
  async upload(@UploadedFile() file: any) {
    const { buf, type, ext } = await prepareImage(file);
    const key = `notes/${randomUUID()}.${ext}`;
    await this.files.put(key, buf, type);
    return { key };
  }

  @Get('*')
  async get(@Param('0') key: string, @Req() req: any, @Res() res: any) {
    const isVoucherFile = !!key && (key.startsWith('voucher/') || key.startsWith('proof/'));
    const ok = !!key && !key.includes('..') && (isVoucherFile || key.startsWith('diary/') || key.startsWith('notes/'));
    // Chồng chỉ xem được ảnh trên phiếu và ảnh chuyển khoản, không xem được nhật ký / ghi chú của vợ.
    if (!ok || (req.role === 'husband' && !isVoucherFile)) throw new NotFoundException();
    try {
      const { stream, type, size } = await this.files.stream(key);
      res.setHeader('Content-Type', type);
      res.setHeader('Content-Length', size);
      res.setHeader('Cache-Control', 'private, max-age=86400');
      stream.pipe(res);
    } catch {
      throw new NotFoundException();
    }
  }
}

// ---------------------------------------------------------------- Days, tickets, rewards
@Controller()
export class DaysController {
  constructor(
    private days: DaysService,
    private quotes: QuotesService,
    @InjectModel('Reward') private reward: AnyModel,
    @InjectModel('Redemption') private red: AnyModel,
    @InjectModel('Goal') private goal: AnyModel,
  ) {}

  @Get('days/range')
  async range(@Query('from') from: string, @Query('to') to: string) {
    chkDate(from);
    chkDate(to);
    return this.days.statusMap(from, to);
  }

  @Get('days/:date')
  @Roles('wife', 'husband')
  async day(@Param('date') date: string) {
    chkDate(date);
    const day = await this.days.get(date);
    const q = await this.quotes.today(date);
    return { ...day, ...q };
  }

  @Put('days/:date/rest')
  rest(@Param('date') date: string, @Body() b: any) {
    return this.days.setRest(chkDate(date), !!b?.rest);
  }

  @Get('home')
  async home() {
    const date = localDateStr();
    const [day, q, pinned] = await Promise.all([
      this.days.get(date),
      this.quotes.today(date),
      this.goal.find({ pinned: true, done: false }).lean(),
    ]);
    return { date, ...day, ...q, pinned };
  }

  @Get('tickets')
  async tickets() {
    const t = await this.days.tickets();
    const rewards: any[] = await this.reward.find().sort({ cost: 1 }).lean();
    return { ...t, rewards };
  }

  @Post('rewards')
  async addReward(@Body() b: any) {
    const title = cleanText(b.title, 120);
    const cost = Math.round(+b.cost);
    if (!title) throw bad('Phần thưởng cần có tên');
    if (!(cost >= 1 && cost <= 1000)) throw bad('Số phiếu cần từ 1 trở lên');
    return this.reward.create({ title, cost });
  }

  @Delete('rewards/:id')
  async delReward(@Param('id') id: string) {
    await this.reward.deleteOne({ _id: id });
    return { ok: true };
  }

  @Post('rewards/:id/redeem')
  async redeem(@Param('id') id: string) {
    const r: any = await this.reward.findById(id).lean();
    if (!r) throw new NotFoundException();
    const t = await this.days.tickets();
    if (t.balance < r.cost) throw bad(`Bạn mới có ${t.balance} phiếu, cần ${r.cost} phiếu để đổi.`);
    await this.red.create({ rewardId: id, title: r.title, cost: r.cost });
    return this.days.tickets();
  }
}

// ---------------------------------------------------------------- Quotes + Settings + AI + Mail
@Controller('quotes')
export class QuotesController {
  constructor(@InjectModel('Quote') private q: AnyModel) {}

  @Get()
  list() {
    return this.q.find().sort({ kind: 1, order: 1, createdAt: 1 }).lean();
  }

  @Post()
  async add(@Body() b: any) {
    const text = cleanText(b.text, 400);
    if (!text) throw bad('Câu quote đang trống');
    const kind = b.kind === 'cheer' ? 'cheer' : 'quote';
    const last: any = await this.q.findOne({ kind }).sort({ order: -1 }).lean();
    return this.q.create({ kind, text, author: cleanText(b.author, 80), order: (last?.order ?? -1) + 1 });
  }

  @Patch(':id')
  async edit(@Param('id') id: string, @Body() b: any) {
    const set: any = {};
    if (b.text !== undefined) set.text = cleanText(b.text, 400);
    if (b.author !== undefined) set.author = cleanText(b.author, 80);
    const doc = await this.q.findByIdAndUpdate(id, { $set: set }, { new: true }).lean();
    if (!doc) throw new NotFoundException();
    return doc;
  }

  @Delete(':id')
  async del(@Param('id') id: string) {
    await this.q.deleteOne({ _id: id });
    return { ok: true };
  }
}

@Controller('settings')
export class SettingsController {
  constructor(private s: SettingsService) {}
  @Get()
  get() {
    return this.s.get();
  }
  @Put()
  put(@Body() b: any) {
    return this.s.set(b || {});
  }
}

@Controller('ai')
export class AiController {
  private summarizing = false;

  constructor(
    private ai: AiService,
    private days: DaysService,
    @InjectModel('Task') private t: AnyModel,
    @InjectModel('Diary') private d: AnyModel,
    @InjectModel('Subject') private subj: AnyModel,
    @InjectModel('Chat') private chatM: AnyModel,
  ) {}

  private async context(date: string) {
    const day = await this.days.get(date);
    const tasks: any[] = await this.t.find({ date }).lean();
    const subs: any[] = await this.subj.find().lean();
    const ev = day.ev;
    const lines = tasks.map((t) => `- ${t.done ? '[xong]' : '[chưa]'} ${t.priority === 'main' ? '(chính)' : '(phụ)'} ${t.title}`);
    const subjects = subs.map((s) => s.name).join(', ') || '(chưa có)';
    return (
      `Ngày ${date}. Việc chính ${ev?.mainDone ?? 0}/${ev?.mainTotal ?? 0}, việc phụ ${ev?.subDone ?? 0}/${ev?.subTotal ?? 0}, ` +
      `thói quen ${ev?.habitDone ?? 0}/${ev?.habitTotal ?? 0}. Trạng thái phiếu: ${day.status}. Môn đang học: ${subjects}.\n` +
      (lines.join('\n') || '(chưa có việc nào)')
    );
  }

  private async getChat(): Promise<any> {
    await this.chatM.updateOne(
      { key: 'cam' },
      { $setOnInsert: { key: 'cam', messages: [], summary: '', summaryCount: 0 } },
      { upsert: true },
    );
    return this.chatM.findOne({ key: 'cam' }).lean();
  }

  /** Trả lại cuộc trò chuyện đã lưu để web hiện lại sau khi tải lại trang / vào lại web. */
  @Get('history')
  async history() {
    const c: any = await this.getChat();
    const all: any[] = c?.messages || [];
    return {
      messages: all.slice(-300).map((m: any) => ({ role: m.role, content: m.content, at: m.at })),
      total: all.length,
    };
  }

  /** Bắt đầu cuộc trò chuyện mới: xóa lịch sử và bản tóm tắt cũ. */
  @Delete('history')
  async clearHistory() {
    await this.chatM.updateOne(
      { key: 'cam' },
      { $set: { messages: [], summary: '', summaryCount: 0 }, $setOnInsert: { key: 'cam' } },
      { upsert: true },
    );
    return { ok: true };
  }

  @Post('chat')
  async chat(@Body() b: any) {
    let text = typeof b?.message === 'string' ? b.message : '';
    if (!text.trim() && Array.isArray(b?.messages) && b.messages.length) {
      // Tương thích với bản web cũ (gửi cả danh sách tin nhắn): lấy tin nhắn mới nhất của Trang.
      const lastUser = [...b.messages].reverse().find((m: any) => m?.role === 'user' && typeof m?.content === 'string');
      text = lastUser?.content || '';
    }
    text = String(text || '').trim().slice(0, 4000);
    if (!text) throw bad('Chưa có tin nhắn');

    await this.getChat();
    await this.chatM.updateOne({ key: 'cam' }, { $push: { messages: { role: 'user', content: text, at: new Date() } } });
    const doc: any = await this.chatM.findOne({ key: 'cam' }).lean();
    const all: any[] = doc?.messages || [];
    const covered = Math.min(doc?.summaryCount || 0, all.length);
    const recent = all.slice(covered).map((m: any) => ({ role: m.role, content: m.content }));
    const reply = await this.ai.chat(recent, await this.context(localDateStr()), doc?.summary || '');
    await this.chatM.updateOne({ key: 'cam' }, { $push: { messages: { role: 'assistant', content: reply, at: new Date() } } });

    // Giữ tối đa 600 tin nhắn gần nhất cho kho dữ liệu gọn gàng.
    const after: any = await this.chatM.findOne({ key: 'cam' }).lean();
    const total = (after?.messages || []).length;
    if (total > 600) {
      const cut = total - 600;
      const newCount = Math.max(0, (after?.summaryCount || 0) - cut);
      await this.chatM.updateOne(
        { key: 'cam' },
        { $set: { summaryCount: newCount }, $push: { messages: { $each: [], $slice: -600 } } },
      );
    }

    // Tóm tắt dần phần trò chuyện cũ để Cam nhớ ngữ cảnh lâu dài (chạy nền, không bắt Trang chờ).
    this.maybeSummarize().catch(() => {});

    return { reply };
  }

  /** Khi cuộc trò chuyện dài ra: gộp phần cũ (ngoài 24 tin gần nhất) vào bản tóm tắt để Cam nhớ. */
  private async maybeSummarize() {
    if (this.summarizing) return;
    const doc: any = await this.chatM.findOne({ key: 'cam' }).lean();
    const msgs: any[] = doc?.messages || [];
    const KEEP = 24;
    const covered = Math.min(doc?.summaryCount || 0, msgs.length);
    const cutoff = msgs.length - KEEP;
    if (cutoff - covered < 12) return;
    this.summarizing = true;
    try {
      const older = msgs.slice(covered, cutoff).map((m) => ({ role: m.role, content: m.content }));
      const summary = await this.ai.summarize(doc?.summary || '', older);
      if (summary) await this.chatM.updateOne({ key: 'cam' }, { $set: { summary, summaryCount: cutoff } });
    } finally {
      this.summarizing = false;
    }
  }

  @Post('diary-remark')
  async remark(@Body() b: any) {
    const date = chkDate(b?.date || localDateStr());
    const diary: any = await this.d.findOne({ date }).lean();
    const reply = await this.ai.remark(await this.context(date), diary?.content || '');
    await this.d.updateOne({ date }, { $set: { remark: reply }, $setOnInsert: { date } }, { upsert: true });
    return { reply };
  }
}

@Controller('mail')
export class MailController {
  constructor(private mail: MailService) {}

  @Get('status')
  status() {
    return this.mail.status();
  }

  @Post('test')
  async test(@Body() b: any) {
    const slot = ['morning', 'noon', 'evening'].includes(b?.slot) ? b.slot : 'morning';
    await this.mail.send(slot);
    return { ok: true };
  }
}
