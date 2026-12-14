import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api, photoUrl, refreshAll, useApi } from '../api';
import { Cam, CamMood, MOOD_LABEL } from '../Cam';
import { Empty, ErrorBox, Loading, MonthNav, toast } from '../ui';
import { DOW_SHORT, addDays, daysInMonth, dowOf, fmtDate, fmtMinutes, monthOf, todayStr } from '../util';

const MOODS: CamMood[] = ['happy', 'excited', 'silly', 'sleepy', 'tired', 'sad', 'cry'];

export default function Diary() {
  const { date } = useParams();
  return date ? <Editor date={date} /> : <Browse />;
}

function Browse() {
  const nav = useNavigate();
  const today = todayStr();
  const [ym, setYm] = useState(monthOf(today));
  const [tab, setTab] = useState<'cal' | 'album'>('cal');
  const { data: entries, error } = useApi<any[]>(`/diary?month=${ym}`, [ym]);
  const { data: album } = useApi<any[]>(tab === 'album' ? '/diary/album' : null, [tab]);
  const [big, setBig] = useState('');
  const map = new Map((entries || []).map((e) => [e.date, e]));
  const lead = (dowOf(`${ym}-01`) + 6) % 7; // thứ Hai đầu tuần
  const n = daysInMonth(ym);

  return (
    <div className="stack">
      <div className="page-head">
        <h1>📔 Nhật ký của Trang</h1>
        <button className="btn" onClick={() => nav('/nhat-ky/' + today)}>Viết hôm nay</button>
      </div>
      <ErrorBox msg={error} />
      <div className="tabs">
        <button className={'tab ' + (tab === 'cal' ? 'on' : '')} onClick={() => setTab('cal')}>Lịch tháng</button>
        <button className={'tab ' + (tab === 'album' ? 'on' : '')} onClick={() => setTab('album')}>Album ảnh</button>
      </div>
      {tab === 'cal' && (
        <div className="card">
          <div style={{ marginBottom: 10 }}><MonthNav ym={ym} onChange={setYm} /></div>
          <div className="cal">
            {[1, 2, 3, 4, 5, 6, 0].map((d) => <div key={d} className="cal-h">{DOW_SHORT[d]}</div>)}
            {Array.from({ length: lead }, (_, i) => <div key={'e' + i} className="cal-d empty-d" />)}
            {Array.from({ length: n }, (_, i) => {
              const d = `${ym}-${String(i + 1).padStart(2, '0')}`;
              const e = map.get(d);
              const future = d > today;
              return (
                <div
                  key={d}
                  className={'cal-d ' + (d === today ? 'today ' : '') + (future ? 'future' : '')}
                  style={e?.cover ? { backgroundImage: `url(${photoUrl(e.cover)})` } : undefined}
                  onClick={() => !future && nav('/nhat-ky/' + d)}
                >
                  <span className="num">{i + 1}</span>
                  {e && !e.cover && <span className="mood"><Cam mood={e.mood} size={34} /></span>}
                  {e && e.cover && <span className="mood" style={{ background: 'rgba(255,255,255,.8)', borderRadius: 10 }}><Cam mood={e.mood} size={22} /></span>}
                </div>
              );
            })}
          </div>
        </div>
      )}
      {tab === 'album' && (
        <div className="card">
          {!album && <Loading />}
          {album && album.length === 0 && <Empty mood="happy">Chưa có ảnh nào. Up ảnh khi viết nhật ký nhé!</Empty>}
          <div className="photo-grid">
            {album?.map((p) => (
              <div key={p.key} className="photo">
                <img src={photoUrl(p.key)} alt={p.caption} loading="lazy" onClick={() => setBig(photoUrl(p.key))} />
                <div className="small" style={{ padding: '4px 8px' }}><b>{p.date.split('-').reverse().join('/')}</b> {p.caption}</div>
              </div>
            ))}
          </div>
        </div>
      )}
      {big && <div className="lightbox" onClick={() => setBig('')}><img src={big} alt="" /></div>}
    </div>
  );
}

function Editor({ date }: { date: string }) {
  const nav = useNavigate();
  const today = todayStr();
  const { data, error, reload } = useApi<any>(`/diary/${date}`, [date]);
  const [mood, setMood] = useState<CamMood>('happy');
  const [content, setContent] = useState('');
  const [photos, setPhotos] = useState<any[]>([]);
  const [remark, setRemark] = useState('');
  const [saved, setSaved] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [big, setBig] = useState('');
  const ready = useRef(false);

  useEffect(() => {
    ready.current = false;
  }, [date]);

  useEffect(() => {
    if (!data || data.date !== date) return;
    if (!ready.current) {
      setMood(data.mood);
      setContent(data.content);
      setPhotos(data.photos);
      setRemark(data.remark);
      setSaved('');
      setTimeout(() => (ready.current = true), 0);
    }
  }, [data, date]);

  // Tự lưu nhật ký.
  useEffect(() => {
    if (!ready.current) return;
    setSaved('Đang lưu…');
    const t = setTimeout(async () => {
      try { await api.put('/diary/' + date, { mood, content }); setSaved('Đã lưu ✓'); } catch (e: any) { setSaved('Chưa lưu được: ' + e.message); }
    }, 800);
    return () => clearTimeout(t);
  }, [mood, content]);

  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    setErr('');
    try {
      const added: any[] = [];
      for (const f of Array.from(files)) {
        const fd = new FormData();
        fd.append('file', f);
        added.push(await api.upload(`/diary/${date}/photos`, fd));
      }
      setPhotos((p) => [...p, ...added]);
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  const askCam = async () => {
    setBusy(true);
    setErr('');
    try {
      await api.put('/diary/' + date, { mood, content });
      const r = await api.post('/ai/diary-remark', { date });
      setRemark(r.reply);
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  const sm = data?.summary;
  const ev = sm?.ev;

  return (
    <div className="stack">
      <div className="page-head">
        <div className="row">
          <button className="btn ghost sm" onClick={() => nav('/nhat-ky')}>‹ Lịch</button>
          <h1>{fmtDate(date, true)}</h1>
        </div>
        <div className="row">
          <button className="btn ghost sm" onClick={() => nav('/nhat-ky/' + addDays(date, -1))}>‹</button>
          <button className="btn ghost sm" disabled={date >= today} onClick={() => nav('/nhat-ky/' + addDays(date, 1))}>›</button>
        </div>
      </div>
      <ErrorBox msg={err || error} />

      <div className="card">
        <h3>Hôm nay bạn thấy thế nào?</h3>
        <div className="mood-pick" style={{ marginTop: 8 }}>
          {MOODS.map((m) => (
            <button key={m} className={'mood-opt ' + (mood === m ? 'on' : '')} onClick={() => setMood(m)}>
              <Cam mood={m} size={58} />
              <div>{MOOD_LABEL[m]}</div>
            </button>
          ))}
        </div>
      </div>

      <div className="card">
        <div className="row spread" style={{ marginBottom: 6 }}>
          <h3>Viết vài dòng nhé</h3>
          <span className="muted small">{saved}</span>
        </div>
        <textarea className="hand" value={content} onChange={(e) => setContent(e.target.value)} placeholder="Hôm nay của Trang thế nào? Viết tự do như trong sổ nhật ký…" style={{ minHeight: 220 }} />
      </div>

      <div className="card">
        <div className="row spread" style={{ marginBottom: 8 }}>
          <h3>🖼️ Ảnh trong ngày</h3>
          <label className="btn sm" style={{ cursor: 'pointer' }}>
            {busy ? 'Đang xử lý…' : '+ Thêm ảnh'}
            <input type="file" accept="image/*" multiple hidden onChange={(e) => { upload(e.target.files); e.target.value = ''; }} />
          </label>
        </div>
        {photos.length === 0 && <p className="muted">Chưa có ảnh nào.</p>}
        <div className="photo-grid">
          {photos.map((p) => (
            <div key={p.key} className="photo">
              <img src={photoUrl(p.key)} alt={p.caption} loading="lazy" onClick={() => setBig(photoUrl(p.key))} />
              <input
                type="text"
                placeholder="Chú thích…"
                defaultValue={p.caption}
                onBlur={(e) => e.target.value !== p.caption && api.patch(`/diary/${date}/photos`, { key: p.key, caption: e.target.value }).then(() => setPhotos((ps) => ps.map((x) => (x.key === p.key ? { ...x, caption: e.target.value } : x)))).catch((x) => setErr(x.message))}
              />
              <button className="btn danger sm" style={{ width: '100%', borderRadius: 0, border: 'none' }} onClick={() => confirm('Xóa ảnh này?') && api.del(`/diary/${date}/photos?key=${encodeURIComponent(p.key)}`).then(() => setPhotos((ps) => ps.filter((x) => x.key !== p.key))).catch((x) => setErr(x.message))}>Xóa ảnh</button>
            </div>
          ))}
        </div>
      </div>

      <div className="card">
        <h3>📊 Tóm tắt ngày</h3>
        {ev ? (
          <p style={{ margin: '6px 0' }}>
            Việc chính {ev.mainDone}/{ev.mainTotal} · Việc phụ {ev.subDone}/{ev.subTotal} · Thói quen {ev.habitDone}/{ev.habitTotal} · Tập trung {fmtMinutes(sm.focusMinutes)}
            <br />
            {sm.status === 'ticket' ? '🎟️ Đã nhận phiếu bé iu ngoan' : sm.status === 'rest' ? '🛌 Ngày nghỉ' : sm.status === 'missed' ? 'Hôm đó chưa nhận phiếu' : 'Chưa có phiếu'}
            {ev.stamp && ' · 🐾 có con dấu mèo'}
          </p>
        ) : <p className="muted">Chưa có dữ liệu.</p>}
        {sm?.doneTasks?.length > 0 && <p className="muted small">Đã làm: {sm.doneTasks.join(', ')}</p>}
      </div>

      <div className="card hero">
        <Cam mood="cheer" size={110} />
        <div className="grow">
          <h3>Cam nhận xét ngày hôm nay</h3>
          {remark ? <div className="bubble" style={{ margin: '8px 0', whiteSpace: 'pre-wrap' }}>{remark}</div> : <p className="muted">Cam có thể đọc nhật ký và nhận xét dễ thương cho bạn.</p>}
          <button className="btn orange sm" onClick={askCam} disabled={busy}>{remark ? 'Hỏi Cam lại' : 'Hỏi Cam'}</button>
        </div>
      </div>
      {big && <div className="lightbox" onClick={() => setBig('')}><img src={big} alt="" /></div>}
    </div>
  );
}
