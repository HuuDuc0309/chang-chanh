import React, { useState } from 'react';
import { api } from '../api';
import { ErrorBox, toast } from '../ui';
import { fmtMoney } from './design';

export const dmy = (d: string) => d.split('-').reverse().join('/');
export const dm = (d: string) => d.split('-').slice(1).reverse().join('/');
export const weekLabel = (ws: string, we: string) => `${dm(ws)} – ${dmy(we)}`;

/** "09:30 19/12/2026" theo giờ Việt Nam. */
export function fmtDateTime(iso?: string | Date | null) {
  if (!iso) return '';
  const d = new Date(iso);
  const t = d.toLocaleTimeString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit' });
  const day = d.toLocaleDateString('en-GB', { timeZone: 'Asia/Ho_Chi_Minh' });
  return `${t} ${day}`;
}

const DOW = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

export function WeekStrip({ days }: { days: { date: string; status: string }[] }) {
  return (
    <div className="week-strip">
      {days.map((d, i) => (
        <div key={d.date} className={'week-day ' + d.status} title={d.status}>
          {DOW[i]}
          <b>{d.status === 'ticket' ? '🎟️' : d.status === 'rest' ? '🛌' : d.status === 'future' ? '·' : d.status === 'open' ? '⏳' : '–'}</b>
          {Number(d.date.slice(8))}
        </div>
      ))}
    </div>
  );
}

export function payState(v: { status: string; pay: { status: string } }): 'draft' | 'wait' | 'paid' {
  if (v.status !== 'sent') return 'draft';
  return v.pay.status === 'paid' ? 'paid' : 'wait';
}

export function PayChip({ v, wife }: { v: { status: string; amount: number; pay: { status: string } }; wife?: boolean }) {
  const s = payState(v);
  if (s === 'paid') return <span className="pay-chip paid">✓ {wife ? 'Đã nhận' : 'Đã chuyển'} {fmtMoney(v.amount)}</span>;
  if (s === 'wait') return <span className="pay-chip wait">⏳ {wife ? 'Chờ chồng chuyển khoản' : 'Chờ chuyển khoản'}</span>;
  return <span className="pay-chip draft">✏️ Bản nháp</span>;
}

export function Lightbox({ src, onClose }: { src: string; onClose: () => void }) {
  if (!src) return null;
  return (
    <div className="lightbox" onClick={onClose}>
      <img src={src} alt="" />
    </div>
  );
}

const QR_URL = '/api/vouchers/qr/image';

/** Mã QR nhận tiền của vợ + chỗ up ảnh minh chứng đã chuyển khoản (phía chồng). */
export function HusbandPay({ v, memo, onChange }: { v: any; memo: string; onChange: (nv: any) => void }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [big, setBig] = useState('');
  const paid = v.pay.status === 'paid';

  const copy = async (text: string, what: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast(`Đã chép ${what} ✓`);
    } catch {
      toast('Không chép được, bạn tự gõ giúp nhé');
    }
  };

  const upload = async (f: File | undefined) => {
    if (!f) return;
    setBusy(true);
    setErr('');
    try {
      const fd = new FormData();
      fd.append('file', f);
      onChange(await api.upload(`/vouchers/${v.id}/proof`, fd));
      toast('Đã lưu ảnh chuyển khoản 🎉');
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  const undo = async () => {
    if (!confirm('Hủy xác nhận đã chuyển khoản và xóa ảnh minh chứng?')) return;
    setBusy(true);
    try {
      onChange(await api.del(`/vouchers/${v.id}/proof`));
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="card">
      <h2>💸 Chuyển khoản thưởng cho vợ</h2>
      <ErrorBox msg={err} />
      <div className="qr-box" style={{ marginTop: 10 }}>
        <img src={QR_URL} alt="Mã QR nhận tiền của vợ" onClick={() => setBig(QR_URL)} />
        <div>
          <span className="chip" style={{ fontSize: '0.95rem' }}>Số tiền: {fmtMoney(v.amount)}</span>
        </div>
        <p className="muted small" style={{ margin: '8px 0' }}>
          Mở app ngân hàng / MoMo, quét mã QR này (hoặc tải ảnh về rồi chọn “quét từ ảnh”), nhập số tiền <b>{fmtMoney(v.amount)}</b> và nội dung:
        </p>
        <div className="row" style={{ justifyContent: 'center' }}>
          <code style={{ background: '#fff4e3', padding: '4px 10px', borderRadius: 10, fontWeight: 800 }}>{memo}</code>
          <button type="button" className="btn ghost sm" onClick={() => copy(memo, 'nội dung')}>Chép</button>
          <button type="button" className="btn ghost sm" onClick={() => copy(String(v.amount), 'số tiền')}>Chép số tiền</button>
          <a className="btn ghost sm" href={QR_URL} download="ma-qr-nhan-tien.png" style={{ textDecoration: 'none' }}>⬇ Tải ảnh QR</a>
        </div>
      </div>

      <hr style={{ border: 'none', borderTop: '2px dashed var(--pink-l)', margin: '14px 0' }} />
      <h3>🧾 Ảnh minh chứng đã chuyển khoản</h3>
      {paid ? (
        <>
          <p style={{ margin: '6px 0' }}>
            <span className="pay-chip paid">✓ Đã chuyển {fmtMoney(v.amount)}</span> <span className="muted small">lúc {fmtDateTime(v.pay.paidAt)}</span>
          </p>
          {v.pay.proofKey && <img className="proof-img" src={'/api/files/' + v.pay.proofKey} alt="Ảnh chuyển khoản" onClick={() => setBig('/api/files/' + v.pay.proofKey)} />}
          <div className="row" style={{ marginTop: 8 }}>
            <label className="btn ghost sm" style={{ cursor: 'pointer' }}>
              Đổi ảnh khác
              <input type="file" accept="image/*" hidden onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ''; }} />
            </label>
            <button type="button" className="btn danger sm" onClick={undo} disabled={busy}>Hủy xác nhận</button>
          </div>
        </>
      ) : (
        <>
          <p className="muted small" style={{ margin: '4px 0 8px' }}>Chuyển xong thì chụp màn hình giao dịch và up lên đây, vợ sẽ thấy ngay và được báo tin nhé.</p>
          <label className="btn" style={{ cursor: 'pointer', display: 'inline-block' }}>
            {busy ? 'Đang tải ảnh…' : '📷 Up ảnh minh chứng'}
            <input type="file" accept="image/*" hidden disabled={busy} onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ''; }} />
          </label>
        </>
      )}
      <Lightbox src={big} onClose={() => setBig('')} />
    </div>
  );
}

/** Phía vợ: xem trạng thái chuyển khoản và ảnh minh chứng. */
export function WifePay({ v }: { v: any }) {
  const [big, setBig] = useState('');
  const paid = v.pay.status === 'paid';
  return (
    <div className="card">
      <h2>💸 Phần thưởng {fmtMoney(v.amount)}</h2>
      {paid ? (
        <>
          <p style={{ margin: '6px 0' }}>
            <span className="pay-chip paid">✓ Chồng đã chuyển khoản</span> <span className="muted small">lúc {fmtDateTime(v.pay.paidAt)}</span>
          </p>
          {v.pay.proofKey && (
            <>
              <p className="muted small" style={{ margin: '4px 0' }}>Ảnh minh chứng (bấm để phóng to):</p>
              <img className="proof-img" src={'/api/files/' + v.pay.proofKey} alt="Ảnh chuyển khoản" onClick={() => setBig('/api/files/' + v.pay.proofKey)} />
            </>
          )}
        </>
      ) : (
        <p style={{ margin: '6px 0' }}>
          <span className="pay-chip wait">⏳ Chờ chồng chuyển khoản</span>
          <span className="muted small"> · Chồng sẽ chuyển {fmtMoney(v.amount)} vào tài khoản của bạn và up ảnh minh chứng ở đây.</span>
        </p>
      )}
      <Lightbox src={big} onClose={() => setBig('')} />
    </div>
  );
}
