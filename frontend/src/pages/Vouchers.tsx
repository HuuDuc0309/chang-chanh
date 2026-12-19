import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api, refreshAll, useApi } from '../api';
import { Cam } from '../Cam';
import { Bar, Empty, ErrorBox, Loading, Modal } from '../ui';
import { notify } from '../util';
import { VoucherCard } from '../voucher/VoucherCard';
import { fmtMoney, shapeOf } from '../voucher/design';
import { PayChip, WeekStrip, WifePay, fmtDateTime, weekLabel } from '../voucher/parts';

/** Số thông báo chờ xử lý (tự cập nhật mỗi 45 giây). */
export function useBadges() {
  const r = useApi<any>('/vouchers/badges');
  useEffect(() => {
    const t = setInterval(() => r.reload(), 45000);
    return () => clearInterval(t);
    // eslint-disable-next-line
  }, [r.reload]);
  return r.data as any;
}

// ---------------------------------------------------------------- bộ sưu tập (phía vợ)
export default function Vouchers() {
  const nav = useNavigate();
  const { data: list, loading, error } = useApi<any[]>('/vouchers');
  const { data: weeks } = useApi<any[]>('/vouchers/weeks');
  const cur = weeks?.find((w) => w.isCurrent);
  const paid = (list || []).filter((v) => v.pay.status === 'paid');
  const waiting = (list || []).filter((v) => v.pay.status !== 'paid');
  const total = paid.reduce((s, v) => s + (v.amount || 0), 0);
  const billRows = (weeks || []).filter((w) => w.voucher || w.qualified);

  return (
    <div className="stack">
      <h1>💌 Phiếu bé vợ ngoan</h1>
      <ErrorBox msg={error} />

      <div className="card hero">
        <Cam mood="love" size={130} />
        <div className="grow">
          <div className="row">
            <span className="badge">💌 {list?.length || 0} phiếu</span>
            <span className="badge">💰 Đã nhận {fmtMoney(total)}</span>
            {waiting.length > 0 && <span className="badge">⏳ {waiting.length} chờ chuyển khoản</span>}
          </div>
          <p className="muted" style={{ marginBottom: 0 }}>
            Mỗi tuần (thứ Hai → Chủ nhật) làm được ít nhất <b>5/7</b> phiếu bé iu ngoan, chồng sẽ viết tặng bạn 1 phiếu bé vợ ngoan kèm phần thưởng <b>{fmtMoney(cur?.voucher?.amount || 100000)}</b>.
          </p>
        </div>
      </div>

      {cur && (
        <div className="card">
          <div className="row spread">
            <h2>Tuần này ({weekLabel(cur.weekStart, cur.weekEnd)})</h2>
            <span className={'chip ' + (cur.qualified ? 'p-sub' : '')}>{cur.ticketDays}/{cur.minDays} phiếu</span>
          </div>
          <div style={{ margin: '10px 0' }}><WeekStrip days={cur.days} /></div>
          <Bar label="🎟️ Phiếu bé iu ngoan trong tuần" value={Math.min(cur.ticketDays, cur.minDays)} max={cur.minDays} />
          <p className="muted small" style={{ margin: 0 }}>
            {cur.voucher
              ? 'Chồng đã gửi phiếu tuần này cho bạn rồi, xem ở bộ sưu tập bên dưới nhé 💌'
              : cur.qualified
              ? 'Bạn đạt rồi! Chờ chồng viết phiếu bé vợ ngoan tặng bạn nhé 💌'
              : `Cố lên! Cần thêm ${cur.minDays - cur.ticketDays} phiếu bé iu ngoan nữa là có phiếu bé vợ ngoan.`}
          </p>
        </div>
      )}

      <div className="card">
        <h2>Bộ sưu tập phiếu ({list?.length || 0})</h2>
        {loading && <Loading />}
        {list && list.length === 0 && <Empty mood="cheer">Chưa có phiếu bé vợ ngoan nào. Làm đủ 5/7 phiếu bé iu ngoan trong một tuần là chồng sẽ tặng bạn nhé!</Empty>}
        <div className="vc-grid" style={{ marginTop: 12 }}>
          {list?.map((v) => (
            <button key={v.id} type="button" className="vc-tile" style={{ ['--asp' as any]: 100 / shapeOf(v.design?.shape).h }} onClick={() => nav('/phieu-vo/' + v.id)}>
              <VoucherCard design={v.design} className={v.seenAt ? '' : 'vc-new'} />
              <span className="vc-tile-label">Tuần {weekLabel(v.weekStart, v.weekEnd)}</span>
              <PayChip v={v} wife />
            </button>
          ))}
        </div>
      </div>

      {billRows.length > 0 && (
        <div className="card">
          <h2>🧾 Chuyển khoản theo từng tuần</h2>
          <p className="muted small" style={{ marginTop: 2 }}>Bấm vào một tuần để xem chi tiết và ảnh minh chứng.</p>
          {billRows.map((w) => (
            <div
              key={w.weekStart}
              className="item"
              style={{ cursor: w.voucher ? 'pointer' : 'default', flexWrap: 'wrap' }}
              onClick={() => w.voucher && nav('/phieu-vo/' + w.voucher.id)}
            >
              <div className="grow" style={{ minWidth: 190 }}>
                <div className="title" style={{ whiteSpace: 'nowrap' }}>Tuần {weekLabel(w.weekStart, w.weekEnd)}</div>
                <div className="muted small">{w.ticketDays}/7 phiếu bé iu ngoan{w.voucher?.pay.paidAt ? ' · chuyển lúc ' + fmtDateTime(w.voucher.pay.paidAt) : ''}</div>
              </div>
              {w.voucher ? <PayChip v={w.voucher} wife /> : <span className="pay-chip draft">✏️ Chờ chồng viết phiếu</span>}
              <b>{fmtMoney(w.voucher?.amount || 100000)}</b>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- chi tiết một phiếu (phía vợ)
export function VoucherDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const { data: v, error, loading } = useApi<any>(`/vouchers/${id}`, [id]);

  // Mở phiếu = đã xem: tắt thông báo "mới".
  useEffect(() => {
    if (v && (!v.seenAt || (v.pay.status === 'paid' && !v.pay.seenAt))) api.post(`/vouchers/${v.id}/seen`).then(refreshAll).catch(() => {});
    // eslint-disable-next-line
  }, [v?.id, v?.pay?.status]);

  if (loading && !v) return <Loading />;
  if (!v) return <div className="stack"><button className="btn ghost sm" onClick={() => nav('/phieu-vo')}>‹ Bộ sưu tập</button><ErrorBox msg={error || 'Không tìm thấy phiếu'} /></div>;
  const n = v.days.filter((d: any) => d.status === 'ticket').length;

  return (
    <div className="stack">
      <div className="row"><button className="btn ghost sm" onClick={() => nav('/phieu-vo')}>‹ Bộ sưu tập</button><h1>💌 Tuần {weekLabel(v.weekStart, v.weekEnd)}</h1></div>
      <div className="vc-detail" style={{ ['--asp' as any]: 100 / shapeOf(v.design?.shape).h }}>
        <VoucherCard design={v.design} />
      </div>
      <div className="card">
        <h2>Chi tiết tuần</h2>
        <div style={{ margin: '10px 0' }}><WeekStrip days={v.days} /></div>
        <p style={{ margin: '6px 0' }}>🎟️ Bạn đạt <b>{n}/7</b> phiếu bé iu ngoan trong tuần này (cần {5}/7).</p>
        <p className="muted small" style={{ margin: 0 }}>Phiếu được chồng gửi lúc {fmtDateTime(v.sentAt)}.</p>
      </div>
      <WifePay v={v} />
    </div>
  );
}

// ---------------------------------------------------------------- hộp thông báo khi nhận phiếu / nhận tiền
export function VoucherNotifier() {
  const nav = useNavigate();
  const badges = useBadges();
  const [skip, setSkip] = useState<Set<string>>(new Set());
  const told = useRef<Set<string>>(new Set());
  const first = (badges?.items || []).find((i: any) => !skip.has(i.id + i.kind));
  const { data: det } = useApi<any>(first ? `/vouchers/${first.id}` : null, [first?.id]);

  useEffect(() => {
    if (!first) return;
    const k = first.id + first.kind;
    if (told.current.has(k)) return;
    told.current.add(k);
    notify(first.kind === 'new' ? '💌 Bạn nhận được phiếu bé vợ ngoan!' : '💸 Chồng đã chuyển khoản thưởng', 'Mở web để xem nhé 🧡');
  }, [first?.id, first?.kind]);

  if (!first) return null;
  const close = () => setSkip((s) => new Set(s).add(first.id + first.kind));
  const open = async () => {
    close();
    try { await api.post(`/vouchers/${first.id}/seen`); refreshAll(); } catch { /* bỏ qua */ }
    nav('/phieu-vo/' + first.id);
  };
  const ready = det && det.id === first.id;

  return (
    <Modal onClose={close}>
      <div className="center ticket-modal">
        <h2 style={{ color: 'var(--pink-d)' }}>{first.kind === 'new' ? '💌 Bạn nhận được phiếu bé vợ ngoan!' : `💸 Chồng đã chuyển khoản ${fmtMoney(first.amount)}!`}</h2>
        {ready && first.kind === 'new' && (
          <div className="ticket-pop vc-detail" style={{ ['--asp' as any]: 100 / shapeOf(det.design?.shape).h, margin: '10px 0' }}>
            <VoucherCard design={det.design} />
          </div>
        )}
        {first.kind === 'new' ? (
          <p>Tuần {weekLabel(first.weekStart, ready ? det.weekEnd : first.weekStart)} bạn làm rất tốt nên chồng gửi tặng bạn phiếu này kèm thưởng <b>{fmtMoney(first.amount)}</b> 🧡</p>
        ) : (
          <p>Chồng đã up ảnh minh chứng chuyển khoản thưởng phiếu tuần {weekLabel(first.weekStart, ready ? det.weekEnd : first.weekStart)}. Bạn kiểm tra tài khoản nhé 🧡</p>
        )}
        <div className="row" style={{ justifyContent: 'center' }}>
          <button className="btn" onClick={open}>{first.kind === 'new' ? 'Mở phiếu xem nào 💌' : 'Xem ảnh chuyển khoản'}</button>
          <button className="btn ghost" onClick={close}>Để sau</button>
        </div>
      </div>
    </Modal>
  );
}
