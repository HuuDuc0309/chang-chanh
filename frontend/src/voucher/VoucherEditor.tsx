import React, { useRef, useState } from 'react';
import { StickerSvg, ShapeThumb, VoucherCard } from './VoucherCard';
import {
  BORDERS,
  Colors,
  Design,
  EMOJIS,
  FONTS,
  FRAMES,
  Item,
  PALETTES,
  PATTERNS,
  SHAPES,
  SVG_STICKERS,
  StickerItem,
  TextItem,
  VoucherInfo,
  applyColors,
  changeShape,
  pick,
  randomDesign,
  randomStickers,
  rnd,
  shapeOf,
  uid,
} from './design';

type Tab = 'shape' | 'color' | 'text' | 'sticker' | 'photo';

const TABS: [Tab, string][] = [
  ['shape', '🔷 Hình dáng'],
  ['color', '🎨 Màu & họa tiết'],
  ['text', '✍️ Chữ'],
  ['sticker', '🧸 Hình dán'],
  ['photo', '🖼️ Ảnh'],
];

const COLOR_LABELS: [keyof Colors, string][] = [
  ['bg1', 'Nền (sáng)'],
  ['bg2', 'Nền (đậm)'],
  ['border', 'Viền & tiêu đề'],
  ['ink', 'Màu chữ'],
  ['accent', 'Điểm nhấn'],
];

interface Props {
  value: Design;
  onChange: (d: Design) => void;
  info: VoucherInfo;
  uploadPhoto: (f: File) => Promise<string>; // trả về key ảnh
}

export function VoucherEditor({ value, onChange, info, uploadPhoto }: Props) {
  const [tab, setTab] = useState<Tab>('shape');
  const [selId, setSelId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const history = useRef<string[]>([]);
  const [, force] = useState(0);
  const sh = shapeOf(value.shape);
  const sel = value.items.find((i) => i.id === selId) || null;

  const snapshot = () => {
    const s = JSON.stringify(value);
    if (history.current[history.current.length - 1] !== s) {
      history.current.push(s);
      if (history.current.length > 40) history.current.shift();
      force((n) => n + 1);
    }
  };
  const commit = (d: Design, snap = true) => {
    if (snap) snapshot();
    onChange(d);
  };
  const undo = () => {
    const s = history.current.pop();
    if (!s) return;
    onChange(JSON.parse(s));
    setSelId(null);
    force((n) => n + 1);
  };

  const setItems = (items: Item[], snap = true) => commit({ ...value, items }, snap);
  const update = (id: string, patch: Partial<Item>, snap = true) =>
    setItems(value.items.map((i) => (i.id === id ? ({ ...i, ...patch } as Item) : i)), snap);

  const add = (it: Item) => {
    setItems([...value.items, it]);
    setSelId(it.id);
  };

  const addText = () =>
    add({
      id: uid(), type: 'text', role: 'free', text: 'Chữ mới', font: pick(FONTS), size: 7 * sh.fs + 1, w: 60, x: 50, y: 50, rot: 0,
      color: value.colors.ink, align: 'center', shadow: false,
    } as TextItem);

  const addSticker = (kind: 'emoji' | 'svg', v: string) =>
    add({
      id: uid(), type: 'sticker', kind, v, size: 14 * (0.6 + 0.4 * sh.fs), x: Math.round(rnd(35, 65)), y: Math.round(rnd(35, 65)), rot: 0,
      color: value.colors.accent,
    } as StickerItem);

  const onPhoto = async (f: File | undefined) => {
    if (!f) return;
    setBusy(true);
    setMsg('');
    try {
      const key = await uploadPhoto(f);
      add({ id: uid(), type: 'photo', key, w: 42, frame: 'polaroid', x: 50, y: 50, rot: Math.round(rnd(-6, 6)) });
    } catch (e: any) {
      setMsg(e.message || 'Không up được ảnh, bạn thử lại nhé.');
    } finally {
      setBusy(false);
    }
  };

  const reroll = () => {
    snapshot();
    onChange(randomDesign(info));
    setSelId(null);
  };
  const rerollStickers = () => {
    const texts = value.items.filter((i) => i.type !== 'sticker');
    commit({ ...value, items: [...randomStickers(value.shape, value.colors), ...texts] });
  };

  const move = (id: string, x: number, y: number) =>
    onChange({ ...value, items: value.items.map((i) => (i.id === id ? { ...i, x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 } : i)) });

  const layer = (dir: 'front' | 'back') => {
    if (!sel) return;
    const rest = value.items.filter((i) => i.id !== sel.id);
    setItems(dir === 'front' ? [...rest, sel] : [sel, ...rest]);
  };
  const dup = () => {
    if (!sel) return;
    const c = { ...sel, id: uid(), x: Math.min(95, sel.x + 4), y: Math.min(95, sel.y + 4) } as Item;
    add(c);
  };
  const del = () => {
    if (!sel) return;
    setItems(value.items.filter((i) => i.id !== sel.id));
    setSelId(null);
  };
  const nudge = (dx: number, dy: number) => sel && update(sel.id, { x: Math.round((sel.x + dx) * 10) / 10, y: Math.round((sel.y + dy) * 10) / 10 });

  return (
    <div className="vc-editor">
      <div className="vc-stage" style={{ ['--asp' as any]: 100 / sh.h }}>
        <VoucherCard design={value} edit selectedId={selId} onSelect={(id) => { if (id) snapshot(); setSelId(id); }} onMove={move} />
        <div className="vc-stage-hint muted small">Chạm vào chữ / hình rồi kéo để di chuyển</div>
      </div>

      <div className="vc-panel">
        <div className="row" style={{ marginBottom: 8 }}>
          <button type="button" className="btn orange sm" onClick={reroll}>🎲 Trang trí ngẫu nhiên</button>
          <button type="button" className="btn ghost sm" onClick={rerollStickers}>✨ Đổi hình dán</button>
          <button type="button" className="btn ghost sm" onClick={undo} disabled={!history.current.length}>↩️ Hoàn tác</button>
        </div>

        <div className="tabs vc-tabs">
          {TABS.map(([k, label]) => (
            <button key={k} type="button" className={'tab ' + (tab === k ? 'on' : '')} onClick={() => setTab(k)}>{label}</button>
          ))}
        </div>

        {tab === 'shape' && (
          <div className="vc-section">
            <div className="vc-shapes">
              {SHAPES.map((s) => (
                <ShapeThumb key={s.id} shape={s.id} colors={value.colors} active={value.shape === s.id} onClick={() => commit(changeShape(value, s.id, info))} />
              ))}
            </div>
            <h4>Họa tiết nền</h4>
            <div className="pills">
              {PATTERNS.map((p) => (
                <button key={p.id} type="button" className={'pill ' + (value.pattern === p.id ? 'on' : '')} onClick={() => commit({ ...value, pattern: p.id })}>{p.name}</button>
              ))}
            </div>
            <h4>Kiểu viền</h4>
            <div className="pills">
              {BORDERS.map((b) => (
                <button key={b.id} type="button" className={'pill ' + (value.border === b.id ? 'on' : '')} onClick={() => commit({ ...value, border: b.id })}>{b.name}</button>
              ))}
            </div>
          </div>
        )}

        {tab === 'color' && (
          <div className="vc-section">
            <div className="vc-palettes">
              {PALETTES.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className="vc-swatch"
                  title={p.name}
                  onClick={() => commit(applyColors(value, p.c))}
                  style={{ background: `linear-gradient(135deg, ${p.c.bg1} 0 45%, ${p.c.bg2} 45% 70%, ${p.c.border} 70%)`, borderColor: p.c.border }}
                >
                  <span>{p.name}</span>
                </button>
              ))}
            </div>
            <h4>Tự chọn màu</h4>
            <div className="vc-colors">
              {COLOR_LABELS.map(([k, label]) => (
                <label key={k} className="vc-color">
                  <input type="color" value={value.colors[k].length === 7 ? value.colors[k] : '#ffffff'} onChange={(e) => commit(applyColors(value, { ...value.colors, [k]: e.target.value }), false)} />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </div>
        )}

        {tab === 'text' && (
          <div className="vc-section">
            <button type="button" className="btn sm" onClick={addText}>+ Thêm chữ mới</button>
            <p className="muted small" style={{ margin: '8px 0 4px' }}>Chạm vào một dòng chữ trên phiếu (hoặc chọn ở đây) để sửa nội dung, kiểu chữ, màu, cỡ chữ:</p>
            <div className="pills">
              {value.items.filter((i) => i.type === 'text').map((i) => (
                <button key={i.id} type="button" className={'pill ' + (selId === i.id ? 'on' : '')} onClick={() => setSelId(i.id)}>
                  {(i as TextItem).text.replace(/\n/g, ' ').slice(0, 22) || '(trống)'}
                </button>
              ))}
            </div>
          </div>
        )}

        {tab === 'sticker' && (
          <div className="vc-section">
            <h4>Hình vẽ (đổi màu được)</h4>
            <div className="vc-stickers">
              {SVG_STICKERS.map((v) => (
                <button key={v} type="button" className="vc-sticker-btn" onClick={() => addSticker('svg', v)}>
                  <StickerSvg v={v} color={value.colors.accent} size="30px" />
                </button>
              ))}
            </div>
            <h4>Biểu tượng cảm xúc</h4>
            <div className="vc-stickers">
              {EMOJIS.map((v) => (
                <button key={v} type="button" className="vc-sticker-btn" onClick={() => addSticker('emoji', v)}><span style={{ fontSize: 26 }}>{v}</span></button>
              ))}
            </div>
          </div>
        )}

        {tab === 'photo' && (
          <div className="vc-section">
            <label className="btn sm" style={{ cursor: 'pointer', display: 'inline-block' }}>
              {busy ? 'Đang tải ảnh…' : '+ Up ảnh lên phiếu'}
              <input type="file" accept="image/*" hidden onChange={(e) => { onPhoto(e.target.files?.[0]); e.target.value = ''; }} />
            </label>
            {msg && <div className="error">{msg}</div>}
            <p className="muted small">Ảnh sẽ nằm giữa phiếu, bạn kéo đến chỗ mong muốn rồi chỉnh to nhỏ, xoay và chọn khung ở bên dưới.</p>
          </div>
        )}

        {sel && (
          <div className="vc-selected">
            <div className="row spread">
              <b>{sel.type === 'text' ? '✍️ Đang sửa chữ' : sel.type === 'sticker' ? '🧸 Đang sửa hình dán' : '🖼️ Đang sửa ảnh'}</b>
              <button type="button" className="icon-btn" onClick={() => setSelId(null)} aria-label="Bỏ chọn">✕</button>
            </div>

            {sel.type === 'text' && (
              <>
                <textarea value={sel.text} onChange={(e) => update(sel.id, { text: e.target.value }, false)} onFocus={snapshot} style={{ minHeight: 64 }} />
                <div className="vc-fonts">
                  {FONTS.map((f) => (
                    <button key={f} type="button" className={'vc-font ' + (sel.font === f ? 'on' : '')} style={{ fontFamily: `'${f}', cursive` }} onClick={() => update(sel.id, { font: f })}>
                      Yêu chồng
                    </button>
                  ))}
                </div>
                <Range label="Cỡ chữ" min={1.5} max={22} step={0.1} v={sel.size} on={(n) => update(sel.id, { size: n }, false)} snap={snapshot} />
                <Range label="Độ rộng khung chữ" min={10} max={110} step={1} v={sel.w} on={(n) => update(sel.id, { w: n }, false)} snap={snapshot} />
                <div className="row" style={{ margin: '6px 0' }}>
                  <label className="vc-color"><input type="color" value={sel.color.length === 7 ? sel.color : '#000000'} onChange={(e) => update(sel.id, { color: e.target.value }, false)} /><span>Màu chữ</span></label>
                  {(['left', 'center', 'right'] as const).map((a) => (
                    <button key={a} type="button" className={'pill ' + (sel.align === a ? 'on' : '')} onClick={() => update(sel.id, { align: a })}>{a === 'left' ? '⬅ Trái' : a === 'center' ? '↔ Giữa' : 'Phải ➡'}</button>
                  ))}
                  <label className="row small"><input type="checkbox" checked={!!sel.bold} onChange={(e) => update(sel.id, { bold: e.target.checked })} /> Đậm</label>
                  <label className="row small"><input type="checkbox" checked={!!sel.shadow} onChange={(e) => update(sel.id, { shadow: e.target.checked })} /> Đổ bóng</label>
                </div>
              </>
            )}

            {sel.type === 'sticker' && (
              <>
                <Range label="Kích cỡ" min={3} max={45} step={0.5} v={sel.size} on={(n) => update(sel.id, { size: n }, false)} snap={snapshot} />
                <div className="row" style={{ margin: '6px 0' }}>
                  {sel.kind === 'svg' && <label className="vc-color"><input type="color" value={sel.color.length === 7 ? sel.color : '#ff7fa3'} onChange={(e) => update(sel.id, { color: e.target.value }, false)} /><span>Màu</span></label>}
                  <button type="button" className="pill" onClick={() => update(sel.id, { flip: !sel.flip })}>↔ Lật ngang</button>
                </div>
              </>
            )}

            {sel.type === 'photo' && (
              <>
                <Range label="Kích cỡ ảnh" min={10} max={100} step={1} v={sel.w} on={(n) => update(sel.id, { w: n }, false)} snap={snapshot} />
                <div className="pills" style={{ margin: '6px 0' }}>
                  {FRAMES.map((f) => (
                    <button key={f.id} type="button" className={'pill ' + (sel.frame === f.id ? 'on' : '')} onClick={() => update(sel.id, { frame: f.id })}>{f.name}</button>
                  ))}
                </div>
              </>
            )}

            <Range label="Xoay" min={-180} max={180} step={1} v={sel.rot} on={(n) => update(sel.id, { rot: n }, false)} snap={snapshot} />
            <div className="row" style={{ marginTop: 8 }}>
              <span className="muted small">Căn chỉnh:</span>
              <button type="button" className="icon-btn" onClick={() => nudge(0, -1)}>⬆️</button>
              <button type="button" className="icon-btn" onClick={() => nudge(0, 1)}>⬇️</button>
              <button type="button" className="icon-btn" onClick={() => nudge(-1, 0)}>⬅️</button>
              <button type="button" className="icon-btn" onClick={() => nudge(1, 0)}>➡️</button>
              <button type="button" className="pill" onClick={() => update(sel.id, { x: 50 })}>Căn giữa ngang</button>
              <button type="button" className="pill" onClick={() => update(sel.id, { rot: 0 })}>Thẳng lại</button>
            </div>
            <div className="row" style={{ marginTop: 8 }}>
              <button type="button" className="pill" onClick={() => layer('front')}>⬆ Đưa lên trên</button>
              <button type="button" className="pill" onClick={() => layer('back')}>⬇ Đưa xuống dưới</button>
              <button type="button" className="pill" onClick={dup}>⧉ Nhân đôi</button>
              <button type="button" className="btn danger sm" onClick={del}>🗑️ Xóa</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function Range({ label, min, max, step, v, on, snap }: { label: string; min: number; max: number; step: number; v: number; on: (n: number) => void; snap: () => void }) {
  return (
    <label className="vc-range">
      <span>{label}</span>
      <input type="range" min={min} max={max} step={step} value={v} onPointerDown={snap} onChange={(e) => on(+e.target.value)} />
      <b>{Math.round(v * 10) / 10}</b>
    </label>
  );
}
