import React, { useEffect, useState } from 'react';
import { BrowserRouter, NavLink, Route, Routes } from 'react-router-dom';
import { api } from './api';
import { Cam } from './Cam';
import { ChatCam } from './Chat';
import { PomoChip, PomoProvider } from './Pomo';
import { ToastHost } from './ui';
import Diary from './pages/Diary';
import Goals from './pages/Goals';
import Habits from './pages/Habits';
import { HusbandApp } from './pages/Husband';
import Plan from './pages/Plan';
import Settings from './pages/Settings';
import Study from './pages/Study';
import Tickets from './pages/Tickets';
import Today from './pages/Today';
import Vouchers, { VoucherDetail, VoucherNotifier, useBadges } from './pages/Vouchers';

type Role = 'wife' | 'husband';

const NAV = [
  ['/', '🏠', 'Hôm nay'],
  ['/ngay-mai', '🗓️', 'Ngày mai'],
  ['/muc-tieu', '🎯', 'Mục tiêu'],
  ['/hoc-tap', '📚', 'Học tập'],
  ['/thoi-quen', '🌱', 'Thói quen'],
  ['/nhat-ky', '📔', 'Nhật ký'],
  ['/phieu', '🎟️', 'Phiếu'],
  ['/phieu-vo', '💌', 'Phiếu vợ'],
  ['/cai-dat', '⚙️', 'Cài đặt'],
] as const;

function Login({ onOk }: { onOk: (role: Role) => void }) {
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr('');
    try {
      const r = await api.post('/auth/login', { password: pw });
      onOk(r?.role === 'husband' ? 'husband' : 'wife');
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="login">
      <form className="card" onSubmit={submit}>
        <Cam mood="morning" size={170} />
        <h1>Cam đang chờ bạn</h1>
        <p className="muted">Nhập mật khẩu để vào nhé 🐾</p>
        <input type="password" placeholder="Mật khẩu" value={pw} onChange={(e) => setPw(e.target.value)} autoFocus style={{ margin: '8px 0' }} />
        {err && <div className="error">{err}</div>}
        <button className="btn" style={{ width: '100%' }} disabled={busy || !pw}>Vào thôi</button>
      </form>
    </div>
  );
}

/** Khung giao diện của vợ (nằm trong Router để dùng được menu và thông báo). */
function WifeShell({ onLogout }: { onLogout: () => void }) {
  const badges = useBadges();
  return (
    <>
      <div className="shell">
        <nav className="sidebar">
          <div className="brand"><Cam mood="happy" size={38} /> Cam & Trang</div>
          {NAV.map(([to, ico, label]) => (
            <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => 'nav-link' + (isActive ? ' active' : '')}>
              <span className="nav-ico">{ico}</span>
              {label}
              {to === '/phieu-vo' && badges?.count > 0 && <span className="nav-badge">{badges.count}</span>}
            </NavLink>
          ))}
        </nav>
        <main className="main">
          <Routes>
            <Route path="/" element={<Today />} />
            <Route path="/ngay-mai" element={<Plan />} />
            <Route path="/muc-tieu" element={<Goals />} />
            <Route path="/hoc-tap" element={<Study />} />
            <Route path="/thoi-quen" element={<Habits />} />
            <Route path="/nhat-ky" element={<Diary />} />
            <Route path="/nhat-ky/:date" element={<Diary />} />
            <Route path="/phieu" element={<Tickets />} />
            <Route path="/phieu-vo" element={<Vouchers />} />
            <Route path="/phieu-vo/:id" element={<VoucherDetail />} />
            <Route path="/cai-dat" element={<Settings onLogout={onLogout} />} />
            <Route path="*" element={<Today />} />
          </Routes>
        </main>
      </div>
      <PomoChip />
      <ChatCam />
      <VoucherNotifier />
      <ToastHost />
    </>
  );
}

export default function App() {
  const [auth, setAuth] = useState<'loading' | 'out' | Role>('loading');

  useEffect(() => {
    api
      .get('/auth/me')
      .then((r) => setAuth(r?.role === 'husband' ? 'husband' : 'wife'))
      .catch(() => setAuth('out'));
    const h = () => setAuth('out');
    window.addEventListener('cam-unauth', h);
    return () => window.removeEventListener('cam-unauth', h);
  }, []);

  const logout = async () => {
    await api.post('/auth/logout').catch(() => {});
    setAuth('out');
  };

  if (auth === 'loading') return <div className="login"><Cam mood="sleepy" size={120} /></div>;
  if (auth === 'out') return <Login onOk={setAuth} />;

  if (auth === 'husband') {
    return (
      <BrowserRouter>
        <HusbandApp onLogout={logout} />
      </BrowserRouter>
    );
  }

  return (
    <BrowserRouter>
      <PomoProvider>
        <WifeShell onLogout={logout} />
      </PomoProvider>
    </BrowserRouter>
  );
}
