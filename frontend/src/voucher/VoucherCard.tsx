import React, { useId, useRef } from 'react';
import { Colors, Design, Item, shapeOf } from './design';

// ---------------------------------------------------------------- hình dán dạng vector (đổi màu được)
export function StickerSvg({ v, color, size }: { v: string; color: string; size: number | string }) {
  const dark = 'rgba(60,30,40,.55)';
  let body: React.ReactNode;
  switch (v) {
    case 'star':
      body = <polygon points="12,1.8 14.9,8.6 22.2,9.2 16.6,14 18.3,21.2 12,17.4 5.7,21.2 7.4,14 1.8,9.2 9.1,8.6" fill={color} stroke="#fff" strokeWidth={1.2} strokeLinejoin="round" paintOrder="stroke" />;
      break;
    case 'sparkle':
      body = <path d="M12 1.5C12.7 7.6 16.4 11.3 22.5 12 16.4 12.7 12.7 16.4 12 22.5 11.3 16.4 7.6 12.7 1.5 12 7.6 11.3 11.3 7.6 12 1.5z" fill={color} stroke="#fff" strokeWidth={1.2} strokeLinejoin="round" paintOrder="stroke" />;
      break;
    case 'flower':
      body = (
        <g stroke="#fff" strokeWidth={0.8} paintOrder="stroke">
          {[0, 72, 144, 216, 288].map((a) => (
            <circle key={a} cx={12 + Math.cos(((a - 90) * Math.PI) / 180) * 6} cy={12 + Math.sin(((a - 90) * Math.PI) / 180) * 6} r={4.6} fill={color} />
          ))}
          <circle cx={12} cy={12} r={3.4} fill="#ffd54a" />
        </g>
      );
      break;
    case 'bow':
      body = (
        <g stroke="#fff" strokeWidth={0.9} strokeLinejoin="round" paintOrder="stroke">
          <path d="M11 13 7 22l4.2-2.4L12 22.5l.8-2.9L17 22l-4-9z" fill={color} opacity={0.85} />
          <path d="M12 12C9 5 2.5 4.5 2.5 9.2 2.5 13.5 8.5 14 12 12z" fill={color} />
          <path d="M12 12c3-7 9.5-7.5 9.5-2.8 0 4.3-6 4.8-9.5 2.8z" fill={color} />
          <circle cx={12} cy={12.2} r={2.4} fill={color} />
          <circle cx={12} cy={12.2} r={2.4} fill="rgba(0,0,0,.12)" />
        </g>
      );
      break;
    case 'paw':
      body = (
        <g fill={color} stroke="#fff" strokeWidth={0.9} paintOrder="stroke">
          <ellipse cx={12} cy={16.4} rx={5.6} ry={4.5} />
          <circle cx={5.4} cy={11.4} r={2.4} />
          <circle cx={9.4} cy={6.8} r={2.7} />
          <circle cx={14.6} cy={6.8} r={2.7} />
          <circle cx={18.6} cy={11.4} r={2.4} />
        </g>
      );
      break;
    case 'moon':
      body = <path d="M20.5 14.8A9 9 0 1 1 9.2 3.5a7.2 7.2 0 0 0 11.3 11.3z" fill={color} stroke="#fff" strokeWidth={1.2} strokeLinejoin="round" paintOrder="stroke" />;
      break;
    case 'cloud':
      body = (
        <g fill={color} stroke="#fff" strokeWidth={1} paintOrder="stroke">
          <circle cx={7.5} cy={14.5} r={4.5} />
          <circle cx={12} cy={11} r={5.6} />
          <circle cx={17} cy={13.8} r={4.6} />
          <rect x={5} y={14} width={15} height={6} rx={3} />
        </g>
      );
      break;
    case 'crown':
      body = (
        <g fill={color} stroke="#fff" strokeWidth={1} strokeLinejoin="round" paintOrder="stroke">
          <path d="M3.5 17.5L2 7l5.2 4.6L12 4l4.8 7.6L22 7l-1.5 10.5z" />
          <rect x={3} y={18.5} width={18} height={2.6} rx={1} />
          <circle cx={12} cy={9.5} r={1.2} fill="#fff" />
        </g>
      );
      break;
    case 'balloon':
      body = (
        <g stroke="#fff" strokeWidth={0.9} paintOrder="stroke">
          <path d="M12 19.2c-1.6 1.6 1.6 2.4 0 4.2" fill="none" stroke={dark} strokeWidth={0.8} />
          <path d="M12 17l-1.7 2.3h3.4z" fill={color} />
          <ellipse cx={12} cy={9.4} rx={6.4} ry={7.7} fill={color} />
          <ellipse cx={9.6} cy={6.6} rx={1.5} ry={2.2} fill="#fff" opacity={0.55} transform="rotate(20 9.6 6.6)" />
        </g>
      );
      break;
    case 'butterfly':
      body = (
        <g fill={color} stroke="#fff" strokeWidth={0.9} strokeLinejoin="round" paintOrder="stroke">
          <path d="M12 12C9 4 2 3 2.6 8.4 3 12 7.5 13 12 12z" />
          <path d="M12 12C15 4 22 3 21.4 8.4 21 12 16.5 13 12 12z" />
          <path d="M12 12c-3 1-6 3-5.2 6.6.6 2.6 4.2 1.8 5.2-6.6z" opacity={0.85} />
          <path d="M12 12c3 1 6 3 5.2 6.6-.6 2.6-4.2 1.8-5.2-6.6z" opacity={0.85} />
          <rect x={11.2} y={7.5} width={1.6} height={11} rx={0.8} fill={dark} stroke="none" />
        </g>
      );
      break;
    case 'diamond':
      body = (
        <g>
          <path d="M7 3h10l5 6-10 12L2 9z" fill={color} stroke="#fff" strokeWidth={1.2} strokeLinejoin="round" paintOrder="stroke" />
          <path d="M2 9h20M7 3l5 6 5-6M12 9v12M7 3 9.5 9 12 21M17 3l-2.5 6L12 21" fill="none" stroke="#fff" strokeWidth={0.6} opacity={0.6} />
        </g>
      );
      break;
    case 'cat':
      body = (
        <g stroke="#fff" strokeWidth={0.9} paintOrder="stroke" strokeLinejoin="round">
          <path d="M4 9L5 2.5 9.5 6a10 10 0 0 1 5 0L19 2.5 20 9c1.2 1.6 1.5 3.3 1.2 5.2C20.6 18.6 16.8 21 12 21s-8.6-2.4-9.2-6.8C2.5 12.3 2.8 10.6 4 9z" fill={color} />
          <circle cx={8.6} cy={13} r={1.3} fill={dark} stroke="none" />
          <circle cx={15.4} cy={13} r={1.3} fill={dark} stroke="none" />
          <path d="M10.8 15.4h2.4L12 16.8z" fill="#ff8fa3" stroke="none" />
          <path d="M3.6 15.5 7.6 16M3.8 18l3.8-1M20.4 15.5 16.4 16M20.2 18l-3.8-1" fill="none" stroke="#fff" strokeWidth={0.8} />
        </g>
      );
      break;
    case 'clover':
      body = (
        <g stroke="#fff" strokeWidth={0.9} paintOrder="stroke">
          <path d="M12 13.5c0 4-1 6.5-3.2 8.5" fill="none" stroke="#3f9d5b" strokeWidth={1.5} strokeLinecap="round" />
          {[[8.6, 8.6], [15.4, 8.6], [8.6, 15.4], [15.4, 15.4]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={4.1} fill={color} />)}
        </g>
      );
      break;
    case 'rainbow':
      body = (
        <g fill="none" strokeLinecap="round">
          <path d="M3 18A9 9 0 0 1 21 18" stroke="#ff6b81" strokeWidth={2.2} />
          <path d="M5.4 18A6.6 6.6 0 0 1 18.6 18" stroke="#ffd166" strokeWidth={2.2} />
          <path d="M7.8 18A4.2 4.2 0 0 1 16.2 18" stroke="#7ac7ff" strokeWidth={2.2} />
          <circle cx={3.2} cy={19} r={2.2} fill="#fff" stroke="#e6eefc" strokeWidth={0.6} />
          <circle cx={20.8} cy={19} r={2.2} fill="#fff" stroke="#e6eefc" strokeWidth={0.6} />
        </g>
      );
      break;
    default: // heart
      body = (
        <g>
          <path d="M12 21.5C5 16 2 12.6 2 8.6 2 5.6 4.4 3.3 7.3 3.3c1.8 0 3.5.9 4.7 2.5 1.2-1.6 2.9-2.5 4.7-2.5 2.9 0 5.3 2.3 5.3 5.3 0 4-3 7.4-10 12.9z" fill={color} stroke="#fff" strokeWidth={1.2} strokeLinejoin="round" paintOrder="stroke" />
          <ellipse cx={7.4} cy={8.2} rx={1.8} ry={1.2} fill="#fff" opacity={0.6} transform="rotate(-30 7.4 8.2)" />
        </g>
      );
  }
  return (
    <svg viewBox="0 0 24 24" style={{ width: typeof size === 'number' ? `${size}cqw` : size, height: 'auto', display: 'block', overflow: 'visible' }} aria-hidden>
      {body}
    </svg>
  );
}

// ---------------------------------------------------------------- nền phiếu (hình dáng + màu + họa tiết + viền)
function Pattern({ id, type, color }: { id: string; type: string; color: string }) {
  switch (type) {
    case 'dots':
      return <pattern id={id} width={9} height={9} patternUnits="userSpaceOnUse"><circle cx={4.5} cy={4.5} r={1.15} fill={color} opacity={0.17} /></pattern>;
    case 'stripes':
      return <pattern id={id} width={7} height={7} patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width={2.4} height={7} fill={color} opacity={0.12} /></pattern>;
    case 'hearts':
      return (
        <pattern id={id} width={15} height={15} patternUnits="userSpaceOnUse">
          <path d="M7.5 11.2C4 8.8 3 7.2 3 5.8 3 4.5 4 3.6 5.2 3.6c.9 0 1.7.5 2.3 1.3.6-.8 1.4-1.3 2.3-1.3C11 3.6 12 4.5 12 5.8c0 1.4-1 3-4.5 5.4z" fill={color} opacity={0.16} />
        </pattern>
      );
    case 'stars':
      return <pattern id={id} width={15} height={15} patternUnits="userSpaceOnUse"><polygon points="7.5,3.2 8.7,6.2 11.9,6.4 9.4,8.5 10.2,11.6 7.5,9.9 4.8,11.6 5.6,8.5 3.1,6.4 6.3,6.2" fill={color} opacity={0.17} /></pattern>;
    case 'checks':
      return <pattern id={id} width={12} height={12} patternUnits="userSpaceOnUse"><rect width={6} height={6} fill={color} opacity={0.1} /><rect x={6} y={6} width={6} height={6} fill={color} opacity={0.1} /></pattern>;
    case 'paws':
      return (
        <pattern id={id} width={20} height={20} patternUnits="userSpaceOnUse">
          <g fill={color} opacity={0.16}>
            <ellipse cx={10} cy={12.4} rx={3.2} ry={2.6} />
            <circle cx={5.8} cy={8.8} r={1.4} />
            <circle cx={8.5} cy={6} r={1.6} />
            <circle cx={11.5} cy={6} r={1.6} />
            <circle cx={14.2} cy={8.8} r={1.4} />
          </g>
        </pattern>
      );
    case 'waves':
      return <pattern id={id} width={12} height={8} patternUnits="userSpaceOnUse"><path d="M0 4Q3 0.5 6 4T12 4" fill="none" stroke={color} strokeWidth={0.7} opacity={0.22} /></pattern>;
    default:
      return null;
  }
}

function Background({ d }: { d: Design }) {
  const sh = shapeOf(d.shape);
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const c = d.colors;
  const gid = `g${uid}`;
  const gid2 = `h${uid}`;
  const pid = `p${uid}`;
  const sw = 1.4;
  const cy = sh.h / 2;
  const hasBorder = d.border !== 'none';
  const dashed = d.border === 'dashed';
  const inner = d.border === 'double' || d.border === 'stitch';
  const sc = 0.93;
  const hasPattern = d.pattern !== 'none';
  return (
    <svg className="vc-bg" viewBox={`0 0 100 ${sh.h}`} preserveAspectRatio="none" aria-hidden>
      <defs>
        <linearGradient id={gid} gradientUnits="userSpaceOnUse" x1={0} y1={0} x2={100} y2={sh.h}>
          <stop offset="0" stopColor={c.bg1} />
          <stop offset="1" stopColor={c.bg2} />
        </linearGradient>
        {/* cùng dải màu nhưng đã bù phép thu nhỏ để lớp viền trong không bị lệch màu */}
        <linearGradient id={gid2} gradientUnits="userSpaceOnUse" x1={50 + (0 - 50) / sc} y1={cy + (0 - cy) / sc} x2={50 + (100 - 50) / sc} y2={cy + (sh.h - cy) / sc}>
          <stop offset="0" stopColor={c.bg1} />
          <stop offset="1" stopColor={c.bg2} />
        </linearGradient>
        <Pattern id={pid} type={d.pattern} color={c.border} />
      </defs>
      {hasBorder &&
        sh.paths.map((p, i) => (
          <path key={'o' + i} d={p} fill="none" stroke={c.border} strokeWidth={sw * 2} strokeLinejoin="round" strokeDasharray={dashed ? '4.5 3' : undefined} />
        ))}
      {sh.paths.map((p, i) => <path key={'f' + i} d={p} fill={`url(#${gid})`} />)}
      {hasBorder && inner && (
        <g transform={`translate(50 ${cy}) scale(${sc}) translate(-50 ${-cy})`}>
          {sh.paths.map((p, i) => (
            <path
              key={'is' + i}
              d={p}
              fill="none"
              stroke={c.border}
              strokeWidth={((d.border === 'stitch' ? 0.65 : 0.5) * 2) / sc}
              strokeLinejoin="round"
              strokeDasharray={d.border === 'stitch' ? '2.2 1.8' : undefined}
              opacity={0.85}
            />
          ))}
          {/* phủ phần trong để chỉ còn thấy nét ngoài cùng, kể cả với hình ghép từ nhiều mảnh */}
          {sh.paths.map((p, i) => <path key={'if' + i} d={p} fill={`url(#${gid2})`} />)}
        </g>
      )}
      {hasPattern && sh.paths.map((p, i) => <path key={'p' + i} d={p} fill={`url(#${pid})`} />)}
    </svg>
  );
}

// ---------------------------------------------------------------- tấm phiếu
interface CardProps {
  design: Design;
  edit?: boolean;
  selectedId?: string | null;
  onSelect?: (id: string | null) => void;
  onMove?: (id: string, x: number, y: number) => void;
  className?: string;
  style?: React.CSSProperties;
}

const clamp = (n: number) => Math.max(0, Math.min(100, n));

export function VoucherCard({ design, edit, selectedId, onSelect, onMove, className = '', style }: CardProps) {
  const sh = shapeOf(design.shape);
  const root = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: string; sx: number; sy: number; ox: number; oy: number } | null>(null);

  const down = (e: React.PointerEvent, it: Item) => {
    if (!edit) return;
    e.stopPropagation();
    onSelect?.(it.id);
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    drag.current = { id: it.id, sx: e.clientX, sy: e.clientY, ox: it.x, oy: it.y };
  };
  const move = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || !root.current) return;
    const r = root.current.getBoundingClientRect();
    onMove?.(d.id, clamp(d.ox + ((e.clientX - d.sx) / r.width) * 100), clamp(d.oy + ((e.clientY - d.sy) / r.height) * 100));
  };
  const up = () => {
    drag.current = null;
  };

  return (
    <div
      ref={root}
      className={'vc ' + (edit ? 'vc-edit ' : '') + className}
      style={{ aspectRatio: `100 / ${sh.h}`, ...style }}
      onPointerDown={() => edit && onSelect?.(null)}
    >
      <Background d={design} />
      {design.items.map((it) => {
        const pos: React.CSSProperties = {
          left: `${it.x}%`,
          top: `${it.y}%`,
          transform: `translate(-50%,-50%) rotate(${it.rot || 0}deg)`,
        };
        const common = {
          onPointerDown: (e: React.PointerEvent) => down(e, it),
          onPointerMove: move,
          onPointerUp: up,
          onPointerCancel: up,
        };
        const sel = edit && selectedId === it.id ? ' sel' : '';
        if (it.type === 'text') {
          return (
            <div
              key={it.id}
              className={'vc-item vc-text' + sel}
              style={{
                ...pos,
                width: `${it.w}%`,
                fontSize: `${it.size}cqw`,
                color: it.color,
                textAlign: it.align,
                fontFamily: `'${it.font}', 'Segoe Script', cursive`,
                fontWeight: it.bold ? 700 : 400,
                textShadow: it.shadow ? '0 0.3cqw 0.7cqw rgba(0,0,0,.2)' : 'none',
              }}
              {...common}
            >
              {it.text}
            </div>
          );
        }
        if (it.type === 'sticker') {
          return (
            <div key={it.id} className={'vc-item vc-sticker' + sel} style={{ ...pos, transform: `${pos.transform} scaleX(${it.flip ? -1 : 1})` }} {...common}>
              {it.kind === 'svg' ? (
                <StickerSvg v={it.v} color={it.color} size={it.size} />
              ) : (
                <span style={{ fontSize: `${it.size}cqw`, lineHeight: 1, display: 'block' }}>{it.v}</span>
              )}
            </div>
          );
        }
        return (
          <div key={it.id} className={'vc-item vc-photo fr-' + it.frame + sel} style={{ ...pos, width: `${it.w}%` }} {...common}>
            <img src={'/api/files/' + it.key} alt="" draggable={false} />
          </div>
        );
      })}
      {/* khung cắt ảnh hình trái tim */}
      <svg width={0} height={0} style={{ position: 'absolute' }} aria-hidden>
        <defs>
          <clipPath id="vc-heart-clip" clipPathUnits="objectBoundingBox">
            <path d="M0.5 0.95C0.1 0.65 0 0.42 0 0.27C0 0.12 0.12 0 0.26 0C0.38 0 0.46 0.07 0.5 0.15C0.54 0.07 0.62 0 0.74 0C0.88 0 1 0.12 1 0.27C1 0.42 0.9 0.65 0.5 0.95Z" />
          </clipPath>
        </defs>
      </svg>
    </div>
  );
}

/** Hình nhỏ minh họa một hình dáng (dùng để chọn hình dáng phiếu). */
export function ShapeThumb({ shape, colors, active, onClick }: { shape: string; colors: Colors; active?: boolean; onClick?: () => void }) {
  const sh = shapeOf(shape);
  return (
    <button type="button" className={'vc-shape-btn ' + (active ? 'on' : '')} onClick={onClick} title={sh.name}>
      <svg viewBox={`-3 -3 106 ${sh.h + 6}`} style={{ width: 44, height: 44 }}>
        {sh.paths.map((p, i) => <path key={i} d={p} fill={colors.border} stroke={colors.border} strokeWidth={5} strokeLinejoin="round" />)}
        {sh.paths.map((p, i) => <path key={'f' + i} d={p} fill={colors.bg1} />)}
      </svg>
      <span>{sh.name}</span>
    </button>
  );
}
