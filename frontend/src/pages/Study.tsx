import React, { useEffect, useRef, useState } from 'react';
import { api, refreshAll, useApi } from '../api';
import { Empty, ErrorBox, Loading, NoteView, toast } from '../ui';
import { fmtMinutes } from '../util';

export default function Study() {
  const { data: subjects, loading, error } = useApi<any[]>('/subjects');
  const { data: goals } = useApi<any[]>('/goals');
  const [sel, setSel] = useState<string>('');
  const [name, setName] = useState('');
  const [err, setErr] = useState('');
  const cur = (subjects || []).find((s) => s._id === sel) || null;

  useEffect(() => {
    if (!sel && subjects?.length) setSel(subjects[0]._id);
    if (sel && subjects && !subjects.find((s) => s._id === sel)) setSel(subjects[0]?._id || '');
  }, [subjects]);

  const run = async (fn: () => Promise<any>) => {
    setErr('');
    try { await fn(); refreshAll(); } catch (e: any) { setErr(e.message); }
  };

  return (
    <div className="stack">
      <h1>Học tập</h1>
      <ErrorBox msg={err || error} />
      <div className="grid2 study-grid">
        <div className="card">
          <h2>Môn / chủ đề</h2>
          <form className="add-row" onSubmit={(e) => { e.preventDefault(); if (!name.trim()) return; run(async () => { const s = await api.post('/subjects', { name }); setName(''); setSel(s._id); }); }}>
            <input type="text" placeholder="Ví dụ: Tiếng Anh" value={name} onChange={(e) => setName(e.target.value)} />
            <button className="btn">Thêm</button>
          </form>
          {loading && <Loading />}
          {subjects && subjects.length === 0 && <Empty mood="happy">Chưa có môn nào. Thêm môn đầu tiên nhé!</Empty>}
          <div style={{ marginTop: 8 }}>
            {subjects?.map((s) => (
              <div key={s._id} className="item" style={{ cursor: 'pointer', background: s._id === sel ? 'var(--pink-l)' : undefined, borderRadius: 12 }} onClick={() => setSel(s._id)}>
                <div className="grow">
                  <div className="title">{s.name}</div>
                  <div className="muted small">Tuần này {fmtMinutes(s.weekMinutes)} · Tổng {fmtMinutes(s.totalMinutes)}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
        {cur ? <SubjectPanel key={cur._id} s={cur} goals={goals || []} run={run} onDeleted={() => setSel('')} /> : <div className="card"><Empty mood="focus">Chọn một môn để xem ghi chú và giờ học.</Empty></div>}
      </div>
    </div>
  );
}

function SubjectPanel({ s, goals, run, onDeleted }: any) {
  const [name, setName] = useState(s.name);
  const [notes, setNotes] = useState(s.notes || '');
  const [saved, setSaved] = useState('');
  const [editing, setEditing] = useState(!s.notes);
  const ta = useRef<HTMLTextAreaElement>(null);
  const first = useRef(true);

  // Tự lưu ghi chú sau khi ngừng gõ 1 giây.
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    setSaved('Đang lưu…');
    const t = setTimeout(async () => {
      try { await api.patch('/subjects/' + s._id, { notes }); setSaved('Đã lưu ✓'); } catch (e: any) { setSaved('Chưa lưu được: ' + e.message); }
    }, 1000);
    return () => clearTimeout(t);
  }, [notes]);

  const insertImage = async (file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    try {
      const r = await api.upload('/files/upload', fd);
      const pos = ta.current?.selectionStart ?? notes.length;
      setNotes((n: string) => n.slice(0, pos) + `\n[[img:${r.key}]]\n` + n.slice(pos));
    } catch (e: any) {
      toast(e.message);
    }
  };

  return (
    <div className="card">
      <div className="row spread">
        <input type="text" value={name} onChange={(e) => setName(e.target.value)} onBlur={() => name.trim() && name !== s.name && run(() => api.patch('/subjects/' + s._id, { name }))} className="grow" style={{ fontWeight: 800, fontSize: '1.2rem', maxWidth: 320, minWidth: 0 }} />
        <button className="btn danger sm" onClick={() => confirm('Xóa môn này và ghi chú của nó?') && run(async () => { await api.del('/subjects/' + s._id); onDeleted(); })}>Xóa môn</button>
      </div>
      <div className="grid2" style={{ margin: '12px 0' }}>
        <div className="countdown"><b className="num">{fmtMinutes(s.weekMinutes)}</b>học tuần này</div>
        <div className="countdown"><b className="num">{fmtMinutes(s.totalMinutes)}</b>tổng cộng</div>
      </div>
      <label className="field"><span>Gắn với mục tiêu</span>
        <select value={s.goalId || ''} onChange={(e) => run(() => api.patch('/subjects/' + s._id, { goalId: e.target.value || null }))}>
          <option value="">(không)</option>
          {goals.map((g: any) => <option key={g._id} value={g._id}>{g.type === 'year' ? '🎯' : '📅'} {g.title}</option>)}
        </select>
      </label>
      <div className="row spread" style={{ marginBottom: 6 }}>
        <h3>📖 Ghi chú học</h3>
        <div className="row">
          <span className="muted small">{saved}</span>
          <button className="btn ghost sm" onClick={() => setEditing(!editing)}>{editing ? 'Xem' : 'Sửa'}</button>
        </div>
      </div>
      {editing ? (
        <>
          <textarea
            ref={ta}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Viết tự do như trong sổ tay… Bạn có thể dán ảnh (Ctrl+V) hoặc bấm “Chèn ảnh”."
            style={{ minHeight: 220 }}
            onPaste={(e) => {
              const f = Array.from(e.clipboardData.files).find((x) => x.type.startsWith('image/'));
              if (f) { e.preventDefault(); insertImage(f); }
            }}
          />
          <label className="btn ghost sm" style={{ display: 'inline-block', marginTop: 8, cursor: 'pointer' }}>
            🖼️ Chèn ảnh
            <input type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) insertImage(f); e.target.value = ''; }} />
          </label>
        </>
      ) : notes.trim() ? <NoteView text={notes} /> : <p className="muted">Chưa có ghi chú.</p>}
    </div>
  );
}
