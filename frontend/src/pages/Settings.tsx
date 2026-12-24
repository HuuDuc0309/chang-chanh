import React, { useEffect, useState } from 'react';
import { api, refreshAll, useApi } from '../api';
import { Cam } from '../Cam';
import { ErrorBox, Loading, TimePicker, toast } from '../ui';

export default function Settings({ onLogout }: { onLogout: () => void }) {
  const { data, error } = useApi<any>('/settings');
  const { data: mail } = useApi<any>('/mail/status');
  const [s, setS] = useState<any>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState('');

  useEffect(() => {
    if (data && !s) setS(JSON.parse(JSON.stringify(data)));
  }, [data]);

  if (!s) return error ? <ErrorBox msg={error} /> : <Loading />;
  const set = (path: string[], v: any) => {
    const n = JSON.parse(JSON.stringify(s));
    let o = n;
    for (let i = 0; i < path.length - 1; i++) o = o[path[i]];
    o[path[path.length - 1]] = v;
    setS(n);
  };

  const save = async () => {
    setErr('');
    try {
      const r = await api.put('/settings', s);
      setS(r);
      refreshAll();
      toast('Đã lưu cài đặt ✓');
    } catch (e: any) {
      setErr(e.message);
    }
  };

  const testMail = async (slot: string) => {
    setBusy(slot);
    setErr('');
    try {
      await save();
      await api.post('/mail/test', { slot });
      toast('Đã gửi thư thử, bạn kiểm tra hộp thư nhé 📬');
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="stack">
      <h1>Cài đặt</h1>
      <ErrorBox msg={err} />

      <div className="card">
        <h2>📬 Email nhắc nhở</h2>
        <label className="field"><span>Gửi đến địa chỉ</span><input type="email" value={s.email} onChange={(e) => set(['email'], e.target.value)} /></label>
        <label className="row" style={{ marginBottom: 10 }}>
          <input type="checkbox" checked={s.mailEnabled} onChange={(e) => set(['mailEnabled'], e.target.checked)} /> <b>Bật gửi thư tự động</b>
        </label>
        {mail?.problem && (
          <div className="card" style={{ background: '#fff0f0', borderColor: '#f4b3bd', marginBottom: 12 }}>
            <b>⚠️ Email chưa gửi được</b>
            <p style={{ margin: '4px 0 0' }}>{mail.problem}</p>
          </div>
        )}
        <div className="grid3">
          {([['morning', 'Buổi sáng'], ['noon', 'Buổi chiều'], ['evening', 'Buổi tối']] as const).map(([k, label]) => (
            <label key={k} className="field">
              <span>{label}</span>
              <TimePicker value={s.mailTimes[k]} onChange={(v) => v && set(['mailTimes', k], v)} />
              <button className="btn ghost sm" style={{ marginTop: 6 }} disabled={!!busy} onClick={() => testMail(k)}>{busy === k ? 'Đang gửi…' : 'Gửi thử'}</button>
            </label>
          ))}
        </div>
        {mail && mail.recent.length > 0 && (
          <div style={{ marginTop: 12 }}>
            <b className="small">Các lần gửi gần đây</b>
            {mail.recent.map((l: any) => (
              <div key={l.date + l.slot} className="small" style={{ marginTop: 4, color: l.ok ? 'inherit' : '#d6455d' }}>
                {l.ok ? '✅' : '❌'} {l.date.split('-').reverse().join('/')} · {({ morning: 'Sáng', noon: 'Chiều', evening: 'Tối' } as any)[l.slot]}
                {l.ok ? ' · đã gửi' : ` · chưa gửi được (đã thử ${l.attempts} lần)${l.error ? ': ' + l.error : ''}`}
              </div>
            ))}
          </div>
        )}
        {mail && !mail.problem && mail.recent.length === 0 && <p className="muted small">Chưa có thư tự động nào được gửi. Bạn bấm “Gửi thử” để kiểm tra nhé.</p>}
        <p className="muted small" style={{ marginBottom: 0 }}>Sáng: việc hôm nay · Chiều: việc chính chưa xong · Tối: hỏi thăm, nhắc viết nhật ký và báo phiếu.</p>
      </div>

      <div className="card">
        <h2>⏱️ Pomodoro</h2>
        <div className="grid3" style={{ marginTop: 8 }}>
          <label className="field"><span>Phút làm việc mặc định</span>
            <select value={s.pomodoro.work} onChange={(e) => set(['pomodoro', 'work'], +e.target.value)}>
              {s.pomodoro.workOptions.map((m: number) => <option key={m} value={m}>{m} phút</option>)}
            </select>
          </label>
          <label className="field"><span>Nghỉ ngắn (phút)</span><input type="number" min={1} value={s.pomodoro.short} onChange={(e) => set(['pomodoro', 'short'], +e.target.value)} /></label>
          <label className="field"><span>Nghỉ dài (phút)</span><input type="number" min={1} value={s.pomodoro.long} onChange={(e) => set(['pomodoro', 'long'], +e.target.value)} /></label>
          <label className="field"><span>Nghỉ dài sau mấy vòng</span><input type="number" min={2} max={10} value={s.pomodoro.cyclesBeforeLong} onChange={(e) => set(['pomodoro', 'cyclesBeforeLong'], +e.target.value)} /></label>
          <label className="field"><span>Số vòng mỗi ngày (0 = không giới hạn)</span><input type="number" min={0} value={s.pomodoro.roundsTarget} onChange={(e) => set(['pomodoro', 'roundsTarget'], +e.target.value)} /></label>
        </div>
        <label className="row"><input type="checkbox" checked={s.pomodoro.auto} onChange={(e) => set(['pomodoro', 'auto'], e.target.checked)} /> <b>Chế độ tự động</b> <span className="muted small">(hết giờ tự chuyển làm ↔ nghỉ)</span></label>
      </div>

      <button className="btn" onClick={save}>Lưu cài đặt</button>

      <Quotes />

      <div className="card">
        <h2>📱 Dùng như ứng dụng trên điện thoại</h2>
        <p className="muted" style={{ margin: '6px 0' }}>
          iPhone: mở web bằng Safari, bấm nút Chia sẻ rồi chọn “Thêm vào Màn hình chính”.<br />
          Android: mở bằng Chrome, bấm dấu ba chấm rồi chọn “Thêm vào Màn hình chính”.<br />
          Làm vậy thì thông báo của đồng hồ Pomodoro ổn định hơn.
        </p>
        <button className="btn danger" onClick={onLogout}>Đăng xuất</button>
      </div>
    </div>
  );
}

function Quotes() {
  const { data, reload } = useApi<any[]>('/quotes');
  const [kind, setKind] = useState<'quote' | 'cheer'>('quote');
  const [text, setText] = useState('');
  const [author, setAuthor] = useState('');
  const [err, setErr] = useState('');
  const list = (data || []).filter((q) => q.kind === kind);
  const run = async (fn: () => Promise<any>) => {
    setErr('');
    try { await fn(); await reload(); } catch (e: any) { setErr(e.message); }
  };
  return (
    <div className="card">
      <h2>💬 Chỉnh quote</h2>
      <p className="muted small">Quote hiện mỗi ngày trên trang chủ và trong email sáng, 7 ngày trong tuần là 7 câu khác nhau. Lời động viên hiện khi hôm đó chưa đạt.</p>
      <div className="tabs">
        <button className={'tab ' + (kind === 'quote' ? 'on' : '')} onClick={() => setKind('quote')}>Quote ({(data || []).filter((q) => q.kind === 'quote').length})</button>
        <button className={'tab ' + (kind === 'cheer' ? 'on' : '')} onClick={() => setKind('cheer')}>Lời động viên của Cam ({(data || []).filter((q) => q.kind === 'cheer').length})</button>
      </div>
      <ErrorBox msg={err} />
      <form className="add-row" onSubmit={(e) => { e.preventDefault(); if (!text.trim()) return; run(async () => { await api.post('/quotes', { kind, text, author }); setText(''); setAuthor(''); }); }}>
        <input type="text" placeholder="Thêm câu mới…" value={text} onChange={(e) => setText(e.target.value)} />
        {kind === 'quote' && <input type="text" placeholder="Tác giả (không bắt buộc)" value={author} onChange={(e) => setAuthor(e.target.value)} style={{ maxWidth: 200 }} />}
        <button className="btn">Thêm</button>
      </form>
      <div style={{ maxHeight: 360, overflowY: 'auto', marginTop: 8 }}>
        {list.map((q) => (
          <div key={q._id} className="item">
            <input
              type="text"
              defaultValue={q.text}
              style={{ border: 'none', background: 'transparent', padding: '4px 0', width: 'auto', flex: 1, minWidth: 0 }}
              onBlur={(e) => e.target.value.trim() && e.target.value !== q.text && run(() => api.patch('/quotes/' + q._id, { text: e.target.value }))}
            />
            {q.author && <span className="muted small">— {q.author}</span>}
            <button className="icon-btn" onClick={() => run(() => api.del('/quotes/' + q._id))}>🗑️</button>
          </div>
        ))}
      </div>
    </div>
  );
}
