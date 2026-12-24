import React, { useEffect, useState } from 'react';
import { NavLink, Route, Routes, useNavigate, useParams } from 'react-router-dom';
import { api, refreshAll, useApi } from '../api';
import { Cam, CamMood } from '../Cam';
import { Bar, Empty, ErrorBox, Loading, ToastHost, toast } from '../ui';
import { addDays, fmtDate, greeting, todayStr } from '../util';
import { VoucherCard } from '../voucher/VoucherCard';
import { VoucherEditor } from '../voucher/VoucherEditor';
import { Design, VoucherInfo, fmtMoney, randomDesign, shapeOf } from '../voucher/design';
import { HusbandPay, PayChip, WeekStrip, dm, fmtDateTime, weekLabel } from '../voucher/parts';
import { useBadges } from './Vouchers';

const NAV = [
  ['/', '🏠', 'Hôm nay'],
  ['/tuan', '📅', 'Các tuần'],
  ['/phieu', '💌', 'Phiếu'],
  ['/cai-dat', '⚙️', 'Cài đặt'],
] as const;

async function uploadVoucherPhoto(f: File): Promise<string> {
  const fd = new FormData();
  fd.append('file', f);
  const r = await api.upload('/vouchers/photo', fd);
  return r.key;
}

// ---------------------------------------------------------------- khung chính của chồng
export function HusbandApp({ onLogout }: { onLogout: () => void }) {
  const badges = useBadges();
  // Tự làm mới mỗi 30 giây để thấy vợ vừa tick việc.
  useEffect(() => {
    const t = setInterval(refreshAll, 30000);
    return () => clearInterval(t);
  }, []);
  return (
    <>
      <div className="shell">
        <nav className="sidebar">
          <div className="brand"><Cam mood="happy" size={38} /> Cam & Trang</div>
          {NAV.map(([to, ico, label]) => (
            <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => 'nav-link' + (isActive ? ' active' : '')}>
              <span className="nav-ico">{ico}</span>
              {label}
              {to === '/tuan' && badges?.count > 0 && <span className="nav-badge">{badges.count}</span>}
            </NavLink>
          ))}
        </nav>
        <main className="main">
          <Routes>
            <Route path="/" element={<HusbandHome />} />
            <Route path="/tuan" element={<HusbandWeeks />} />
            <Route path="/phieu" element={<HusbandVouchers />} />
            <Route path="/phieu/viet/:weekStart" element={<WriteVoucher />} />
            <Route path="/phieu/:id" element={<HusbandVoucher />} />
            <Route path="/cai-dat" element={<HusbandSettings onLogout={onLogout} />} />
            <Route path="*" element={<HusbandHome />} />
          </Routes>
        </main>
      </div>
      <ToastHost />
    </>
  );
}

// ---------------------------------------------------------------- việc hôm nay của vợ (chỉ xem)
function HusbandHome() {
  const nav = useNavigate();
  const real = todayStr();
  const [date, setDate] = useState(real);
  const { data: day, error } = useApi<any>(`/days/${date}`, [date]);
  const { data: tasks } = useApi<any[]>(`/tasks?date=${date}`, [date]);
  const { data: habits } = useApi<any[]>(`/habits/today?date=${date}`, [date]);
  const { data: weeks } = useApi<any[]>('/vouchers/weeks');
  const badges = useBadges();
  const cur = weeks?.find((w) => w.isCurrent);
  const ev = day?.ev;
  const mood: CamMood = !day ? 'morning' : day.status === 'ticket' ? 'celebrate' : day.status === 'rest' ? 'sleepy' : day.status === 'missed' ? 'sad' : 'happy';

  return (
    <div className="stack">
      <div className="page-head">
        <h1>Việc của vợ · {fmtDate(date)}</h1>
        <div className="row">
          <button className="btn ghost sm" onClick={() => setDate(addDays(date, -1))}>‹</button>
          <button className="btn ghost sm" disabled={date >= real} onClick={() => setDate(addDays(date, 1))}>›</button>
          {date !== real && <button className="btn sm" onClick={() => setDate(real)}>Hôm nay</button>}
        </div>
      </div>
      <ErrorBox msg={error} />

      {badges?.toWrite?.map((w: any) => (
        <button key={w.weekStart} className="notice-bar" onClick={() => nav('/phieu/viet/' + w.weekStart)}>
          <span style={{ fontSize: '1.6rem' }}>💌</span>
          <span>Vợ đã đạt {w.ticketDays}/7 phiếu bé iu ngoan (tuần {dm(w.weekStart)})! Bấm để viết phiếu bé vợ ngoan nào →</span>
        </button>
      ))}
      {badges?.toSend?.map((w: any) => (
        <button key={w.id} className="notice-bar" onClick={() => nav('/phieu/' + w.id)}>
          <span style={{ fontSize: '1.6rem' }}>✏️</span>
          <span>Phiếu tuần {dm(w.weekStart)} còn là bản nháp, bấm để hoàn thiện và gửi cho vợ →</span>
        </button>
      ))}
      {badges?.toPay?.map((w: any) => (
        <button key={w.id} className="notice-bar" onClick={() => nav('/phieu/' + w.id)}>
          <span style={{ fontSize: '1.6rem' }}>💸</span>
          <span>Phiếu tuần {dm(w.weekStart)} đã gửi, chưa chuyển khoản thưởng cho vợ →</span>
        </button>
      ))}

      <div className="card hero">
        <Cam mood={mood} size={130} />
        <div className="grow">
          <h2>{greeting()}, chồng ơi! 🧡</h2>
          <p style={{ margin: '6px 0' }}>
            {!day ? 'Đang tải…' : day.status === 'ticket' ? <b>🎟️ Hôm nay vợ đã nhận phiếu bé iu ngoan rồi!</b> : day.status === 'rest' ? <b>🛌 Hôm nay vợ nghỉ.</b> : day.status === 'missed' ? <b>Hôm đó vợ chưa nhận được phiếu.</b> : <b>Vợ đang cố gắng, chưa đủ để nhận phiếu hôm nay.</b>}
          </p>
          {cur && <p className="muted small" style={{ margin: 0 }}>Tuần này vợ được <b>{cur.ticketDays}/{cur.minDays}</b> phiếu bé iu ngoan{cur.qualified ? ' – đã đạt rồi! 🎉' : '.'}</p>}
        </div>
      </div>

      {cur && (
        <div className="card">
          <h2>Tuần {weekLabel(cur.weekStart, cur.weekEnd)}</h2>
          <div style={{ marginTop: 10 }}><WeekStrip days={cur.days} /></div>
        </div>
      )}

      <div className="grid2">
        <div className="card">
          <h2>Tiến độ trong ngày</h2>
          <div style={{ marginTop: 8 }}>
            <Bar label="⭐ Việc chính" value={ev?.mainDone || 0} max={ev?.mainTotal || 0} />
            <Bar label="🌱 Thói quen" value={ev?.habitDone || 0} max={ev?.habitTotal || 0} />
            <Bar label="🐾 Việc phụ" value={ev?.subDone || 0} max={ev?.subTotal || 0} />
          </div>
          <h3 style={{ marginTop: 12 }}>🌱 Thói quen</h3>
          {habits && habits.length === 0 && <p className="muted small">Không có thói quen nào hôm nay.</p>}
          {habits?.map((h) => (
            <div key={h._id} className={'item ' + (h.done ? 'done' : '')}>
              <span>{h.done ? '✅' : '⬜'}</span>
              <span className="title grow">{h.name}</span>
            </div>
          ))}
        </div>
        <div className="card">
          <h2>📝 Việc của vợ</h2>
          {tasks && tasks.length === 0 && <Empty mood="remind">Hôm nay vợ chưa có việc nào.</Empty>}
          {tasks?.map((t) => (
            <div key={t._id} className={'item ' + (t.done ? 'done' : '')}>
              <span>{t.done ? '✅' : '⬜'}</span>
              <span className="time">{t.start ? `${t.start}${t.end ? '–' + t.end : ''}` : 'Chưa xếp giờ'}</span>
              <div className="grow">
                <span className="title">{t.title}</span>
                {t.note && <div className="task-note">📝 {t.note}</div>}
              </div>
              {t.excused && <span className="chip excused">🙏 Được bỏ qua</span>}
              <span className={'chip p-' + t.priority}>{t.priority === 'main' ? 'Chính' : 'Phụ'}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- các tuần
function HusbandWeeks() {
  const nav = useNavigate();
  const { data: weeks, loading, error } = useApi<any[]>('/vouchers/weeks');
  return (
    <div className="stack">
      <h1>📅 Các tuần của vợ</h1>
      <p className="muted" style={{ margin: 0 }}>Tuần nào vợ đạt từ 5/7 phiếu bé iu ngoan thì chồng viết 1 phiếu bé vợ ngoan + thưởng.</p>
      <ErrorBox msg={error} />
      {loading && <Loading />}
      {weeks?.filter((w) => w.isCurrent || w.ticketDays > 0 || w.voucher).map((w) => {
        const v = w.voucher;
        return (
          <div className="card" key={w.weekStart}>
            <div className="row spread">
              <h2>Tuần {weekLabel(w.weekStart, w.weekEnd)}{w.isCurrent ? ' (tuần này)' : ''}</h2>
              <span className={'chip ' + (w.qualified ? 'p-sub' : '')}>{w.ticketDays}/{w.minDays} phiếu</span>
            </div>
            <div style={{ margin: '10px 0' }}><WeekStrip days={w.days} /></div>
            <div className="row spread">
              <div>{v ? <PayChip v={v} /> : w.qualified ? <span className="pay-chip wait">🎉 Vợ đã đạt, chưa viết phiếu</span> : <span className="muted small">Chưa đủ {w.minDays}/7 phiếu{w.isCurrent ? ' (tuần còn đang chạy)' : ''}</span>}</div>
              {v ? (
                <button className="btn sm" onClick={() => nav('/phieu/' + v.id)}>{v.status === 'draft' ? 'Hoàn thiện & gửi' : v.pay.status === 'paid' ? 'Xem phiếu' : '💸 Chuyển khoản'}</button>
              ) : w.qualified ? (
                <button className="btn sm" onClick={() => nav('/phieu/viet/' + w.weekStart)}>✍️ Viết phiếu bé vợ ngoan</button>
              ) : null}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------- bộ sưu tập (chồng thấy cả bản nháp)
function HusbandVouchers() {
  const nav = useNavigate();
  const { data: list, loading, error } = useApi<any[]>('/vouchers');
  return (
    <div className="stack">
      <h1>💌 Phiếu bé vợ ngoan</h1>
      <ErrorBox msg={error} />
      {loading && <Loading />}
      {list && list.length === 0 && <div className="card"><Empty mood="cheer">Chưa có phiếu nào. Tuần nào vợ đạt 5/7 phiếu bé iu ngoan, bạn vào “Các tuần” để viết phiếu nhé!</Empty></div>}
      <div className="vc-grid">
        {list?.map((v) => (
          <button key={v.id} type="button" className="vc-tile" style={{ ['--asp' as any]: 100 / shapeOf(v.design?.shape).h }} onClick={() => nav('/phieu/' + v.id)}>
            <VoucherCard design={v.design} />
            <span className="vc-tile-label">Tuần {weekLabel(v.weekStart, v.weekEnd)}</span>
            <PayChip v={v} />
          </button>
        ))}
      </div>
    </div>
  );
}

const weekEndOf = (ws: string) => addDays(ws, 6);

// ---------------------------------------------------------------- viết phiếu mới
function WriteVoucher() {
  const { weekStart = '' } = useParams();
  const nav = useNavigate();
  const { data: weeks, loading } = useApi<any[]>('/vouchers/weeks');
  const { data: cfg } = useApi<any>('/vouchers/config');
  const [design, setDesign] = useState<Design | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const week = weeks?.find((w) => w.weekStart === weekStart);
  const info: VoucherInfo = { weekStart, weekEnd: weekEndOf(weekStart), amount: cfg?.amount || 100000, issuedOn: todayStr() };

  useEffect(() => {
    if (week?.voucher) nav('/phieu/' + week.voucher.id, { replace: true });
  }, [week?.voucher?.id]);

  useEffect(() => {
    if (week && cfg && !design && !week.voucher && week.qualified) setDesign(randomDesign(info));
    // eslint-disable-next-line
  }, [week, cfg]);

  if (loading || !weeks || !cfg) return <Loading />;
  if (!week) return <div className="stack"><ErrorBox msg="Không tìm thấy tuần này." /><button className="btn ghost" onClick={() => nav('/tuan')}>‹ Các tuần</button></div>;
  if (!week.qualified) {
    return (
      <div className="stack">
        <button className="btn ghost sm" onClick={() => nav('/tuan')}>‹ Các tuần</button>
        <div className="card"><Empty mood="cheer">Tuần này vợ mới được {week.ticketDays}/7 phiếu, cần ít nhất {week.minDays}/7 mới viết được phiếu bé vợ ngoan nhé.</Empty></div>
      </div>
    );
  }
  if (!design) return <Loading />;

  const save = async (send: boolean) => {
    setBusy(true);
    setErr('');
    try {
      const v = await api.post('/vouchers', { weekStart, design, send });
      refreshAll();
      toast(send ? 'Đã gửi phiếu cho vợ 💌' : 'Đã lưu bản nháp ✓');
      nav('/phieu/' + v.id, { replace: true });
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="stack">
      <div className="row"><button className="btn ghost sm" onClick={() => nav('/tuan')}>‹ Các tuần</button><h1>✍️ Viết phiếu · tuần {weekLabel(weekStart, info.weekEnd)}</h1></div>
      <p className="muted" style={{ margin: 0 }}>Vợ được <b>{week.ticketDays}/7</b> phiếu bé iu ngoan. Phiếu đã được trang trí ngẫu nhiên, bạn tha hồ chỉnh sửa, viết lời nhắn, thêm ảnh rồi gửi cho vợ nhé 💕</p>
      <ErrorBox msg={err} />
      <VoucherEditor value={design} onChange={setDesign} info={info} uploadPhoto={uploadVoucherPhoto} />
      <div className="vc-actions">
        <button className="btn ghost" disabled={busy} onClick={() => save(false)}>💾 Lưu nháp</button>
        <button className="btn" disabled={busy} onClick={() => confirm('Gửi phiếu này cho vợ? Vợ sẽ nhận được thông báo ngay.') && save(true)}>💌 Gửi cho vợ</button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- chi tiết một phiếu (chồng)
function HusbandVoucher() {
  const { id } = useParams();
  const nav = useNavigate();
  const { data: v, loading, error, setData } = useApi<any>(`/vouchers/${id}`, [id]);
  const [editing, setEditing] = useState(false);
  const [design, setDesign] = useState<Design | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  if (loading && !v) return <Loading />;
  if (!v) return <div className="stack"><button className="btn ghost sm" onClick={() => nav('/phieu')}>‹ Phiếu</button><ErrorBox msg={error || 'Không tìm thấy phiếu'} /></div>;
  const info: VoucherInfo = { weekStart: v.weekStart, weekEnd: v.weekEnd, amount: v.amount, issuedOn: todayStr() };
  const [, m, d] = v.weekStart.split('-');
  const memo = `Phieu be vo ngoan tuan ${d} ${m}`;

  const run = async (fn: () => Promise<any>, ok?: string) => {
    setBusy(true);
    setErr('');
    try {
      const r = await fn();
      if (r?.id) setData(r);
      refreshAll();
      if (ok) toast(ok);
      return r;
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  if (editing && design) {
    return (
      <div className="stack">
        <div className="row"><button className="btn ghost sm" onClick={() => setEditing(false)}>‹ Hủy sửa</button><h1>✏️ Sửa phiếu · tuần {weekLabel(v.weekStart, v.weekEnd)}</h1></div>
        <ErrorBox msg={err} />
        <VoucherEditor value={design} onChange={setDesign} info={info} uploadPhoto={uploadVoucherPhoto} />
        <div className="vc-actions">
          <button className="btn ghost" disabled={busy} onClick={() => setEditing(false)}>Hủy</button>
          <button className="btn" disabled={busy} onClick={async () => { const r = await run(() => api.put('/vouchers/' + v.id, { design }), 'Đã lưu phiếu ✓'); if (r) setEditing(false); }}>💾 Lưu thay đổi</button>
        </div>
      </div>
    );
  }

  return (
    <div className="stack">
      <div className="row"><button className="btn ghost sm" onClick={() => nav('/phieu')}>‹ Phiếu</button><h1>💌 Tuần {weekLabel(v.weekStart, v.weekEnd)}</h1></div>
      <ErrorBox msg={err} />
      <div className="vc-detail" style={{ ['--asp' as any]: 100 / shapeOf(v.design?.shape).h }}>
        <VoucherCard design={v.design} />
      </div>
      <div className="card">
        <div className="row spread">
          <PayChip v={v} />
          <span className="muted small">
            {v.status === 'sent' ? `Gửi lúc ${fmtDateTime(v.sentAt)} · ${v.seenAt ? 'vợ đã xem lúc ' + fmtDateTime(v.seenAt) : 'vợ chưa xem'}` : 'Chưa gửi cho vợ'}
          </span>
        </div>
        <div style={{ margin: '10px 0' }}><WeekStrip days={v.days} /></div>
        <div className="row">
          <button className="btn ghost sm" disabled={busy} onClick={() => { setDesign(JSON.parse(JSON.stringify(v.design))); setEditing(true); }}>✏️ Sửa phiếu</button>
          {v.status === 'draft' && (
            <>
              <button className="btn sm" disabled={busy} onClick={() => confirm('Gửi phiếu này cho vợ? Vợ sẽ nhận được thông báo ngay.') && run(() => api.post(`/vouchers/${v.id}/send`), 'Đã gửi phiếu cho vợ 💌')}>💌 Gửi cho vợ</button>
              <button className="btn danger sm" disabled={busy} onClick={async () => { if (confirm('Xóa bản nháp này?')) { const r = await run(async () => { await api.del('/vouchers/' + v.id); return { ok: true }; }); if (r) nav('/phieu'); } }}>🗑️ Xóa nháp</button>
            </>
          )}
        </div>
      </div>
      {v.status === 'sent' ? (
        <HusbandPay v={v} memo={memo} onChange={(nv) => { setData(nv); refreshAll(); }} />
      ) : (
        <div className="card"><p className="muted" style={{ margin: 0 }}>💸 Gửi phiếu cho vợ xong, mã QR chuyển khoản thưởng {fmtMoney(v.amount)} sẽ hiện ra ở đây.</p></div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- cài đặt của chồng
function HusbandSettings({ onLogout }: { onLogout: () => void }) {
  const { data: cfg, reload } = useApi<any>('/vouchers/config');
  const [amount, setAmount] = useState('');
  const [err, setErr] = useState('');
  useEffect(() => { if (cfg) setAmount(String(cfg.amount)); }, [cfg?.amount]);
  const save = async () => {
    setErr('');
    try { await api.put('/vouchers/config', { amount: +amount }); await reload(); toast('Đã lưu số tiền thưởng ✓'); } catch (e: any) { setErr(e.message); }
  };
  return (
    <div className="stack">
      <h1>⚙️ Cài đặt</h1>
      <ErrorBox msg={err} />
      <div className="card">
        <h2>💰 Tiền thưởng mỗi phiếu</h2>
        <p className="muted small">Áp dụng cho các phiếu viết mới từ giờ (phiếu đã viết giữ nguyên số tiền cũ).</p>
        <div className="add-row">
          <input type="number" min={1000} step={1000} value={amount} onChange={(e) => setAmount(e.target.value)} style={{ maxWidth: 180 }} />
          <button className="btn" onClick={save}>Lưu</button>
        </div>
        <p className="muted small" style={{ marginBottom: 0 }}>Hiện tại: {cfg ? fmtMoney(cfg.amount) : '…'}</p>
      </div>
      <div className="card">
        <h2>Tài khoản</h2>
        <p className="muted small">Bạn đang vào bằng tài khoản <b>chồng</b>: xem việc của vợ và viết phiếu bé vợ ngoan. Nhật ký và ghi chú riêng của vợ được giữ kín.</p>
        <button className="btn danger" onClick={onLogout}>Đăng xuất</button>
      </div>
    </div>
  );
}
