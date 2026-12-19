import {
  Body,
  Controller,
  Delete,
  Get,
  Injectable,
  NotFoundException,
  Param,
  Post,
  Put,
  Req,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { FileInterceptor } from '@nestjs/platform-express';
import { randomUUID } from 'crypto';
import { existsSync } from 'fs';
import { join } from 'path';
import { Model } from 'mongoose';
import { bad, cleanText, prepareImage, Roles } from './controllers';
import {
  DayStatus,
  DATE_RE,
  VOUCHER_DEFAULT_AMOUNT,
  VOUCHER_MIN_DAYS,
  addDays,
  countTicketDays,
  localDateStr,
  weekDates,
  weekStartOf,
} from './rules';
import { DaysService, FilesService, MailService } from './services';

type AnyModel = Model<any>;

// ---------------------------------------------------------------- làm sạch dữ liệu thiết kế phiếu
const HEX = /^#[0-9a-fA-F]{3,8}$/;
const SLUG = /^[A-Za-z0-9_-]{1,32}$/;
const num = (v: any, lo: number, hi: number, d: number) => (Number.isFinite(+v) ? Math.min(hi, Math.max(lo, +v)) : d);
const color = (v: any, d: string) => (typeof v === 'string' && HEX.test(v) ? v : d);
const slug = (v: any, d: string) => (typeof v === 'string' && SLUG.test(v) ? v : d);

/** Dữ liệu thiết kế do trình duyệt gửi lên: chỉ giữ những trường hợp lệ, giới hạn kích thước. */
export function cleanDesign(raw: any) {
  if (!raw || typeof raw !== 'object') throw bad('Thiết kế phiếu không hợp lệ');
  const c = raw.colors || {};
  const items: any[] = [];
  for (const it of Array.isArray(raw.items) ? raw.items.slice(0, 60) : []) {
    if (!it || typeof it !== 'object') continue;
    const base = {
      id: slug(it.id, randomUUID().slice(0, 8)),
      x: num(it.x, -20, 120, 50),
      y: num(it.y, -20, 120, 50),
      rot: num(it.rot, -360, 360, 0),
    };
    if (it.type === 'text') {
      items.push({
        ...base,
        type: 'text',
        role: slug(it.role, 'free'),
        text: String(it.text ?? '').slice(0, 600),
        font: typeof it.font === 'string' && /^[A-Za-z0-9 ]{1,40}$/.test(it.font) ? it.font : 'Dancing Script',
        size: num(it.size, 1.5, 30, 6),
        w: num(it.w, 5, 120, 70),
        color: color(it.color, '#5b3a45'),
        align: ['left', 'center', 'right'].includes(it.align) ? it.align : 'center',
        bold: !!it.bold,
        shadow: !!it.shadow,
      });
    } else if (it.type === 'sticker') {
      const kind = it.kind === 'svg' ? 'svg' : 'emoji';
      items.push({
        ...base,
        type: 'sticker',
        kind,
        v: kind === 'svg' ? slug(it.v, 'heart') : String(it.v ?? '').slice(0, 16),
        size: num(it.size, 2, 60, 12),
        color: color(it.color, '#ff7fa3'),
        flip: !!it.flip,
      });
    } else if (it.type === 'photo') {
      const key = String(it.key ?? '');
      if (!/^voucher\/[A-Za-z0-9._-]+$/.test(key)) continue;
      items.push({
        ...base,
        type: 'photo',
        key,
        w: num(it.w, 8, 110, 40),
        frame: slug(it.frame, 'polaroid'),
      });
    }
  }
  return {
    v: 1,
    shape: slug(raw.shape, 'ticket'),
    pattern: slug(raw.pattern, 'none'),
    border: slug(raw.border, 'solid'),
    colors: {
      bg1: color(c.bg1, '#fff5f8'),
      bg2: color(c.bg2, '#ffe0ea'),
      border: color(c.border, '#e8668b'),
      ink: color(c.ink, '#5b3a45'),
      accent: color(c.accent, '#ff7fa3'),
    },
    items,
  };
}

// ---------------------------------------------------------------- dịch vụ
@Injectable()
export class VoucherService {
  constructor(
    @InjectModel('Voucher') private vm: AnyModel,
    @InjectModel('Setting') private sm: AnyModel,
    @InjectModel('Day') private dm: AnyModel,
    private days: DaysService,
  ) {}

  async config() {
    const doc: any = await this.sm.findOne({ key: 'voucher' }).lean();
    const v = doc?.value || {};
    return {
      amount: Math.round(num(v.amount, 1000, 100000000, VOUCHER_DEFAULT_AMOUNT)),
      minDays: VOUCHER_MIN_DAYS,
    };
  }

  async setConfig(b: any) {
    if (b?.amount !== undefined) {
      const a = Math.round(+b.amount);
      if (!(a >= 1000 && a <= 100000000)) throw bad('Số tiền thưởng cần từ 1.000đ trở lên');
      await this.sm.updateOne({ key: 'voucher' }, { $set: { value: { amount: a } } }, { upsert: true });
    }
    return this.config();
  }

  /** Trạng thái từng ngày của một tuần (ngày chưa tới là 'future'). Tự chốt các ngày đã qua. */
  async dayStatuses(weekStart: string): Promise<{ date: string; status: DayStatus | 'future' }[]> {
    const today = localDateStr();
    const dates = weekDates(weekStart);
    const past = dates.filter((d) => d <= today);
    const docs: any[] = await this.dm.find({ date: { $in: past } }).lean();
    const byDate = new Map(docs.map((d) => [d.date, d]));
    const out: { date: string; status: DayStatus | 'future' }[] = [];
    for (const d of dates) {
      if (d > today) {
        out.push({ date: d, status: 'future' });
        continue;
      }
      const doc = byDate.get(d);
      if (doc?.closedFinal) out.push({ date: d, status: doc.status });
      // Ngày đã qua mà chưa từng có bản ghi nghĩa là chưa ai tick gì → coi là trống, không tạo thêm dữ liệu.
      else if (!doc && d !== today) out.push({ date: d, status: 'empty' });
      else out.push({ date: d, status: (await this.days.get(d)).status });
    }
    return out;
  }

  summary(v: any) {
    return {
      id: String(v._id),
      weekStart: v.weekStart,
      weekEnd: addDays(v.weekStart, 6),
      status: v.status as 'draft' | 'sent',
      amount: v.amount,
      ticketDays: v.ticketDays,
      sentAt: v.sentAt,
      seenAt: v.seenAt,
      pay: {
        status: (v.pay?.status || 'unpaid') as 'unpaid' | 'paid',
        proofKey: v.pay?.proofKey || '',
        paidAt: v.pay?.paidAt || null,
        note: v.pay?.note || '',
        seenAt: v.pay?.seenAt || null,
      },
    };
  }

  async weeks(limit = 26) {
    const today = localDateStr();
    const cur = weekStartOf(today);
    const first: any = await this.dm.findOne().sort({ date: 1 }).lean();
    const vouchers: any[] = await this.vm.find().lean();
    const byWeek = new Map(vouchers.map((v) => [v.weekStart, v]));
    let from = weekStartOf(first?.date || today);
    for (const v of vouchers) if (v.weekStart < from) from = v.weekStart;
    const floor = addDays(cur, -7 * (limit - 1));
    if (from < floor) from = floor;
    const cfg = await this.config();
    const out: any[] = [];
    for (let ws = cur; ws >= from; ws = addDays(ws, -7)) {
      const days = await this.dayStatuses(ws);
      const map: Record<string, DayStatus> = {};
      for (const d of days) if (d.status !== 'future') map[d.date] = d.status as DayStatus;
      const ticketDays = countTicketDays(map, ws);
      const v = byWeek.get(ws);
      out.push({
        weekStart: ws,
        weekEnd: addDays(ws, 6),
        isCurrent: ws === cur,
        days,
        ticketDays,
        minDays: cfg.minDays,
        qualified: ticketDays >= cfg.minDays,
        voucher: v ? this.summary(v) : null,
      });
    }
    return out;
  }

  async find(id: string) {
    let v: any = null;
    try {
      v = await this.vm.findById(id).lean();
    } catch {
      /* id sai định dạng */
    }
    if (!v) throw new NotFoundException('Không tìm thấy phiếu này');
    return v;
  }

  async detail(v: any) {
    const days = await this.dayStatuses(v.weekStart);
    return { ...this.summary(v), design: v.design, days };
  }
}

// ---------------------------------------------------------------- các đường dẫn
@Controller('vouchers')
@Roles('wife', 'husband')
export class VoucherController {
  constructor(
    private svc: VoucherService,
    private files: FilesService,
    private mail: MailService,
    @InjectModel('Voucher') private vm: AnyModel,
  ) {}

  private isWife(req: any) {
    return req.role !== 'husband';
  }

  /** Vợ chỉ thấy phiếu đã gửi; chồng thấy cả bản nháp. */
  private async visible(id: string, req: any) {
    const v = await this.svc.find(id);
    if (this.isWife(req) && v.status !== 'sent') throw new NotFoundException('Không tìm thấy phiếu này');
    return v;
  }

  @Get('config')
  config() {
    return this.svc.config();
  }

  @Put('config')
  setConfig(@Body() b: any) {
    return this.svc.setConfig(b || {});
  }

  @Get('weeks')
  async weeks(@Req() req: any) {
    const list = await this.svc.weeks();
    if (!this.isWife(req)) return list;
    // Vợ chỉ thấy các tuần đã có phiếu gửi; bản nháp của chồng được giữ bí mật cho tới khi gửi.
    return list.map((w) => (w.voucher && w.voucher.status !== 'sent' ? { ...w, voucher: null } : w));
  }

  /** Số thông báo chờ xử lý, khác nhau theo vai trò. */
  @Get('badges')
  async badges(@Req() req: any) {
    if (this.isWife(req)) {
      const rows: any[] = await this.vm.find({ status: 'sent' }).lean();
      const items = rows
        .flatMap((v) => {
          const out: any[] = [];
          if (!v.seenAt) out.push({ id: String(v._id), weekStart: v.weekStart, kind: 'new', amount: v.amount });
          else if (v.pay?.status === 'paid' && !v.pay?.seenAt) out.push({ id: String(v._id), weekStart: v.weekStart, kind: 'paid', amount: v.amount });
          return out;
        })
        .sort((a, b) => (a.weekStart < b.weekStart ? 1 : -1));
      return { role: 'wife', count: items.length, items };
    }
    const weeks = await this.svc.weeks(8);
    const toWrite = weeks.filter((w) => w.qualified && !w.voucher).map((w) => ({ weekStart: w.weekStart, ticketDays: w.ticketDays }));
    const toSend = weeks.filter((w) => w.voucher && w.voucher.status === 'draft').map((w) => ({ id: w.voucher.id, weekStart: w.weekStart }));
    const toPay = weeks
      .filter((w) => w.voucher && w.voucher.status === 'sent' && w.voucher.pay.status !== 'paid')
      .map((w) => ({ id: w.voucher.id, weekStart: w.weekStart }));
    return { role: 'husband', count: toWrite.length + toSend.length + toPay.length, toWrite, toSend, toPay };
  }

  @Get()
  async list(@Req() req: any) {
    const filter = this.isWife(req) ? { status: 'sent' } : {};
    const rows: any[] = await this.vm.find(filter).sort({ weekStart: -1 }).lean();
    return rows.map((v) => ({ ...this.svc.summary(v), design: v.design }));
  }

  @Post('photo')
  @Roles('husband')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 15 * 1024 * 1024 } }))
  async photo(@UploadedFile() file: any) {
    const { buf, type, ext } = await prepareImage(file);
    const key = `voucher/${randomUUID()}.${ext}`;
    await this.files.put(key, buf, type);
    return { key };
  }

  @Post()
  @Roles('husband')
  async create(@Body() b: any) {
    const weekStart = String(b?.weekStart || '');
    if (!DATE_RE.test(weekStart) || weekStartOf(weekStart) !== weekStart) throw bad('Tuần không hợp lệ');
    if (weekStart > localDateStr()) throw bad('Tuần này chưa tới nên chưa viết phiếu được nhé.');
    const cfg = await this.svc.config();
    const days = await this.svc.dayStatuses(weekStart);
    const map: Record<string, DayStatus> = {};
    for (const d of days) if (d.status !== 'future') map[d.date] = d.status as DayStatus;
    const ticketDays = countTicketDays(map, weekStart);
    if (ticketDays < cfg.minDays) throw bad(`Tuần này vợ mới được ${ticketDays}/7 phiếu, cần ít nhất ${cfg.minDays}/7 mới viết được phiếu bé vợ ngoan.`);
    if (await this.vm.findOne({ weekStart })) throw bad('Tuần này đã có phiếu rồi, bạn mở phiếu đó để sửa nhé.');
    const design = cleanDesign(b?.design);
    let doc: any;
    try {
      doc = await this.vm.create({ weekStart, design, amount: cfg.amount, ticketDays, status: 'draft' });
    } catch (e: any) {
      if (e?.code === 11000) throw bad('Tuần này đã có phiếu rồi.');
      throw e;
    }
    if (b?.send) await this.doSend(String(doc._id));
    return this.svc.detail(await this.svc.find(String(doc._id)));
  }

  @Get(':id')
  async get(@Param('id') id: string, @Req() req: any) {
    return this.svc.detail(await this.visible(id, req));
  }

  @Put(':id')
  @Roles('husband')
  async update(@Param('id') id: string, @Body() b: any) {
    await this.svc.find(id);
    const set: any = {};
    if (b?.design !== undefined) set.design = cleanDesign(b.design);
    if (Object.keys(set).length) await this.vm.updateOne({ _id: id }, { $set: set });
    if (b?.send) await this.doSend(id);
    return this.svc.detail(await this.svc.find(id));
  }

  private async doSend(id: string) {
    const v = await this.svc.find(id);
    if (v.status === 'sent') return;
    await this.vm.updateOne({ _id: id }, { $set: { status: 'sent', sentAt: new Date(), seenAt: null } });
    this.mail.notifyWife(
      '💌 Bạn vừa nhận được phiếu bé vợ ngoan!',
      `<p>Tuần ${v.weekStart.split('-').reverse().join('/')} bạn làm rất tốt nên chồng gửi tặng bạn <b>phiếu bé vợ ngoan</b> kèm phần thưởng <b>${Number(v.amount).toLocaleString('vi-VN')}đ</b>.</p><p>Mở web để xem phiếu nhé 🧡</p>`,
    );
  }

  @Post(':id/send')
  @Roles('husband')
  async send(@Param('id') id: string) {
    await this.doSend(id);
    return this.svc.detail(await this.svc.find(id));
  }

  @Delete(':id')
  @Roles('husband')
  async remove(@Param('id') id: string) {
    const v = await this.svc.find(id);
    if (v.status === 'sent') throw bad('Phiếu đã gửi cho vợ rồi nên không xóa được nữa.');
    await this.vm.deleteOne({ _id: id });
    return { ok: true };
  }

  /** Ảnh mã QR nhận tiền của vợ (MoMo/VietQR). Chỉ người đã đăng nhập mới xem được. */
  @Get('qr/image')
  qrImage(@Res() res: any) {
    const file = join(process.cwd(), 'assets', 'qr.png');
    if (!existsSync(file)) throw new NotFoundException('Chưa có ảnh mã QR');
    res.setHeader('Cache-Control', 'private, max-age=3600');
    res.sendFile(file);
  }

  @Post(':id/proof')
  @Roles('husband')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 15 * 1024 * 1024 } }))
  async proof(@Param('id') id: string, @UploadedFile() file: any, @Body() b: any) {
    const v = await this.svc.find(id);
    if (v.status !== 'sent') throw bad('Hãy gửi phiếu cho vợ trước, rồi mới up ảnh chuyển khoản nhé.');
    const { buf, type, ext } = await prepareImage(file);
    const key = `proof/${randomUUID()}.${ext}`;
    await this.files.put(key, buf, type);
    if (v.pay?.proofKey) await this.files.remove(v.pay.proofKey);
    await this.vm.updateOne(
      { _id: id },
      { $set: { pay: { status: 'paid', proofKey: key, paidAt: new Date(), note: cleanText(b?.note, 200), seenAt: null } } },
    );
    this.mail.notifyWife(
      '💸 Chồng đã chuyển khoản thưởng cho bạn',
      `<p>Chồng đã chuyển <b>${Number(v.amount).toLocaleString('vi-VN')}đ</b> thưởng phiếu bé vợ ngoan tuần ${v.weekStart.split('-').reverse().join('/')}. Mở web để xem ảnh chuyển khoản nhé 🧡</p>`,
    );
    return this.svc.detail(await this.svc.find(id));
  }

  @Delete(':id/proof')
  @Roles('husband')
  async removeProof(@Param('id') id: string) {
    const v = await this.svc.find(id);
    if (v.pay?.proofKey) await this.files.remove(v.pay.proofKey);
    await this.vm.updateOne({ _id: id }, { $set: { pay: { status: 'unpaid', proofKey: '', paidAt: null, note: '', seenAt: null } } });
    return this.svc.detail(await this.svc.find(id));
  }

  /** Vợ đã mở xem phiếu / xem thông báo chuyển khoản. */
  @Post(':id/seen')
  @Roles('wife')
  async seen(@Param('id') id: string) {
    const v = await this.visible(id, { role: 'wife' });
    const set: any = {};
    if (!v.seenAt) set.seenAt = new Date();
    if (v.pay?.status === 'paid' && !v.pay?.seenAt) set['pay.seenAt'] = new Date();
    if (Object.keys(set).length) await this.vm.updateOne({ _id: id }, { $set: set });
    return { ok: true };
  }
}
