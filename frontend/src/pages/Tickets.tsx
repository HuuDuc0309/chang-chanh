import React, { useState } from 'react';
import { api, refreshAll, useApi } from '../api';
import { Cam } from '../Cam';
import { Empty, ErrorBox, Loading, Modal, TicketPaper, toast } from '../ui';

const MILESTONES = [3, 7, 14, 30, 60, 100];

export default function Tickets() {
  const { data, loading, error } = useApi<any>('/tickets');
  const [title, setTitle] = useState('');
  const [cost, setCost] = useState('5');
  const [err, setErr] = useState('');
  const [redeemed, setRedeemed] = useState<any>(null);
  const run = async (fn: () => Promise<any>, okMsg?: string) => {
    setErr('');
    try { await fn(); refreshAll(); if (okMsg) toast(okMsg); } catch (e: any) { setErr(e.message); }
  };
  const redeem = (r: any) => run(async () => { await api.post(`/rewards/${r._id}/redeem`); setRedeemed(r); }, 'Đã đổi thưởng! Tận hưởng nhé 🎉');

  if (loading) return <Loading />;
  if (!data) return <ErrorBox msg={error} />;
  const best = Math.max(data.streak, data.longestStreak);

  return (
    <div className="stack">
      <h1>🎟️ Phiếu bé iu ngoan</h1>
      <ErrorBox msg={err || error} />

      <div className="card hero">
        <Cam mood={data.balance > 0 ? 'ticket' : 'cheer'} size={140} />
        <div className="grow">
          <div className="row">
            <span className="badge">🎟️ Đang có {data.balance} phiếu</span>
            <span className="badge">🔥 Chuỗi {data.streak} ngày</span>
            <span className="badge">🏅 Dài nhất {data.longestStreak} ngày</span>
            <span className="badge">🐾 {data.stamps} con dấu mèo</span>
          </div>
          <p className="muted" style={{ marginBottom: 0 }}>Tổng đã nhận {data.earned} phiếu, đã đổi {data.spent} phiếu.</p>
        </div>
      </div>

      <div className="card">
        <h2>Huy hiệu chuỗi ngày</h2>
        <div className="row" style={{ marginTop: 8 }}>
          {MILESTONES.map((m) => (
            <span key={m} className={'badge ' + (best >= m ? '' : 'off')}>🏆 {m} ngày</span>
          ))}
        </div>
      </div>

      <div className="card">
        <h2>🎁 Phần thưởng của mình</h2>
        <p className="muted small">Tự đặt phần thưởng, đủ số phiếu thì đổi. Ví dụ 5 phiếu = một ly trà sữa.</p>
        {data.rewards.length === 0 && <Empty mood="excited">Chưa có phần thưởng nào. Thêm phần thưởng đầu tiên nhé!</Empty>}
        {data.rewards.map((r: any) => (
          <div key={r._id} className="item">
            <span className="title grow">{r.title}</span>
            <span className="chip">{r.cost} phiếu</span>
            <button className="btn sm" disabled={data.balance < r.cost} onClick={() => confirm(`Đổi ${r.cost} phiếu lấy “${r.title}”?`) && redeem(r)}>
              {data.balance < r.cost ? `Thiếu ${r.cost - data.balance}` : 'Đổi'}
            </button>
            <button className="icon-btn" onClick={() => confirm('Xóa phần thưởng này?') && run(() => api.del('/rewards/' + r._id))}>🗑️</button>
          </div>
        ))}
        <form className="add-row" onSubmit={(e) => { e.preventDefault(); if (!title.trim()) return; run(async () => { await api.post('/rewards', { title, cost }); setTitle(''); }); }}>
          <input type="text" placeholder="Phần thưởng…" value={title} onChange={(e) => setTitle(e.target.value)} />
          <input type="number" min={1} value={cost} onChange={(e) => setCost(e.target.value)} style={{ width: 90 }} />
          <button className="btn">Thêm</button>
        </form>
      </div>

      {data.redemptions.length > 0 && (
        <div className="card">
          <h2>Đã đổi</h2>
          {data.redemptions.map((r: any) => (
            <div key={r._id} className="item">
              <span className="title grow">{r.title}</span>
              <span className="muted small">{r.cost} phiếu · {new Date(r.at).toLocaleDateString('vi-VN')}</span>
            </div>
          ))}
        </div>
      )}

      <div className="card">
        <h2>Bộ sưu tập phiếu ({data.earned})</h2>
        {data.tickets.length === 0 && <Empty mood="cheer">Chưa có phiếu nào. Làm xong hết việc chính và thói quen là nhận được phiếu đầu tiên!</Empty>}
        {data.tickets.length > 0 && (
          <>
            <p className="muted small center" style={{ margin: '8px 0 6px' }}>🎟️ Mẫu phiếu mới nhất của bạn</p>
            <div className="ticket-pop"><TicketPaper date={data.tickets[0].date} stamp={data.tickets[0].stamp} index={data.tickets.length} big /></div>
            {data.tickets.length > 1 && (
              <div className="grid3" style={{ marginTop: 16 }}>
                {data.tickets.slice(1).map((t: any, i: number) => <TicketPaper key={t.date} date={t.date} stamp={t.stamp} index={data.tickets.length - 1 - i} />)}
              </div>
            )}
          </>
        )}
      </div>

      {redeemed && (
        <Modal onClose={() => setRedeemed(null)}>
          <div className="center ticket-modal">
            <Cam mood="celebrate" size={130} />
            <h2 style={{ color: 'var(--pink-d)' }}>🎉 Đổi thưởng thành công!</h2>
            <p style={{ margin: '8px 0 4px', fontSize: '1.1rem' }}><b>{redeemed.title}</b></p>
            <p className="muted" style={{ margin: '0 0 12px' }}>Đã dùng {redeemed.cost} phiếu. Bạn xứng đáng được tận hưởng phần thưởng này, meo~ 🧡</p>
            <button className="btn" onClick={() => setRedeemed(null)}>Tuyệt vời! 🎉</button>
          </div>
        </Modal>
      )}
    </div>
  );
}
