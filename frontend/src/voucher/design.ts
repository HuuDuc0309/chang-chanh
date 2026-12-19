// Dữ liệu và công cụ thiết kế "Phiếu bé vợ ngoan": hình dáng, màu, họa tiết, font, bộ trang trí ngẫu nhiên.
// Mọi toạ độ là % của tấm phiếu, mọi cỡ chữ / cỡ hình dán tính theo cqw (1cqw = 1% chiều rộng phiếu)
// nên phiếu hiện giống hệt nhau ở mọi kích thước.

export interface Colors {
  bg1: string;
  bg2: string;
  border: string;
  ink: string;
  accent: string;
}

interface Base {
  id: string;
  x: number; // tâm, % chiều rộng
  y: number; // tâm, % chiều cao
  rot: number;
}
export interface TextItem extends Base {
  type: 'text';
  role: string; // title | week | message | reward | date | sign | free
  text: string;
  font: string;
  size: number;
  w: number;
  color: string;
  align: 'left' | 'center' | 'right';
  bold?: boolean;
  shadow?: boolean;
}
export interface StickerItem extends Base {
  type: 'sticker';
  kind: 'emoji' | 'svg';
  v: string;
  size: number;
  color: string;
  flip?: boolean;
}
export interface PhotoItem extends Base {
  type: 'photo';
  key: string;
  w: number;
  frame: string;
}
export type Item = TextItem | StickerItem | PhotoItem;

export interface Design {
  v: 1;
  shape: string;
  pattern: string;
  border: string;
  colors: Colors;
  items: Item[];
}

// ---------------------------------------------------------------- hình dáng
export interface Shape {
  id: string;
  name: string;
  h: number; // chiều cao khi chiều rộng = 100
  paths: string[]; // nhiều mảnh ghép lại thành một hình
  box: { x0: number; x1: number; y0: number; y1: number }; // vùng đặt chữ (%)
  fs: number; // hệ số cỡ chữ
}

const circle = (cx: number, cy: number, r: number) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;

const starPath = (cx: number, cy: number, R: number, r: number, n = 5) => {
  const pts: string[] = [];
  for (let i = 0; i < n * 2; i++) {
    const a = (Math.PI / n) * i - Math.PI / 2;
    const rr = i % 2 === 0 ? R : r;
    pts.push(`${(cx + Math.cos(a) * rr).toFixed(2)} ${(cy + Math.sin(a) * rr).toFixed(2)}`);
  }
  return 'M' + pts.join('L') + 'Z';
};

/** Tem thư: viền răng cưa (khuyết bán nguyệt đều quanh 4 cạnh). */
function stampPath(W: number, H: number, nx: number, ny: number, r: number) {
  const sx = W / nx;
  const sy = H / ny;
  let d = 'M0 0';
  for (let i = 0; i < nx; i++) d += `H${(i * sx + sx / 2 - r).toFixed(2)}A${r} ${r} 0 0 0 ${(i * sx + sx / 2 + r).toFixed(2)} 0`;
  d += `H${W}`;
  for (let j = 0; j < ny; j++) d += `V${(j * sy + sy / 2 - r).toFixed(2)}A${r} ${r} 0 0 0 ${W} ${(j * sy + sy / 2 + r).toFixed(2)}`;
  d += `V${H}`;
  for (let i = nx - 1; i >= 0; i--) d += `H${(i * sx + sx / 2 + r).toFixed(2)}A${r} ${r} 0 0 0 ${(i * sx + sx / 2 - r).toFixed(2)} ${H}`;
  d += `H0`;
  for (let j = ny - 1; j >= 0; j--) d += `V${(j * sy + sy / 2 + r).toFixed(2)}A${r} ${r} 0 0 0 0 ${(j * sy + sy / 2 - r).toFixed(2)}`;
  return d + 'Z';
}

const petals = (() => {
  const out: string[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (Math.PI / 4) * i;
    out.push(circle(50 + Math.cos(a) * 31, 50 + Math.sin(a) * 31, 19));
  }
  out.push(circle(50, 50, 30));
  return out;
})();

export const SHAPES: Shape[] = [
  {
    id: 'ticket', name: 'Vé khuyết', h: 150, fs: 1,
    paths: ['M8 0H92A8 8 0 0 1 100 8V93A7 7 0 0 0 100 107V142A8 8 0 0 1 92 150H8A8 8 0 0 1 0 142V107A7 7 0 0 0 0 93V8A8 8 0 0 1 8 0Z'],
    box: { x0: 10, x1: 90, y0: 7, y1: 93 },
  },
  {
    id: 'ticketH', name: 'Vé ngang', h: 62, fs: 0.62,
    paths: ['M6 0H67A5 5 0 0 0 77 0H94A6 6 0 0 1 100 6V56A6 6 0 0 1 94 62H77A5 5 0 0 0 67 62H6A6 6 0 0 1 0 56V6A6 6 0 0 1 6 0Z'],
    box: { x0: 5, x1: 68, y0: 8, y1: 92 },
  },
  {
    id: 'rect', name: 'Bưu thiếp', h: 140, fs: 1,
    paths: ['M8 0H92A8 8 0 0 1 100 8V132A8 8 0 0 1 92 140H8A8 8 0 0 1 0 132V8A8 8 0 0 1 8 0Z'],
    box: { x0: 9, x1: 91, y0: 7, y1: 93 },
  },
  {
    id: 'stamp', name: 'Tem thư', h: 140, fs: 1,
    paths: [stampPath(100, 140, 10, 14, 3.2)],
    box: { x0: 10, x1: 90, y0: 8, y1: 92 },
  },
  {
    id: 'arch', name: 'Vòm cửa', h: 150, fs: 0.95,
    paths: ['M0 50A50 50 0 0 1 100 50V142A8 8 0 0 1 92 150H8A8 8 0 0 1 0 142Z'],
    box: { x0: 12, x1: 88, y0: 20, y1: 92 },
  },
  {
    id: 'bookmark', name: 'Thẻ đánh dấu', h: 150, fs: 0.95,
    paths: ['M8 0H92Q100 0 100 8V150L50 124L0 150V8Q0 0 8 0Z'],
    box: { x0: 10, x1: 90, y0: 8, y1: 80 },
  },
  {
    id: 'bubble', name: 'Bong bóng chat', h: 106, fs: 0.9,
    paths: ['M10 0H90Q100 0 100 10V78Q100 88 90 88H62L48 106L44 88H10Q0 88 0 78V10Q0 0 10 0Z'],
    box: { x0: 8, x1: 92, y0: 8, y1: 82 },
  },
  {
    id: 'circle', name: 'Tròn', h: 100, fs: 0.8,
    paths: [circle(50, 50, 50)],
    box: { x0: 14, x1: 86, y0: 16, y1: 84 },
  },
  {
    id: 'heart', name: 'Trái tim', h: 92, fs: 0.68,
    paths: ['M50 90C10 60 0 40 0 25C0 10 12 0 26 0C38 0 46 7 50 15C54 7 62 0 74 0C88 0 100 10 100 25C100 40 90 60 50 90Z'],
    box: { x0: 20, x1: 80, y0: 14, y1: 66 },
  },
  {
    id: 'cloud', name: 'Đám mây', h: 74, fs: 0.7,
    paths: [circle(24, 52, 18), circle(44, 34, 24), circle(70, 38, 22), circle(82, 54, 17), 'M24 40H82V70H24Z'],
    box: { x0: 18, x1: 84, y0: 26, y1: 70 },
  },
  {
    id: 'flower', name: 'Bông hoa', h: 100, fs: 0.62,
    paths: petals,
    box: { x0: 22, x1: 78, y0: 22, y1: 78 },
  },
  {
    id: 'star', name: 'Ngôi sao', h: 96, fs: 0.52,
    paths: [starPath(50, 52, 50, 24)],
    box: { x0: 27, x1: 73, y0: 32, y1: 76 },
  },
  {
    id: 'paw', name: 'Dấu chân mèo', h: 100, fs: 0.7,
    paths: [
      'M20 68A30 24 0 0 0 80 68A30 22 0 0 0 20 68Z',
      circle(16, 44, 12), circle(37, 20, 13), circle(63, 20, 13), circle(84, 44, 12),
    ],
    box: { x0: 16, x1: 84, y0: 34, y1: 90 },
  },
  {
    id: 'cat', name: 'Đầu mèo', h: 96, fs: 0.74,
    paths: [
      'M8 40L12 4L42 24Z',
      'M92 40L88 4L58 24Z',
      'M4 58C4 34 24 20 50 20C76 20 96 34 96 58C96 80 76 92 50 92C24 92 4 80 4 58Z',
    ],
    box: { x0: 15, x1: 85, y0: 34, y1: 86 },
  },
];

export const shapeOf = (id: string) => SHAPES.find((s) => s.id === id) || SHAPES[0];

// ---------------------------------------------------------------- màu, họa tiết, viền
export const PALETTES: { id: string; name: string; c: Colors }[] = [
  { id: 'dao', name: 'Hồng đào', c: { bg1: '#fff5f8', bg2: '#ffe0ea', border: '#e8668b', ink: '#5b3a45', accent: '#ff7fa3' } },
  { id: 'kem', name: 'Kem vàng', c: { bg1: '#fffbea', bg2: '#ffeeb8', border: '#e0a21b', ink: '#5a4520', accent: '#ff9d2e' } },
  { id: 'mint', name: 'Bạc hà', c: { bg1: '#f1fff8', bg2: '#c9f5e1', border: '#3fae7f', ink: '#274b3d', accent: '#ff8fb1' } },
  { id: 'lav', name: 'Oải hương', c: { bg1: '#f8f3ff', bg2: '#e3d6ff', border: '#8a6bd6', ink: '#41305f', accent: '#ff8fcf' } },
  { id: 'troi', name: 'Bầu trời', c: { bg1: '#f1f9ff', bg2: '#cfe8ff', border: '#4a9be0', ink: '#27465f', accent: '#ffb703' } },
  { id: 'cam', name: 'Cam mèo', c: { bg1: '#fff4e6', bg2: '#ffd9ae', border: '#e8832a', ink: '#5a3416', accent: '#ff6b81' } },
  { id: 'do', name: 'Đỏ yêu thương', c: { bg1: '#fff0f0', bg2: '#ffc9c9', border: '#d6334b', ink: '#5a1f28', accent: '#f4a300' } },
  { id: 'sang', name: 'Đêm vàng', c: { bg1: '#2d2233', bg2: '#4a3552', border: '#f0c36b', ink: '#fbe9c6', accent: '#ff9bb5' } },
  { id: 'la', name: 'Lá non', c: { bg1: '#f4ffe9', bg2: '#d6f5b5', border: '#6aa63a', ink: '#35501f', accent: '#ff8fa3' } },
  { id: 'dau', name: 'Sữa dâu', c: { bg1: '#ffffff', bg2: '#ffe3f0', border: '#ff7bb0', ink: '#6b3a52', accent: '#4fb3ff' } },
  { id: 'hoanghon', name: 'Hoàng hôn', c: { bg1: '#fff1e0', bg2: '#ffc2d4', border: '#ff6f91', ink: '#5b2e3d', accent: '#ff9f1c' } },
  { id: 'bien', name: 'Biển xanh', c: { bg1: '#e8fbff', bg2: '#b6ecf5', border: '#1fa3b8', ink: '#1f4a52', accent: '#ff8c5a' } },
];

export const PATTERNS = [
  { id: 'none', name: 'Trơn' },
  { id: 'dots', name: 'Chấm bi' },
  { id: 'stripes', name: 'Sọc chéo' },
  { id: 'hearts', name: 'Trái tim' },
  { id: 'stars', name: 'Ngôi sao' },
  { id: 'checks', name: 'Ca-rô' },
  { id: 'paws', name: 'Dấu chân' },
  { id: 'waves', name: 'Lượn sóng' },
];

export const BORDERS = [
  { id: 'solid', name: 'Nét liền' },
  { id: 'dashed', name: 'Nét đứt' },
  { id: 'double', name: 'Viền đôi' },
  { id: 'stitch', name: 'Đường may' },
  { id: 'none', name: 'Không viền' },
];

// ---------------------------------------------------------------- font chữ viết tay nghệ thuật (đều có đủ dấu tiếng Việt)
export const FONTS = [
  'Dancing Script',
  'Great Vibes',
  'Allura',
  'Arizonia',
  'Pacifico',
  'Lobster',
  'Charmonman',
  'Charm',
  'Bad Script',
  'Mali',
  'Fuzzy Bubbles',
  'Shantell Sans',
  'Mansalva',
  'Sriracha',
];
const TITLE_FONTS = ['Dancing Script', 'Great Vibes', 'Pacifico', 'Lobster', 'Charmonman', 'Allura', 'Arizonia'];
const BODY_FONTS = ['Dancing Script', 'Mali', 'Charm', 'Bad Script', 'Fuzzy Bubbles', 'Shantell Sans', 'Mansalva', 'Sriracha', 'Charmonman'];

// ---------------------------------------------------------------- hình dán
export const EMOJIS = [
  '💖', '💗', '💕', '💞', '💘', '💝', '🌸', '🌷', '🌹', '🌺', '🌼', '🌻', '🍀', '✨', '⭐', '🌟', '💫', '🎀', '🎁', '🎈',
  '🎉', '🧸', '🐱', '🐾', '🦋', '🌈', '☁️', '🌙', '☀️', '🍓', '🍒', '🍰', '🧁', '🍭', '🍫', '☕', '🥰', '😘', '😻', '💌',
  '💍', '👑', '🎶', '💐', '🐰', '🐻', '🦄', '🍑',
];
export const SVG_STICKERS = ['heart', 'star', 'sparkle', 'flower', 'bow', 'paw', 'moon', 'cloud', 'crown', 'balloon', 'butterfly', 'diamond', 'cat', 'clover', 'rainbow'];

export const FRAMES = [
  { id: 'polaroid', name: 'Ảnh lấy liền' },
  { id: 'rounded', name: 'Bo góc' },
  { id: 'round', name: 'Hình tròn' },
  { id: 'heart', name: 'Trái tim' },
  { id: 'tape', name: 'Dán băng keo' },
  { id: 'plain', name: 'Trơn' },
];

// ---------------------------------------------------------------- lời nhắn mẫu
const MESSAGES = [
  'Tuần này vợ giỏi quá trời luôn! Chồng tự hào về vợ lắm. Thương vợ nhiều nhiều nè 💕',
  'Cảm ơn vợ đã cố gắng mỗi ngày. Có vợ ở bên, chồng thấy cuộc đời thật đẹp.',
  'Vợ làm được rồi nè! Từng việc nhỏ cộng lại thành điều tuyệt vời. Chồng thương vợ!',
  'Phiếu này tặng cho cô vợ chăm chỉ nhất thế giới. Nhận thưởng rồi đi mua trà sữa nha!',
  'Vợ ơi, mệt thì cứ nghỉ, vui thì cứ cười. Chồng luôn ở đây cổ vũ vợ hết mình.',
  'Một tuần nỗ lực thật đáng khen. Chồng yêu vợ nhiều hơn hôm qua, ít hơn ngày mai 😘',
  'Gửi vợ iu: tuần này vợ đã tỏa sáng rồi. Ôm vợ một cái thật chặt!',
  'Chăm chỉ như vợ thì phải thưởng chứ! Mong vợ luôn vui, luôn khỏe, luôn xinh.',
];
const SHORT_MESSAGES = [
  'Vợ giỏi quá! Chồng thương vợ nhiều 💕',
  'Tuần này vợ tuyệt vời lắm đó!',
  'Cảm ơn vợ đã cố gắng nha 🧡',
  'Ôm vợ thật chặt, vợ giỏi lắm!',
];

// ---------------------------------------------------------------- tiện ích
export const rnd = (a: number, b: number) => a + Math.random() * (b - a);
export const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
export const uid = () => Math.random().toString(36).slice(2, 10);
const round1 = (n: number) => Math.round(n * 10) / 10;

export const fmtMoney = (n: number) => Number(n || 0).toLocaleString('vi-VN') + 'đ';
const dmy = (d: string) => d.split('-').reverse().join('/');
const dm = (d: string) => d.split('-').slice(1).reverse().join('/');

export interface VoucherInfo {
  weekStart: string;
  weekEnd: string;
  amount: number;
  issuedOn: string; // YYYY-MM-DD
}

/** Bộ chữ mặc định: tự tính chiều cao từng dòng để xếp gọn, không chồng nhau trong vùng chữ của hình dáng. */
export function defaultTexts(shapeId: string, colors: Colors, info: VoucherInfo): TextItem[] {
  const s = shapeOf(shapeId);
  const { x0, x1, y0, y1 } = s.box;
  const cx = (x0 + x1) / 2;
  const wText = round1((x1 - x0) * 0.96);
  const k = s.fs;
  const [yy, mm, dd] = info.issuedOn.split('-');
  const small = k < 0.75;

  // đơn vị tính: cqw (1% chiều rộng phiếu)
  interface Spec { role: string; text: string; font: string; size: number; color: string; gap: number; extra?: Partial<TextItem> }
  const specs: Spec[] = [
    { role: 'title', text: 'Phiếu bé vợ ngoan', font: pick(TITLE_FONTS), size: 10.5, color: colors.border, gap: 1.2, extra: { shadow: true } },
    { role: 'week', text: `Tuần ${dm(info.weekStart)} – ${dmy(info.weekEnd)}`, font: 'Mali', size: 3.8, color: colors.ink, gap: 3.2 },
    { role: 'message', text: small ? pick(SHORT_MESSAGES) : pick(MESSAGES), font: pick(BODY_FONTS), size: 5.6, color: colors.ink, gap: 3.2 },
    { role: 'reward', text: `🎁 Thưởng ${fmtMoney(info.amount)}`, font: 'Pacifico', size: 6, color: colors.accent, gap: 2.4, extra: { shadow: true } },
    { role: 'date', text: `Ngày ${Number(dd)} tháng ${Number(mm)} năm ${yy}`, font: 'Dancing Script', size: 4.6, color: colors.ink, gap: 1.4 },
    { role: 'sign', text: 'Chồng iu ♥', font: pick(['Great Vibes', 'Allura', 'Arizonia', 'Dancing Script']), size: 8, color: colors.border, gap: 0, extra: { rot: -4 } },
  ];
  const LH = 1.22;
  const lines = (sp: Spec, sc: number) => {
    const size = sp.size * k * sc;
    const perLine = Math.max(4, Math.floor(wText / (size * 0.52)));
    return Math.max(1, Math.ceil(sp.text.length / perLine));
  };
  const heightOf = (sp: Spec, sc: number) => lines(sp, sc) * sp.size * k * sc * LH;
  const total = (sc: number) => specs.reduce((a, sp) => a + heightOf(sp, sc) + sp.gap * k * sc, 0) - specs[specs.length - 1].gap * k * sc;
  const boxH = ((y1 - y0) * s.h) / 100; // cqw
  let sc = 1;
  while (total(sc) > boxH * 0.97 && sc > 0.35) sc -= 0.03;
  // còn dư chỗ thì giãn các dòng ra cho thoáng
  const extra = Math.min(10 * k, Math.max(0, boxH * 0.94 - total(sc)) / (specs.length - 1));
  const used = total(sc) + extra * (specs.length - 1);
  let cur = (y0 * s.h) / 100 + (boxH - used) / 2;
  return specs.map((sp) => {
    const h = heightOf(sp, sc);
    const yc = cur + h / 2;
    cur += h + sp.gap * k * sc + extra;
    return {
      id: uid(),
      type: 'text',
      role: sp.role,
      text: sp.text,
      font: sp.font,
      size: round1(sp.size * k * sc),
      x: round1(cx),
      y: round1((yc / s.h) * 100),
      w: wText,
      rot: 0,
      color: sp.color,
      align: 'center',
      ...sp.extra,
    } as TextItem;
  });
}

/** Kiểm tra điểm (%, %) có nằm trong hình (hoặc sát mép) bằng canvas — dùng để rải hình dán ngẫu nhiên. */
function makeHitTester(shape: Shape) {
  try {
    const cv = document.createElement('canvas');
    cv.width = 100;
    cv.height = shape.h;
    const ctx = cv.getContext('2d');
    if (!ctx || typeof Path2D === 'undefined') return null;
    const paths = shape.paths.map((d) => new Path2D(d));
    ctx.lineWidth = 7;
    return (px: number, py: number) => {
      const x = px;
      const y = (py / 100) * shape.h;
      return paths.some((p) => ctx.isPointInPath(p, x, y) || ctx.isPointInStroke(p, x, y));
    };
  } catch {
    return null;
  }
}

/** Rải hình dán ngẫu nhiên vào phần trống quanh vùng chữ. */
export function randomStickers(shapeId: string, colors: Colors, count = 0): StickerItem[] {
  const s = shapeOf(shapeId);
  const hit = makeHitTester(s);
  const n = count || Math.round(rnd(6, 9));
  const { x0, x1, y0, y1 } = s.box;
  const out: StickerItem[] = [];
  const colorsPool = [colors.accent, colors.border, '#ff7fa3', '#ffb703', '#8ed1fc', '#b7e4a1', '#c9b8ff'];
  let tries = 0;
  while (out.length < n && tries < 400) {
    tries++;
    const size = round1(rnd(8, 15) * (0.6 + 0.4 * s.fs));
    const x = rnd(4, 96);
    const y = rnd(4, 96);
    if (hit && !hit(x, y)) continue;
    // tránh đè lên vùng chữ (thu nhỏ vùng chữ một chút để hình dán được ôm sát chữ)
    const inText = x > x0 + 4 && x < x1 - 4 && y > y0 + 3 && y < y1 - 3;
    if (inText && tries < 300) continue;
    const dist = (o: StickerItem) => Math.hypot(o.x - x, ((o.y - y) * s.h) / 100);
    if (out.some((o) => dist(o) < (o.size + size) * 0.62)) continue;
    const svg = Math.random() < 0.45;
    out.push({
      id: uid(),
      type: 'sticker',
      kind: svg ? 'svg' : 'emoji',
      v: svg ? pick(SVG_STICKERS) : pick(EMOJIS),
      size,
      color: pick(colorsPool),
      x: round1(x),
      y: round1(y),
      rot: Math.round(rnd(-28, 28)),
      flip: Math.random() < 0.3,
    });
  }
  return out;
}

const SHAPE_WEIGHTS: Record<string, number> = {
  ticket: 3, rect: 3, stamp: 2, arch: 2, bookmark: 2, bubble: 2, ticketH: 1.5, circle: 2, heart: 2,
  cloud: 1, flower: 1, star: 0.6, paw: 1, cat: 1.5,
};

function pickShape() {
  const total = SHAPES.reduce((a, s) => a + (SHAPE_WEIGHTS[s.id] || 1), 0);
  let r = Math.random() * total;
  for (const s of SHAPES) {
    r -= SHAPE_WEIGHTS[s.id] || 1;
    if (r <= 0) return s.id;
  }
  return 'ticket';
}

/** Phiếu mới với hình dáng, màu, họa tiết, hình dán đều ngẫu nhiên. */
export function randomDesign(info: VoucherInfo, keep?: Partial<Design>): Design {
  const shape = keep?.shape || pickShape();
  const colors = keep?.colors || { ...pick(PALETTES).c };
  const pattern = keep?.pattern ?? (Math.random() < 0.25 ? 'none' : pick(PATTERNS.filter((p) => p.id !== 'none')).id);
  const border = keep?.border ?? pick(BORDERS.filter((b) => b.id !== 'none')).id;
  return {
    v: 1,
    shape,
    pattern,
    border,
    colors,
    items: [...randomStickers(shape, colors), ...defaultTexts(shape, colors, info)],
  };
}

/** Đổi hình dáng nhưng giữ nội dung: chữ về đúng vùng chữ mới, hình dán nào rơi ra ngoài hoặc đè lên chữ thì được đặt lại chỗ trống. */
export function changeShape(d: Design, shapeId: string, info: VoucherInfo): Design {
  const fresh = defaultTexts(shapeId, d.colors, info);
  const sh = shapeOf(shapeId);
  const hit = makeHitTester(sh);
  const { x0, x1, y0, y1 } = sh.box;
  const inText = (x: number, y: number) => x > x0 + 2 && x < x1 - 2 && y > y0 + 2 && y < y1 - 2;
  const bad = (x: number, y: number) => (hit ? !hit(x, y) : false) || inText(x, y);
  const items: Item[] = d.items.map((it) => {
    if (it.type === 'text') {
      if (it.role === 'free') return it;
      const f = fresh.find((t) => t.role === it.role);
      return f ? { ...it, x: f.x, y: f.y, w: f.w, size: f.size } : it;
    }
    if (it.type === 'sticker' && bad(it.x, it.y)) {
      for (let n = 0; n < 120; n++) {
        const x = rnd(5, 95);
        const y = rnd(5, 95);
        if (!bad(x, y)) return { ...it, x: round1(x), y: round1(y) };
      }
      return it;
    }
    if (it.type === 'photo' && hit && !hit(it.x, it.y)) return { ...it, x: 50, y: round1((y0 + y1) / 2) };
    return it;
  });
  return { ...d, shape: shapeId, items };
}

/** Áp bảng màu mới và đổi màu các chữ đang theo màu cũ. */
export function applyColors(d: Design, c: Colors): Design {
  const old = d.colors;
  const items = d.items.map((it) => {
    if (it.type !== 'text') return it;
    if (it.color === old.ink) return { ...it, color: c.ink };
    if (it.color === old.border) return { ...it, color: c.border };
    if (it.color === old.accent) return { ...it, color: c.accent };
    return it;
  });
  return { ...d, colors: c, items };
}
