import React, { useEffect, useState } from 'react';
import { Cam, CamMood } from './Cam';
import { weekStartOf } from './util';

export function toast(msg: string) {
  window.dispatchEvent(new CustomEvent('cam-toast', { detail: msg }));
}

export function ToastHost() {
  const [msg, setMsg] = useState('');
  useEffect(() => {
    let t: any;
    const h = (e: any) => {
      setMsg(e.detail);
      clearTimeout(t);
      t = setTimeout(() => setMsg(''), 3200);
    };
    window.addEventListener('cam-toast', h);
    return () => window.removeEventListener('cam-toast', h);
  }, []);
  return msg ? <div className="toast">{msg}</div> : null;
}

export function Modal({ children, onClose, title }: { children: React.ReactNode; onClose: () => void; title?: string }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="modal-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        {title && (
          <div className="row spread" style={{ marginBottom: 10 }}>
            <h2>{title}</h2>
            <button className="icon-btn" onClick={onClose} aria-label="Đóng">✕</button>
          </div>
        )}
        {children}
      </div>
    </div>
  );
}

export function Empty({ mood = 'happy', children }: { mood?: CamMood; children: React.ReactNode }) {
  return (
    <div className="empty">
      <Cam mood={mood} size={84} className="cam-small" />
      <div>{children}</div>
    </div>
  );
}

export function ErrorBox({ msg }: { msg?: string }) {
  return msg ? <div className="error">{msg}</div> : null;
}

export function Loading() {
  return (
    <div className="empty">
      <Cam mood="sleepy" size={70} className="cam-small" />
      <div>Cam đang tải…</div>
    </div>
  );
}

const TICKET_MOODS: CamMood[] = ['celebrate', 'excited', 'happy', 'love', 'silly', 'laugh'];

/** Số hiệu phiếu tính theo ngày để lúc nào xem cũng ra cùng một số. */
function ticketSerial(date: string) {
  const n = Math.max(1, Math.round((Date.parse(date + 'T00:00:00Z') - Date.UTC(2025, 0, 1)) / 86400000) + 1);
  return String(n).padStart(3, '0');
}

export function TicketPaper({ date, stamp, index = 0, big = false }: { date: string; stamp?: boolean; index?: number; big?: boolean }) {
  const seed = index || Number(date.replace(/-/g, '')) || 1;
  const mood = TICKET_MOODS[seed % TICKET_MOODS.length];
  const rot = big ? 0 : ((seed * 7) % 5) - 2;
  const serial = ticketSerial(date);
  const [y, m, d] = date.split('-');
  return (
    <div className={'ticket-paper ' + (big ? 'ticket-big' : '')} style={{ ['--rot' as any]: rot + 'deg' }}>
      <div className="tp-head">
        <span className="tp-star">★</span>
        <b>PHIẾU BÉ IU NGOAN</b>
        <span className="tp-star">★</span>
      </div>
      <div className="tp-serial">
        Số {serial} <span className="tp-dot">·</span> <span className="tp-val">🎟️ 1 phiếu</span>
      </div>
      <div className="tp-cam"><Cam mood={mood} size={big ? 136 : 62} /></div>
      {big ? (
        <>
          <div className="tp-to">Tặng <b>Trang</b> yêu quý 🧡</div>
          <p className="tp-reason">Vì hôm nay bạn đã hoàn thành xuất sắc mọi việc chính và thói quen. Cam tự hào về bạn lắm!</p>
          <div className="tp-cut"><span>✂</span></div>
        </>
      ) : (
        <b className="tp-title">Phiếu bé iu ngoan</b>
      )}
      <div className="tp-foot">
        <span>📅 {d}/{m}/{y}</span>
        {big && <span>⭐ Việc chính + 🌱 Thói quen: xong hết</span>}
        {stamp && <span className="tp-stamp" title="Xong cả việc phụ">🐾 con dấu mèo</span>}
      </div>
    </div>
  );
}

export function Bar({ value, max, label }: { value: number; max: number; label: string }) {
  const pct = max ? Math.round((value / max) * 100) : 0;
  return (
    <div style={{ marginBottom: 8 }}>
      <div className="row spread small">
        <b>{label}</b>
        <span className="muted">{max ? `${value}/${max}` : '—'}</span>
      </div>
      <div className="progress"><i style={{ width: pct + '%' }} /></div>
    </div>
  );
}

export function MonthNav({ ym, onChange }: { ym: string; onChange: (ym: string) => void }) {
  const shift = (n: number) => {
    const [y, m] = ym.split('-').map(Number);
    const d = new Date(Date.UTC(y, m - 1 + n, 1));
    onChange(d.toISOString().slice(0, 7));
  };
  const [y, m] = ym.split('-');
  return (
    <div className="row">
      <button className="btn ghost sm" onClick={() => shift(-1)}>‹</button>
      <b>Tháng {parseInt(m, 10)}/{y}</b>
      <button className="btn ghost sm" onClick={() => shift(1)}>›</button>
    </div>
  );
}

/**
 * Chọn giờ kiểu 24 giờ (không có AM/PM cho khỏi nhầm): chọn Giờ rồi chọn Phút.
 * Ví dụ 12:00 là buổi trưa, 18:00 là 6 giờ tối. Giá trị trả về dạng "HH:MM" hoặc "".
 */
export function TimePicker({ value, onChange, disabled }: { value: string; onChange: (v: string) => void; disabled?: boolean }) {
  const [h, m] = value ? value.split(':') : ['', ''];
  const hours = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
  const mins = Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, '0'));
  if (m && !mins.includes(m)) mins.push(m);
  mins.sort();
  return (
    <div className="time-pick">
      <select
        aria-label="Giờ"
        value={h || ''}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value ? e.target.value + ':' + (m || '00') : '')}
      >
        <option value="">--</option>
        {hours.map((x) => <option key={x} value={x}>{x} giờ</option>)}
      </select>
      <span className="time-sep">:</span>
      <select
        aria-label="Phút"
        value={m || ''}
        disabled={disabled || !h}
        onChange={(e) => h && e.target.value && onChange(h + ':' + e.target.value)}
      >
        <option value="">--</option>
        {mins.map((x) => <option key={x} value={x}>{x} phút</option>)}
      </select>
    </div>
  );
}

/** Hiển thị ghi chú có chèn ảnh: [[img:KEY]] */
export function NoteView({ text }: { text: string }) {
  const parts = (text || '').split(/(\[\[img:[^\]]+\]\])/g);
  return (
    <div className="note-view">
      {parts.map((p, i) => {
        const m = p.match(/^\[\[img:([^\]]+)\]\]$/);
        return m ? <img key={i} src={'/api/files/' + m[1]} alt="" /> : <span key={i}>{p}</span>;
      })}
    </div>
  );
}

/** Danh sách mục tiêu trong ô chọn, nhóm theo năm / tháng / tuần. Mục tiêu tuần chỉ hiện khi có `date` và đúng tuần đó. */
export function GoalOptions({ goals, date, selected }: { goals: any[]; date?: string; selected?: string | null }) {
  const ws = date ? weekStartOf(date) : null;
  const ok = (g: any) => g._id === selected || (!g.done && (g.type !== 'week' || (!!ws && g.weekStart === ws)));
  const list = (goals || []).filter(ok);
  const by = (t: string) => list.filter((g) => (g.type || 'year') === t);
  const group = (t: string, label: string, icon: string, name: (g: any) => string) =>
    by(t).length > 0 && (
      <optgroup label={label}>
        {by(t).map((g) => <option key={g._id} value={g._id}>{icon} {name(g)}</option>)}
      </optgroup>
    );
  return (
    <>
      <option value="">(không)</option>
      {group('year', 'Mục tiêu năm', '🎯', (g) => `${g.title} (${g.year})`)}
      {group('month', 'Mục tiêu tháng', '📅', (g) => `${g.title} (T${g.month}/${g.year})`)}
      {group('week', 'Mục tiêu tuần', '🗓️', (g) => g.title)}
    </>
  );
}

/** Ô ghi chú của một việc, kèm lựa chọn "bỏ qua vì lý do chính đáng". */
export function TaskNoteFields({ note, excused, onNote, onExcused }: { note: string; excused: boolean; onNote: (v: string) => void; onExcused: (v: boolean) => void }) {
  return (
    <>
      <label className="field"><span>📝 Ghi chú</span>
        <textarea value={note} onChange={(e) => onNote(e.target.value)} placeholder="Ví dụ: hôm nay bé ốm nên chưa làm được…" style={{ minHeight: 70 }} maxLength={1000} />
      </label>
      <label className="row" style={{ marginBottom: 10, alignItems: 'flex-start', cursor: 'pointer' }}>
        <input type="checkbox" checked={excused} onChange={(e) => onExcused(e.target.checked)} style={{ marginTop: 4 }} />
        <span><b>🙏 Có lý do chính đáng, bỏ qua việc này</b><br /><span className="muted small">Việc này sẽ không bị tính vào phiếu bé iu ngoan của hôm nay. Cần ghi lý do ở ô ghi chú.</span></span>
      </label>
      {excused && !note.trim() && <p className="muted small" style={{ color: '#d6455d', marginTop: 0 }}>Bạn ghi lý do ở ô ghi chú để bỏ qua việc này nhé.</p>}
    </>
  );
}
