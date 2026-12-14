import React, { useId } from 'react';

// Mèo Cam phong cách sticker: đầu mèo cam màu nhạt, có gradient lông, mắt hổ phách long lanh
// và các sợi lông tơ cho giống mèo thật; viền trắng cắt dán kiểu sticker kèm chữ dán nổi bật.
// Chỉ vẽ phần đầu (không có thân/chân) cho gọn và giống sticker.

export type CamMood =
  | 'morning'
  | 'focus'
  | 'rest'
  | 'celebrate'
  | 'ticket'
  | 'sad'
  | 'cheer'
  | 'remind'
  | 'happy'
  | 'tired'
  | 'excited'
  | 'cry'
  | 'silly'
  | 'sleepy'
  | 'love'
  | 'laugh';

export const MOOD_LABEL: Record<CamMood, string> = {
  morning: 'Chào buổi sáng',
  focus: 'Tập trung',
  rest: 'Nghỉ ngơi',
  celebrate: 'Ăn mừng',
  ticket: 'Nhận phiếu',
  sad: 'Buồn nhẹ',
  cheer: 'Động viên',
  remind: 'Nhắc nhở',
  happy: 'Vui',
  tired: 'Mệt',
  excited: 'Hào hứng',
  cry: 'Buồn',
  silly: 'Ngố ngố',
  sleepy: 'Ngủ ngon',
  love: 'Thương lắm',
  laugh: 'Cười vui',
};

type Eyes = 'open' | 'happy' | 'closed' | 'tired' | 'star' | 'teary' | 'sparkle' | 'wink' | 'heart';
type Mouth = 'smile' | 'open' | 'laugh' | 'frown' | 'tongue' | 'o' | 'flat' | 'wobble';
type Acc =
  | 'wave'
  | 'glasses'
  | 'zzz'
  | 'party'
  | 'ticket'
  | 'hands'
  | 'clock'
  | 'sweat'
  | 'sparkles'
  | 'flower'
  | 'blushLines'
  | 'rose'
  | 'laughTears'
  | 'hearts'
  | 'tears';

interface Cap {
  text: string;
  fill: string;
  x?: number;
  y?: number;
  rot?: number;
  size?: number;
}

interface Cfg {
  eyes: Eyes;
  mouth: Mouth;
  blush?: boolean;
  brows?: 'sad' | 'focus';
  acc?: Acc[];
  tilt?: number;
  cap?: Cap;
}

const CFG: Record<CamMood, Cfg> = {
  morning: { eyes: 'happy', mouth: 'open', blush: true, acc: ['wave'], cap: { text: 'chào bạn!', fill: '#FFD54A', rot: -4 } },
  focus: { eyes: 'open', mouth: 'smile', brows: 'focus', acc: ['glasses'], cap: { text: 'tập trung!', fill: '#8ED1FC', rot: 3, size: 25 } },
  rest: { eyes: 'closed', mouth: 'smile', blush: true, acc: ['zzz'], cap: { text: 'nghỉ nha~', fill: '#B7E4A1', rot: -3, size: 25 } },
  celebrate: { eyes: 'happy', mouth: 'open', blush: true, acc: ['party'], cap: { text: 'giỏi quá!', fill: '#FF9DB5', rot: -4, size: 26 } },
  ticket: { eyes: 'sparkle', mouth: 'open', blush: true, acc: ['ticket', 'sparkles'] },
  sad: { eyes: 'teary', mouth: 'frown', brows: 'sad', cap: { text: 'buồn xíu...', fill: '#B8CFFF', rot: 2, size: 22 } },
  cheer: { eyes: 'sparkle', mouth: 'smile', blush: true, acc: ['hands', 'hearts'], cap: { text: 'thương bạn!', fill: '#FFD54A', rot: -3, size: 24, y: 204 } },
  remind: { eyes: 'open', mouth: 'o', acc: ['clock'], cap: { text: 'nhớ nha!', fill: '#FFC857', rot: -4, size: 26 } },
  happy: { eyes: 'happy', mouth: 'smile', blush: true, acc: ['flower', 'blushLines'], cap: { text: 'hí hí', fill: '#A9E6FF', rot: -3, size: 31 } },
  tired: { eyes: 'tired', mouth: 'flat', acc: ['sweat'], cap: { text: 'mệt xíu...', fill: '#CFC7FF', rot: 2, size: 22 } },
  excited: { eyes: 'star', mouth: 'open', blush: true, acc: ['sparkles'], cap: { text: 'woaa!', fill: '#FFD54A', rot: -5, size: 31 } },
  cry: { eyes: 'teary', mouth: 'wobble', brows: 'sad', acc: ['tears'], cap: { text: 'huhu...', fill: '#9FD8FF', rot: 2, size: 25 } },
  silly: { eyes: 'wink', mouth: 'tongue', blush: true, tilt: 6, cap: { text: 'lêu lêu~', fill: '#FFB3D1', rot: 4, size: 25 } },
  sleepy: { eyes: 'closed', mouth: 'smile', blush: true, tilt: -5, acc: ['zzz'], cap: { text: 'ngủ ngon...', fill: '#C9B8FF', rot: 2, size: 23 } },
  love: { eyes: 'heart', mouth: 'smile', blush: true, acc: ['rose', 'hearts'], cap: { text: 'thương nè!', fill: '#FF9DB5', rot: -3, size: 25, x: 114, y: 201 } },
  laugh: { eyes: 'happy', mouth: 'laugh', blush: true, acc: ['laughTears'], cap: { text: 'hahaha', fill: '#9BE29B', rot: -4, size: 30 } },
};

// Bảng màu lông cam nhạt, hồng hào hơn cho giống mèo thật.
const OR = '#F9BE8F';
const OR_D = '#E6A170';
const OR_DD = '#D18B5B';
const CREAM = '#FFF6EA';
const PINK = '#FFA9BA';
const NOSE = '#F295A3';
const INK = '#553325';
const LINEC = '#6B4433';

// Hình đầu mèo: hai tai tam giác + mặt tròn có búm má nhọn kiểu mèo mập.
const EAR_L = 'M40 86 L46 26 L92 60 Z';
const EAR_R = 'M160 86 L154 26 L108 60 Z';
const INNER_L = 'M54 70 L57 40 L80 58 Z';
const INNER_R = 'M146 70 L143 40 L120 58 Z';
const FACE = 'M28 112 C28 76 60 52 100 52 C140 52 172 76 172 112 L184 124 L168 128 C160 150 134 168 100 168 C66 168 40 150 32 128 L16 124 Z';

interface Grads {
  fur: string;
  shade: string;
  ear: string;
  inner: string;
  muzzle: string;
  iris: string;
  nose: string;
  paw: string;
}

const heartD = (x: number, y: number, s: number) =>
  `M${x} ${y + s} C${x - s * 1.3} ${y + s * 0.15} ${x - s * 0.95} ${y - s * 0.85} ${x} ${y - s * 0.28} C${x + s * 0.95} ${y - s * 0.85} ${x + s * 1.3} ${y + s * 0.15} ${x} ${y + s} Z`;

const star = (cx: number, cy: number, r: number) => {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const rr = i % 2 === 0 ? r : r * 0.45;
    pts.push(`${(cx + Math.cos(a) * rr).toFixed(1)},${(cy + Math.sin(a) * rr).toFixed(1)}`);
  }
  return pts.join(' ');
};

const stickerSparkle = (x: number, y: number, s: number, fill: string) => (
  <path
    key={`${x}-${y}`}
    d={`M${x} ${y - s} Q${x} ${y} ${x + s} ${y} Q${x} ${y} ${x} ${y + s} Q${x} ${y} ${x - s} ${y} Q${x} ${y} ${x} ${y - s}Z`}
    fill={fill}
    stroke="#fff"
    strokeWidth={3}
    strokeLinejoin="round"
    paintOrder="stroke"
  />
);

/** Mắt mèo thật: tròng hổ phách có gradient, con ngươi dựng đứng và ánh sáng long lanh. */
function EyeOpen({ x, y = 100, r = 12.5, iris }: { x: number; y?: number; r?: number; iris: string }) {
  return (
    <g>
      <ellipse cx={x} cy={y} rx={r} ry={r * 1.06} fill={iris} stroke="#7A5038" strokeWidth={1.8} />
      <ellipse cx={x} cy={y} rx={r * 0.64} ry={r * 0.74} fill="none" stroke="#FFE9A8" strokeWidth={1.1} opacity={0.5} />
      <ellipse cx={x} cy={y} rx={r * 0.4} ry={r * 0.78} fill="#2A1811" />
      <ellipse cx={x} cy={y - r * 0.5} rx={r * 0.07} ry={r * 0.2} fill="#6B4A38" opacity={0.6} />
      <circle cx={x - r * 0.34} cy={y - r * 0.38} r={r * 0.34} fill="#fff" />
      <circle cx={x + r * 0.34} cy={y + r * 0.38} r={r * 0.16} fill="#fff" opacity={0.92} />
      <path d={`M${x - r} ${y - r * 0.12} Q${x} ${y - r * 1.32} ${x + r} ${y - r * 0.12}`} fill="none" stroke={INK} strokeWidth={2.8} strokeLinecap="round" />
    </g>
  );
}

function Brows({ type }: { type: 'sad' | 'focus' }) {
  const s = { fill: 'none', stroke: '#9A6640', strokeWidth: 5, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  if (type === 'sad') {
    return (
      <g {...s}>
        <path d="M50 88 L80 78" />
        <path d="M150 88 L120 78" />
      </g>
    );
  }
  return (
    <g {...s}>
      <path d="M50 78 L80 85" />
      <path d="M150 78 L120 85" />
    </g>
  );
}

function Eyes({ type, G }: { type: Eyes; G: Grads }) {
  const L = 69;
  const R = 131;
  const Y = 100;
  switch (type) {
    case 'happy':
      return (
        <g fill="none" stroke={INK} strokeWidth={5} strokeLinecap="round">
          <path d={`M${L - 13} ${Y + 5} Q${L} ${Y - 14} ${L + 13} ${Y + 5}`} />
          <path d={`M${R - 13} ${Y + 5} Q${R} ${Y - 14} ${R + 13} ${Y + 5}`} />
        </g>
      );
    case 'closed':
      return (
        <g fill="none" stroke={INK} strokeWidth={4.6} strokeLinecap="round">
          <path d={`M${L - 13} ${Y - 2} Q${L} ${Y + 10} ${L + 13} ${Y - 2}`} />
          <path d={`M${R - 13} ${Y - 2} Q${R} ${Y + 10} ${R + 13} ${Y - 2}`} />
        </g>
      );
    case 'tired':
      return (
        <g>
          <EyeOpen x={L} y={Y + 2} r={12} iris={G.iris} />
          <EyeOpen x={R} y={Y + 2} r={12} iris={G.iris} />
          <path d={`M${L - 14} ${Y} A14 14 0 0 1 ${L + 14} ${Y} Z`} fill={G.fur} />
          <path d={`M${R - 14} ${Y} A14 14 0 0 1 ${R + 14} ${Y} Z`} fill={G.fur} />
          <path d={`M${L - 16} ${Y} H${L + 16} M${R - 16} ${Y} H${R + 16}`} stroke={INK} strokeWidth={4} strokeLinecap="round" />
        </g>
      );
    case 'star':
      return (
        <g>
          <polygon points={star(L, Y, 16)} fill="#FFD54A" stroke="#D98E00" strokeWidth={2.5} strokeLinejoin="round" />
          <polygon points={star(R, Y, 16)} fill="#FFD54A" stroke="#D98E00" strokeWidth={2.5} strokeLinejoin="round" />
        </g>
      );
    case 'teary':
      return (
        <g>
          <EyeOpen x={L} y={Y} r={14} iris={G.iris} />
          <EyeOpen x={R} y={Y} r={14} iris={G.iris} />
          <path d={`M${L - 11} ${Y + 10} Q${L} ${Y + 18} ${L + 11} ${Y + 10} Q${L} ${Y + 13} ${L - 11} ${Y + 10} Z`} fill="#BFE6FF" opacity={0.9} />
          <path d={`M${R - 11} ${Y + 10} Q${R} ${Y + 18} ${R + 11} ${Y + 10} Q${R} ${Y + 13} ${R - 11} ${Y + 10} Z`} fill="#BFE6FF" opacity={0.9} />
          <path d={`M${L - 6} ${Y + 15} Q${L - 12} ${Y + 28} ${L - 5} ${Y + 31} Q${L + 2} ${Y + 27} ${L - 3} ${Y + 15} Z`} fill="#8ED1FC" stroke="#5CB6E5" strokeWidth={1.5} strokeLinejoin="round" />
          <path d={`M${R + 6} ${Y + 15} Q${R + 12} ${Y + 28} ${R + 5} ${Y + 31} Q${R - 2} ${Y + 27} ${R + 3} ${Y + 15} Z`} fill="#8ED1FC" stroke="#5CB6E5" strokeWidth={1.5} strokeLinejoin="round" />
        </g>
      );
    case 'sparkle':
      return (
        <g>
          <EyeOpen x={L} y={Y} r={14} iris={G.iris} />
          <EyeOpen x={R} y={Y} r={14} iris={G.iris} />
          {[L, R].map((x) => (
            <path
              key={x}
              d={`M${x + 5} ${Y - 9} Q${x + 5} ${Y - 4} ${x + 10} ${Y - 4} Q${x + 5} ${Y - 4} ${x + 5} ${Y + 1} Q${x + 5} ${Y - 4} ${x} ${Y - 4} Q${x + 5} ${Y - 4} ${x + 5} ${Y - 9} Z`}
              fill="#fff"
            />
          ))}
        </g>
      );
    case 'wink':
      return (
        <g>
          <EyeOpen x={L} y={Y} r={13} iris={G.iris} />
          <path d={`M${R - 13} ${Y + 3} Q${R} ${Y - 12} ${R + 13} ${Y + 3}`} fill="none" stroke={INK} strokeWidth={5} strokeLinecap="round" />
        </g>
      );
    case 'heart':
      return (
        <g>
          <path d={heartD(L, Y + 3, 14)} fill="#FF7089" stroke={INK} strokeWidth={3.2} strokeLinejoin="round" />
          <path d={heartD(R, Y + 3, 14)} fill="#FF7089" stroke={INK} strokeWidth={3.2} strokeLinejoin="round" />
          <ellipse cx={L - 5} cy={Y - 3} rx={3.4} ry={2.4} fill="#fff" opacity={0.85} />
          <ellipse cx={R - 5} cy={Y - 3} rx={3.4} ry={2.4} fill="#fff" opacity={0.85} />
        </g>
      );
    default:
      return (
        <g>
          <EyeOpen x={L} y={Y} iris={G.iris} />
          <EyeOpen x={R} y={Y} iris={G.iris} />
        </g>
      );
  }
}

function Mouth({ type }: { type: Mouth }) {
  const ln = { fill: 'none', stroke: LINEC, strokeWidth: 2.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  switch (type) {
    case 'open':
      return (
        <g>
          <path d="M100 127 V132" {...ln} />
          <path d="M85 132 Q100 137 115 132 Q113 150 100 155 Q87 150 85 132 Z" fill="#A14F60" stroke={LINEC} strokeWidth={2.4} strokeLinejoin="round" />
          <ellipse cx={100} cy={148} rx={8} ry={4.5} fill="#FF97AC" />
        </g>
      );
    case 'laugh':
      return (
        <g>
          <path d="M100 127 V131" {...ln} />
          <path d="M79 130 Q100 138 121 130 Q118 160 100 164 Q82 160 79 130 Z" fill="#964457" stroke={LINEC} strokeWidth={2.8} strokeLinejoin="round" />
          <path d="M86 151 Q100 141 114 151 Q110 163 100 163 Q90 163 86 151 Z" fill="#FF94AB" />
          <path d="M89 144 Q100 139 111 144 L110 147 Q100 143 90 147 Z" fill="#fff" opacity={0.92} />
        </g>
      );
    case 'tongue':
      return (
        <g>
          <path d="M100 127 V132 M100 132 Q93 141 86 134 M100 132 Q107 141 114 134" {...ln} />
          <path d="M92 137 Q100 158 108 137 Z" fill="#FF8CA3" stroke={LINEC} strokeWidth={2} strokeLinejoin="round" />
          <path d="M100 139 V149" stroke="#E66A86" strokeWidth={1.5} strokeLinecap="round" />
        </g>
      );
    case 'frown':
      return (
        <g {...ln}>
          <path d="M100 127 V132" />
          <path d="M88 145 Q100 135 112 145" />
        </g>
      );
    case 'wobble':
      return (
        <g {...ln}>
          <path d="M100 127 V132" />
          <path d="M86 143 Q92 136 98 142 Q104 148 114 139" />
        </g>
      );
    case 'o':
      return (
        <g>
          <path d="M100 127 V131" {...ln} />
          <ellipse cx={100} cy={140} rx={6.5} ry={8} fill="#A14F60" stroke={LINEC} strokeWidth={2.2} />
        </g>
      );
    case 'flat':
      return (
        <g {...ln}>
          <path d="M100 127 V132" />
          <path d="M90 139 H110" />
        </g>
      );
    default:
      return (
        <g {...ln}>
          <path d="M100 127 V132" />
          <path d="M100 132 Q93 141 86 134" />
          <path d="M100 132 Q107 141 114 134" />
        </g>
      );
  }
}

function Paw({ x, y, r = 15, rot = 0, fill = '#FFF8EE' }: { x: number; y: number; r?: number; rot?: number; fill?: string }) {
  return (
    <g transform={`rotate(${rot} ${x} ${y})`}>
      <circle cx={x} cy={y} r={r} fill={fill} stroke={LINEC} strokeWidth={3.6} />
      <ellipse cx={x} cy={y + r * 0.22} rx={r * 0.4} ry={r * 0.32} fill={PINK} />
      {[-0.55, 0, 0.55].map((d) => (
        <circle key={d} cx={x + d * r * 0.78} cy={y - r * 0.36} r={r * 0.16} fill={PINK} />
      ))}
    </g>
  );
}

const Confetti = () => (
  <g>
    {[
      [28, 44, '#FFD54A', -25],
      [170, 34, '#8ED1FC', 20],
      [22, 88, '#B7E4A1', 40],
      [180, 92, '#FFD54A', -15],
      [58, 18, '#8ED1FC', 15],
      [146, 14, '#FFD54A', -30],
      [40, 166, '#FF9DB5', 25],
      [166, 160, '#B7E4A1', -20],
    ].map(([x, y, f, r]: any, i) => (
      <rect key={i} x={x} y={y} width={8} height={12} rx={2.5} fill={f} stroke="#fff" strokeWidth={2.5} transform={`rotate(${r} ${x + 4} ${y + 6})`} />
    ))}
  </g>
);

const PartyHat = () => (
  <g>
    <path d="M84 58 L106 8 L132 54 Z" fill="#FF9DB5" stroke={INK} strokeWidth={4} strokeLinejoin="round" />
    <path d="M96 44 L112 18 M104 52 L122 30" stroke="#FFD54A" strokeWidth={5} strokeLinecap="round" />
    <circle cx={106} cy={8} r={7} fill="#FFD54A" stroke={INK} strokeWidth={2.6} />
  </g>
);

const Clock = () => (
  <g transform="rotate(10 164 46)">
    <circle cx={147} cy={22} r={8} fill="#FF9DB5" stroke={INK} strokeWidth={2.6} />
    <circle cx={181} cy={22} r={8} fill="#FF9DB5" stroke={INK} strokeWidth={2.6} />
    <path d="M149 72 L141 82 M179 72 L187 82" stroke={INK} strokeWidth={4} strokeLinecap="round" />
    <circle cx={164} cy={46} r={24} fill="#fff" stroke={INK} strokeWidth={4} />
    <circle cx={164} cy={46} r={19} fill="none" stroke="#FFD0DC" strokeWidth={2.5} />
    <path d="M164 46 V32 M164 46 L175 52" stroke="#E8668B" strokeWidth={4} strokeLinecap="round" />
    <circle cx={164} cy={46} r={3} fill="#E8668B" />
  </g>
);

const Flower = () => (
  <g transform="translate(36 42)">
    {[0, 72, 144, 216, 288].map((a) => (
      <ellipse key={a} cx={0} cy={-9} rx={6} ry={8} fill="#FF9DB5" stroke={INK} strokeWidth={2.2} transform={`rotate(${a})`} />
    ))}
    <circle r={5.5} fill="#FFD54A" stroke={INK} strokeWidth={2.2} />
  </g>
);

const LaughTears = () => (
  <g fill="#7FD0F7" stroke="#3E9FD6" strokeWidth={2.4} strokeLinejoin="round">
    <path d="M46 94 Q34 82 44 76 Q54 84 46 94 Z" />
    <path d="M154 94 Q166 82 156 76 Q146 84 154 94 Z" />
    <path d="M40 120 Q30 130 38 136 Q46 130 40 120 Z" opacity={0.85} />
    <path d="M160 120 Q170 130 162 136 Q154 130 160 120 Z" opacity={0.85} />
  </g>
);

const FloatingHearts = () => (
  <g>
    {[
      [158, 42, 11],
      [180, 82, 8],
      [136, 22, 7],
      [22, 62, 9],
      [18, 100, 6],
    ].map(([x, y, s]: any) => (
      <path key={`${x}-${y}`} d={heartD(x, y, s)} fill="#FF8FB1" stroke="#fff" strokeWidth={3.5} strokeLinejoin="round" />
    ))}
  </g>
);

const HeldTicket = ({ G }: { G: Grads }) => (
  <g>
    <g transform="rotate(-4 100 180)">
      <rect x={46} y={152} width={108} height={52} rx={10} fill="#FFF8EE" stroke="#FF7FA3" strokeWidth={4} />
      <rect x={52} y={158} width={96} height={40} rx={6} fill="none" stroke="#FFB6C8" strokeWidth={2} strokeDasharray="5 4" />
      <text x={100} y={173} textAnchor="middle" fontSize={12} fontWeight={900} fill="#E8668B" fontFamily="Nunito, sans-serif">PHIẾU</text>
      <text x={100} y={189} textAnchor="middle" fontSize={13} fontWeight={900} fill="#E8668B" fontFamily="Nunito, sans-serif">bé iu ngoan</text>
      <path d={heartD(100, 197, 5.5)} fill="#FF8FB1" />
    </g>
    <Paw x={48} y={178} r={15} rot={-24} fill={G.paw} />
    <Paw x={152} y={178} r={15} rot={24} fill={G.paw} />
  </g>
);

const HeartHands = ({ G }: { G: Grads }) => (
  <g>
    <Paw x={74} y={170} r={15} rot={28} fill={G.paw} />
    <Paw x={126} y={170} r={15} rot={-28} fill={G.paw} />
    <path d={heartD(100, 167, 15.5)} fill="#FFD54A" stroke={INK} strokeWidth={3.6} strokeLinejoin="round" />
    <ellipse cx={91} cy={160} rx={4.5} ry={2.8} fill="#fff" opacity={0.7} transform="rotate(-30 91 160)" />
  </g>
);

const HeldRose = ({ G }: { G: Grads }) => (
  <g>
    <path d="M46 186 Q48 162 36 138" fill="none" stroke="#5AA667" strokeWidth={6} strokeLinecap="round" />
    <path d="M40 162 Q54 154 60 164 Q50 172 40 166 Z" fill="#79C787" stroke={LINEC} strokeWidth={2.2} strokeLinejoin="round" />
    <path d="M40 164 Q28 156 20 164 Q28 172 40 168 Z" fill="#79C787" stroke={LINEC} strokeWidth={2.2} strokeLinejoin="round" />
    <g transform="rotate(-14 32 118)">
      <path d="M32 98 C50 98 56 114 52 124 C48 136 34 140 24 134 C12 128 10 112 20 102 C24 98 28 98 32 98 Z" fill="#E8394F" stroke={LINEC} strokeWidth={3.2} strokeLinejoin="round" />
      <path d="M24 110 Q34 102 42 110 Q38 122 28 122 Q20 118 24 110 Z" fill="#FF7085" stroke="#B31F37" strokeWidth={2} />
      <path d="M30 112 Q34 116 38 112" fill="none" stroke="#B31F37" strokeWidth={2} strokeLinecap="round" />
    </g>
    <Paw x={48} y={184} r={15} rot={-20} fill={G.paw} />
  </g>
);

function StickerText({ text, fill, x = 100, y = 199, rot = -3, size = 27 }: Cap) {
  const common = {
    x,
    y,
    textAnchor: 'middle' as const,
    fontSize: size,
    fontWeight: 900,
    fontStyle: 'italic' as const,
    fontFamily: 'Nunito, Segoe UI, sans-serif',
    letterSpacing: 0.3,
  };
  return (
    <g transform={`rotate(${rot} ${x} ${y - 8})`}>
      <text {...common} fill={INK} stroke={INK} strokeWidth={11} strokeLinejoin="round" strokeLinecap="round">{text}</text>
      <text {...common} fill="#fff" stroke="#fff" strokeWidth={6.5} strokeLinejoin="round" strokeLinecap="round">{text}</text>
      <text {...common} fill={fill}>{text}</text>
    </g>
  );
}

/** Các sợi lông tơ + vệt lông mượt cho khuôn mặt giống mèo thật hơn. */
const FurMarks = () => (
  <g fill="none" strokeLinecap="round">
    <g stroke="#FFF0E0" strokeWidth={1.8} opacity={0.55}>
      <path d="M66 92 q-8 6 -12 13" />
      <path d="M134 92 q8 6 12 13" />
      <path d="M58 122 q-8 4 -12 10" />
      <path d="M142 122 q8 4 12 10" />
      <path d="M74 152 q-5 4 -7 8" />
      <path d="M126 152 q5 4 7 8" />
      <path d="M96 50 q1 6 1 10" />
      <path d="M104 50 q-1 6 -1 10" />
      <path d="M78 60 q2 6 4 10" />
      <path d="M122 60 q-2 6 -4 10" />
    </g>
    <g stroke="#FFEAD6" strokeWidth={2} opacity={0.6}>
      <path d="M92 64 q2 6 3 11" />
      <path d="M108 64 q-2 6 -3 11" />
      <path d="M72 86 q-6 4 -10 9" />
      <path d="M128 86 q6 4 10 9" />
      <path d="M64 112 q-8 2 -12 6" />
      <path d="M136 112 q8 2 12 6" />
      <path d="M70 144 q-6 3 -9 7" />
      <path d="M130 144 q6 3 9 7" />
    </g>
    <g stroke="#EAA778" strokeWidth={1.6} opacity={0.65}>
      <path d="M80 70 q3 5 5 9" />
      <path d="M120 70 q-3 5 -5 9" />
      <path d="M52 104 q6 2 10 5" />
      <path d="M148 104 q-6 2 -10 5" />
      <path d="M50 120 q7 1 11 3" />
      <path d="M150 120 q-7 1 -11 3" />
      <path d="M60 140 q5 2 8 5" />
      <path d="M140 140 q-5 2 -8 5" />
      <path d="M88 53 q2 5 3 9" />
      <path d="M112 53 q-2 5 -3 9" />
    </g>
  </g>
);

export function Cam({ mood = 'happy', size = 160, className = '' }: { mood?: CamMood; size?: number; className?: string }) {
  const c = CFG[mood] || CFG.happy;
  const acc = c.acc || [];
  const has = (a: Acc) => acc.includes(a);
  const showCap = !!c.cap && size >= 76;
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const G: Grads = {
    fur: `url(#fur-${uid})`,
    shade: `url(#shade-${uid})`,
    ear: `url(#ear-${uid})`,
    inner: `url(#inner-${uid})`,
    muzzle: `url(#muzzle-${uid})`,
    iris: `url(#iris-${uid})`,
    nose: `url(#nose-${uid})`,
    paw: `url(#paw-${uid})`,
  };
  // Đầu mèo được phóng to nhẹ (1.06) cho chiếm khung hình nhiều hơn, vẫn chừa chỗ cho chữ sticker.
  const T = `${c.tilt ? `rotate(${c.tilt} 100 150) ` : ''}translate(105 118) scale(1.06) translate(-105 -118)`;
  return (
    <svg viewBox="0 0 200 210" width={size} height={size * 1.05} className={className} role="img" aria-label={`Cam – ${MOOD_LABEL[mood] || ''}`}>
      <defs>
        <radialGradient id={`fur-${uid}`} cx="50%" cy="36%" r="72%">
          <stop offset="0%" stopColor="#FFE3C8" />
          <stop offset="48%" stopColor="#FAC596" />
          <stop offset="100%" stopColor="#EFA974" />
        </radialGradient>
        <radialGradient id={`shade-${uid}`} cx="50%" cy="44%" r="62%">
          <stop offset="58%" stopColor="#D98C5A" stopOpacity="0" />
          <stop offset="100%" stopColor="#D98C5A" stopOpacity="0.4" />
        </radialGradient>
        <linearGradient id={`ear-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFDDC5" />
          <stop offset="100%" stopColor="#F5B589" />
        </linearGradient>
        <linearGradient id={`inner-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFE2E3" />
          <stop offset="100%" stopColor="#FFBAC5" />
        </linearGradient>
        <radialGradient id={`muzzle-${uid}`} cx="50%" cy="40%" r="68%">
          <stop offset="0%" stopColor="#FFFDF8" />
          <stop offset="100%" stopColor="#FFEDD9" />
        </radialGradient>
        <radialGradient id={`iris-${uid}`} cx="44%" cy="38%" r="72%">
          <stop offset="0%" stopColor="#FCE79C" />
          <stop offset="52%" stopColor="#EBB563" />
          <stop offset="100%" stopColor="#BC7F38" />
        </radialGradient>
        <radialGradient id={`nose-${uid}`} cx="50%" cy="28%" r="85%">
          <stop offset="0%" stopColor="#FCBCC1" />
          <stop offset="100%" stopColor="#EC8FA0" />
        </radialGradient>
        <radialGradient id={`paw-${uid}`} cx="42%" cy="34%" r="75%">
          <stop offset="0%" stopColor="#FFFDF9" />
          <stop offset="100%" stopColor="#FFE7D4" />
        </radialGradient>
        <filter id={`soft-${uid}`} x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="3.2" />
        </filter>
      </defs>

      <g transform={T}>
        {has('party') && <Confetti />}

        {/* viền sticker trắng dày bao quanh đầu mèo */}
        <g fill="#fff" stroke="#fff" strokeWidth={17} strokeLinejoin="round">
          <path d={EAR_L} />
          <path d={EAR_R} />
          <path d={FACE} />
        </g>

        {/* tai (không viền đậm cho giống ảnh mèo thật) */}
        <g>
          <path d={EAR_L} fill={G.ear} />
          <path d={EAR_R} fill={G.ear} />
        </g>
        <g fill={G.inner}>
          <path d={INNER_L} />
          <path d={INNER_R} />
        </g>
        {/* bóng mềm ở gốc tai */}
        <g fill="#E0915F" opacity={0.3} filter={`url(#soft-${uid})`}>
          <path d="M52 72 L72 60 L74 74 Z" />
          <path d="M148 72 L128 60 L126 74 Z" />
        </g>
        {/* lông tơ trong tai */}
        <g fill="none" stroke="#FFF5EA" strokeWidth={2} strokeLinecap="round" opacity={0.92}>
          <path d="M45 72 q3 -10 9 -15" />
          <path d="M52 74 q4 -8 9 -12" />
          <path d="M155 72 q-3 -10 -9 -15" />
          <path d="M148 74 q-4 -8 -9 -12" />
        </g>

        {/* đầu */}
        <path d={FACE} fill={G.fur} />
        <path d={FACE} fill={G.shade} />
        {/* mấy sợi lông tơ nhô nhẹ ở hai búm má */}
        <g fill="none" stroke="#F8C79C" strokeWidth={2.2} strokeLinecap="round" opacity={0.95}>
          <path d="M33 118 l-8 -2" />
          <path d="M34 129 l-9 3" />
          <path d="M38 140 l-7 5" />
          <path d="M167 118 l8 -2" />
          <path d="M166 129 l9 3" />
          <path d="M162 140 l7 5" />
        </g>
        {/* bóng mềm dưới cằm cho khuôn mặt có khối */}
        <ellipse cx={100} cy={164} rx={40} ry={8} fill="#D98A57" opacity={0.28} filter={`url(#soft-${uid})`} />

        {/* sọc vằn trán kiểu mèo mướp */}
        <g stroke={OR_D} strokeWidth={4.6} strokeLinecap="round" fill="none" opacity={0.9}>
          <path d="M100 53 Q100 66 100 78" />
          <path d="M86 56 Q88 67 91 77" />
          <path d="M114 56 Q112 67 109 77" />
        </g>
        <g stroke={OR_D} strokeWidth={4} strokeLinecap="round" fill="none" opacity={0.85}>
          <path d="M36 98 L54 102" />
          <path d="M33 112 L53 112" />
          <path d="M37 126 L54 122" />
          <path d="M164 98 L146 102" />
          <path d="M167 112 L147 112" />
          <path d="M163 126 L146 122" />
        </g>
        <FurMarks />

        {/* mõm kem + cằm */}
        <ellipse cx={100} cy={132} rx={36} ry={23} fill={G.muzzle} />
        <ellipse cx={100} cy={158} rx={20} ry={9} fill={G.muzzle} opacity={0.95} />
        <ellipse cx={100} cy={133} rx={37} ry={24} fill="none" stroke="#E9B48C" strokeWidth={3} opacity={0.4} filter={`url(#soft-${uid})`} />

        {/* má hồng */}
        {c.blush && (
          <g opacity={0.55}>
            <ellipse cx={46} cy={127} rx={12} ry={6.5} fill={PINK} />
            <ellipse cx={154} cy={127} rx={12} ry={6.5} fill={PINK} />
          </g>
        )}

        {/* ria mép + lông mày mèo */}
        <g stroke="#FFFDF8" strokeWidth={2.3} strokeLinecap="round" opacity={0.95}>
          <path d="M63 130 Q44 124 25 120" />
          <path d="M63 138 Q44 140 25 143" />
          <path d="M137 130 Q156 124 175 120" />
          <path d="M137 138 Q156 140 175 143" />
          <path d="M57 85 Q42 77 30 68" opacity={0.85} />
          <path d="M143 85 Q158 77 170 68" opacity={0.85} />
        </g>
        {/* chấm ria trên mõm */}
        <g fill="#D9A17E" opacity={0.7}>
          <circle cx={84} cy={130} r={1.5} />
          <circle cx={88} cy={136} r={1.5} />
          <circle cx={82} cy={138} r={1.4} />
          <circle cx={116} cy={130} r={1.5} />
          <circle cx={112} cy={136} r={1.5} />
          <circle cx={118} cy={138} r={1.4} />
        </g>

        {c.brows && <Brows type={c.brows} />}
        <Eyes type={c.eyes} G={G} />

        {/* mũi hồng có ánh sáng */}
        <path d="M91 115 Q100 111 109 115 Q105 125 100 127 Q95 125 91 115 Z" fill={G.nose} stroke="#D47385" strokeWidth={1.4} strokeLinejoin="round" />
        <ellipse cx={96} cy={115} rx={3} ry={1.6} fill="#fff" opacity={0.55} />
        <path d="M94.5 119.5 Q96 121.5 98 121.5 M105.5 119.5 Q104 121.5 102 121.5" fill="none" stroke="#C96B7C" strokeWidth={1.2} strokeLinecap="round" opacity={0.7} />
        <Mouth type={c.mouth} />

        {/* phụ kiện trên mặt */}
        {has('glasses') && (
          <g fill="rgba(255,255,255,.32)" stroke="#4B3B45" strokeWidth={3.6} strokeLinejoin="round">
            <circle cx={69} cy={100} r={20} />
            <circle cx={131} cy={100} r={20} />
            <path d="M89 98 Q100 91 111 98" fill="none" />
            <path d="M49 97 L28 92 M151 97 L172 92" fill="none" />
          </g>
        )}
        {has('sweat') && (
          <g>
            <path d="M162 56 Q151 76 162 82 Q173 76 162 56 Z" fill="#9ADCF7" stroke="#5BB4DF" strokeWidth={2} strokeLinejoin="round" />
            <path d="M157 72 Q159 76 162 77" fill="none" stroke="#fff" strokeWidth={2.2} strokeLinecap="round" />
          </g>
        )}
        {has('laughTears') && <LaughTears />}
        {has('tears') && (
          <g fill="#8ED1FC" stroke="#5BB4DF" strokeWidth={1.6} strokeLinejoin="round" opacity={0.95}>
            <path d="M62 118 Q54 136 62 142 Q70 136 62 118 Z" />
            <path d="M138 118 Q146 136 138 142 Q130 136 138 118 Z" />
            <path d="M54 150 Q48 162 54 166 Q60 162 54 150 Z" opacity={0.8} />
            <path d="M146 150 Q152 162 146 166 Q140 162 146 150 Z" opacity={0.8} />
          </g>
        )}
        {has('flower') && <Flower />}
        {has('blushLines') && (
          <g stroke="#FF86AC" strokeWidth={4.2} strokeLinecap="round">
            <path d="M24 106 l-8 -6" />
            <path d="M21 117 l-9 -1" />
            <path d="M24 128 l-8 4" />
            <path d="M176 106 l8 -6" />
            <path d="M179 117 l9 -1" />
            <path d="M176 128 l8 4" />
          </g>
        )}
        {has('wave') && (
          <g className="cam-wave">
            <path d="M160 142 Q182 126 174 86" fill="none" stroke={LINEC} strokeWidth={23} strokeLinecap="round" />
            <path d="M160 142 Q182 126 174 86" fill="none" stroke={OR} strokeWidth={15} strokeLinecap="round" />
            <Paw x={172} y={72} r={15} fill={G.paw} />
            <g fill="none" stroke="#FF7FA8" strokeWidth={3.6} strokeLinecap="round">
              <path d="M156 52 Q150 46 144 42" />
              <path d="M162 42 Q158 34 152 28" />
            </g>
          </g>
        )}
        {has('clock') && <Clock />}
        {has('party') && <PartyHat />}
        {has('zzz') && (
          <g fill="#8E7CF0" stroke="#fff" strokeWidth={5} strokeLinejoin="round" fontFamily="Nunito, sans-serif" fontWeight={900} paintOrder="stroke">
            <text x={150} y={44} fontSize={28}>Z</text>
            <text x={168} y={26} fontSize={21}>z</text>
            <text x={181} y={12} fontSize={15}>z</text>
          </g>
        )}
        {has('hearts') && <FloatingHearts />}
        {has('ticket') && <HeldTicket G={G} />}
        {has('hands') && <HeartHands G={G} />}
        {has('rose') && <HeldRose G={G} />}
        {has('sparkles') && (
          <g>
            {stickerSparkle(24, 48, 11, '#FFE066')}
            {stickerSparkle(178, 44, 13, '#FFE066')}
            {stickerSparkle(38, 148, 8, '#FF9DB5')}
            {stickerSparkle(170, 138, 9, '#8ED1FC')}
          </g>
        )}
      </g>
      {showCap && c.cap && <StickerText {...c.cap} />}
    </svg>
  );
}

/** Dấu chân mèo (họa tiết trang trí). */
export function PawPrint({ size = 24, color = '#FFB9C8', rot = 0 }: { size?: number; color?: string; rot?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" style={{ transform: `rotate(${rot}deg)` }} aria-hidden>
      <ellipse cx={12} cy={16} rx={5.5} ry={4.6} fill={color} />
      <ellipse cx={5.5} cy={10.5} rx={2.3} ry={3} fill={color} />
      <ellipse cx={10} cy={6.5} rx={2.3} ry={3.1} fill={color} />
      <ellipse cx={14.5} cy={6.5} rx={2.3} ry={3.1} fill={color} />
      <ellipse cx={18.8} cy={10.5} rx={2.3} ry={3} fill={color} />
    </svg>
  );
}

export const ALL_MOODS = Object.keys(CFG) as CamMood[];
