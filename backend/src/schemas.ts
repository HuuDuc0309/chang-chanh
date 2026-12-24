import { Schema } from 'mongoose';

const opts = { timestamps: true };

export const TaskSchema = new Schema(
  {
    date: { type: String, index: true },
    title: { type: String, required: true },
    priority: { type: String, enum: ['main', 'sub'], default: 'main' },
    done: { type: Boolean, default: false },
    start: { type: String, default: null }, // HH:mm
    end: { type: String, default: null },
    goalId: { type: String, default: null },
    subjectId: { type: String, default: null },
    focusMinutes: { type: Number, default: 0 },
    note: { type: String, default: '' },
    excused: { type: Boolean, default: false }, // bỏ qua vì lý do chính đáng (cần có note)
  },
  opts,
);

export const HabitSchema = new Schema(
  {
    name: { type: String, required: true },
    days: { type: [Number], default: [0, 1, 2, 3, 4, 5, 6] }, // 0 = CN
    active: { type: Boolean, default: true },
    since: { type: String },
  },
  opts,
);

export const HabitLogSchema = new Schema({
  habitId: { type: String, index: true },
  date: { type: String, index: true },
});
HabitLogSchema.index({ habitId: 1, date: 1 }, { unique: true });

export const GoalSchema = new Schema(
  {
    title: { type: String, required: true },
    type: { type: String, enum: ['year', 'month', 'week'], default: 'year' },
    year: { type: Number, default: null }, // mục tiêu năm / tháng
    month: { type: Number, default: null }, // 1-12, mục tiêu tháng
    weekStart: { type: String, default: null }, // thứ Hai đầu tuần, mục tiêu tuần
    deadline: { type: String, default: null }, // YYYY-MM-DD
    parentId: { type: String, default: null },
    pinned: { type: Boolean, default: false },
    done: { type: Boolean, default: false },
    note: { type: String, default: '' },
  },
  opts,
);

export const SubjectSchema = new Schema(
  {
    name: { type: String, required: true },
    goalId: { type: String, default: null },
    notes: { type: String, default: '' },
    color: { type: String, default: '#ffb3c7' },
  },
  opts,
);

export const PomoSchema = new Schema(
  {
    taskId: { type: String, default: null },
    subjectId: { type: String, default: null },
    minutes: { type: Number, required: true },
    date: { type: String, index: true },
    endedAt: { type: Date },
  },
  opts,
);

export const DiarySchema = new Schema(
  {
    date: { type: String, unique: true },
    mood: { type: String, default: 'happy' },
    content: { type: String, default: '' },
    photos: {
      type: [{ key: String, caption: { type: String, default: '' } }],
      default: [],
    },
    remark: { type: String, default: '' },
  },
  opts,
);

export const DaySchema = new Schema(
  {
    date: { type: String, unique: true },
    rest: { type: Boolean, default: false },
    status: { type: String, default: 'open' },
    ticketAt: { type: Date, default: null },
    snapshot: { type: Schema.Types.Mixed, default: null },
    closedFinal: { type: Boolean, default: false },
  },
  opts,
);

export const RewardSchema = new Schema(
  {
    title: { type: String, required: true },
    cost: { type: Number, required: true },
  },
  opts,
);

export const RedemptionSchema = new Schema(
  {
    rewardId: String,
    title: String,
    cost: Number,
  },
  opts,
);

export const QuoteSchema = new Schema(
  {
    kind: { type: String, enum: ['quote', 'cheer'], default: 'quote' },
    text: { type: String, required: true },
    author: { type: String, default: '' },
    order: { type: Number, default: 0 },
  },
  opts,
);

export const SettingSchema = new Schema(
  {
    key: { type: String, unique: true },
    value: Schema.Types.Mixed,
  },
  opts,
);

export const MailLogSchema = new Schema(
  {
    date: String,
    slot: String,
    ok: Boolean,
    error: String,
    attempts: Number,
  },
  opts,
);
MailLogSchema.index({ date: 1, slot: 1 });

// Cuộc trò chuyện với mèo Cam: lưu lâu dài để không bị mất khi tải lại trang,
// kèm bản tóm tắt những đoạn chat cũ để Cam nhớ ngữ cảnh.
export const ChatMsgSchema = new Schema(
  {
    role: { type: String, enum: ['user', 'assistant'], required: true },
    content: { type: String, required: true },
    at: { type: Date, default: Date.now },
  },
  { _id: false },
);

export const ChatSchema = new Schema(
  {
    key: { type: String, unique: true, default: 'cam' },
    messages: { type: [ChatMsgSchema], default: [] },
    summary: { type: String, default: '' },
    summaryCount: { type: Number, default: 0 },
  },
  opts,
);

// Phiếu bé vợ ngoan: mỗi tuần đạt 5/7 phiếu bé iu ngoan thì chồng viết 1 phiếu + thưởng.
export const VoucherSchema = new Schema(
  {
    weekStart: { type: String, unique: true, index: true }, // thứ Hai đầu tuần, YYYY-MM-DD
    status: { type: String, enum: ['draft', 'sent'], default: 'draft' },
    design: { type: Schema.Types.Mixed, default: null }, // hình dáng, màu, chữ, hình dán, ảnh…
    amount: { type: Number, default: 100000 },
    ticketDays: { type: Number, default: 0 }, // số phiếu bé iu ngoan trong tuần lúc viết
    sentAt: { type: Date, default: null },
    seenAt: { type: Date, default: null }, // vợ đã mở xem phiếu chưa
    pay: {
      type: new Schema(
        {
          status: { type: String, enum: ['unpaid', 'paid'], default: 'unpaid' },
          proofKey: { type: String, default: '' },
          paidAt: { type: Date, default: null },
          note: { type: String, default: '' },
          seenAt: { type: Date, default: null }, // vợ đã xem thông báo chuyển khoản chưa
        },
        { _id: false },
      ),
      default: () => ({ status: 'unpaid' }),
    },
  },
  opts,
);

export const MODELS = [
  ['Task', TaskSchema],
  ['Habit', HabitSchema],
  ['HabitLog', HabitLogSchema],
  ['Goal', GoalSchema],
  ['Subject', SubjectSchema],
  ['Pomo', PomoSchema],
  ['Diary', DiarySchema],
  ['Day', DaySchema],
  ['Reward', RewardSchema],
  ['Redemption', RedemptionSchema],
  ['Quote', QuoteSchema],
  ['Setting', SettingSchema],
  ['MailLog', MailLogSchema],
  ['Chat', ChatSchema],
  ['Voucher', VoucherSchema],
] as const;
