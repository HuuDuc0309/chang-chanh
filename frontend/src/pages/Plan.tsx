import React, { useMemo, useRef, useState } from 'react';
import { api, refreshAll, useApi } from '../api';
import { Empty, ErrorBox, GoalOptions, Modal, TaskNoteFields, TimePicker } from '../ui';
import { addDays, fmtDate, hmToMin, minToHM, nowHM, todayStr } from '../util';

const START = 6 * 60; // 06:00
const END = 24 * 60;

interface Block { t: any; col: number; cols: number }

function layout(tasks: any[]): Block[] {
  const items = tasks
    .filter((t) => t.start && hmToMin(t.start) >= START)
    .map((t) => ({ t, s: hmToMin(t.start), e: Math.max(hmToMin(t.start) + 30, t.end ? hmToMin(t.end) : hmToMin(t.start) + 60) }))
    .sort((a, b) => a.s - b.s);
  const out: Block[] = [];
  let group: typeof items = [];
  let groupEnd = -1;
  const flush = () => {
    const colsEnd: number[] = [];
    const placed = group.map((it) => {
      let c = colsEnd.findIndex((end) => end <= it.s);
      if (c === -1) { c = colsEnd.length; colsEnd.push(it.e); } else colsEnd[c] = it.e;
      return { it, c };
    });
    placed.forEach((p) => out.push({ t: p.it.t, col: p.c, cols: colsEnd.length }));
    group = [];
  };
  for (const it of items) {
    if (group.length && it.s >= groupEnd) { flush(); groupEnd = -1; }
    group.push(it);
    groupEnd = Math.max(groupEnd, it.e);
  }
  if (group.length) flush();
  return out;
}

export default function Plan() {
  const real = todayStr();
  const [date, setDate] = useState(addDays(real, 1));
  const { data: tasks, error } = useApi<any[]>(`/tasks?date=${date}`, [date]);
  const { data: day } = useApi<any>(`/days/${date}`, [date]);
  const { data: habits } = useApi<any[]>(`/habits/today?date=${date}`, [date]);
  const { data: goals } = useApi<any[]>('/goals');
  const { data: subjects } = useApi<any[]>('/subjects');
  const [err, setErr] = useState('');
  const [edit, setEdit] = useState<any>(null);
  const [title, setTitle] = useState('');
  const [prio, setPrio] = useState('main');
  const drag = useRef<{ id: string; off: number } | null>(null);
  const [over, setOver] = useState(false);
  const bodyRef = useRef<HTMLDivElement>(null);
  const closed = !!day?.closed;

  const run = async (fn: () => Promise<any>) => {
    setErr('');
    try { await fn(); refreshAll(); } catch (e: any) { setErr(e.message); }
  };

  const unscheduled = (tasks || []).filter((t) => !t.start || hmToMin(t.start) < START);
  const blocks = useMemo(() => layout(tasks || []), [tasks]);
  const isToday = date === real;
  const nowMin = hmToMin(nowHM());

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setOver(false);
    const d = drag.current;
    if (!d || !bodyRef.current) return;
    const rect = bodyRef.current.getBoundingClientRect();
    let min = START + (e.clientY - rect.top) - d.off;
    min = Math.max(START, Math.min(END - 15, Math.round(min / 15) * 15));
    const t = (tasks || []).find((x) => x._id === d.id);
    if (!t) return;
    const dur = t.start && t.end ? hmToMin(t.end) - hmToMin(t.start) : 60;
    const endMin = Math.min(23 * 60 + 59, min + Math.max(15, dur));
    if (endMin <= min) return;
    run(() => api.patch('/tasks/' + d.id, { start: minToHM(min), end: minToHM(endMin) }));
    drag.current = null;
  };

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    run(async () => { await api.post('/tasks', { date, title, priority: prio }); setTitle(''); });
  };

  return (
    <div className="stack">
      <div className="page-head">
        <h1>Lên kế hoạch · {fmtDate(date)}</h1>
        <div className="row">
          <button className="btn ghost sm" onClick={() => setDate(addDays(date, -1))}>‹</button>
          <input type="date" value={date} min={real} onChange={(e) => e.target.value && setDate(e.target.value)} style={{ width: 'auto' }} />
          <button className="btn ghost sm" onClick={() => setDate(addDays(date, 1))}>›</button>
          {date !== addDays(real, 1) && <button className="btn sm" onClick={() => setDate(addDays(real, 1))}>Ngày mai</button>}
        </div>
      </div>
      <p className="muted" style={{ margin: 0 }}>Trên máy tính: kéo việc thả vào khung giờ. Trên điện thoại: bấm vào việc rồi chọn giờ bắt đầu và kết thúc.</p>
      <ErrorBox msg={err || error} />
      {closed && <div className="error">Ngày này đã chốt nên không sửa được nữa.</div>}

      <div className="plan">
        <div className="stack">
          <div className="card">
            <h2>Danh sách việc</h2>
            <form className="add-row" onSubmit={add}>
              <input type="text" placeholder="Thêm việc…" value={title} onChange={(e) => setTitle(e.target.value)} disabled={closed} />
              <select value={prio} onChange={(e) => setPrio(e.target.value)}>
                <option value="main">Chính</option>
                <option value="sub">Phụ</option>
              </select>
              <button className="btn" disabled={closed}>Thêm</button>
            </form>
            <h3 style={{ margin: '14px 0 4px' }}>Chưa xếp giờ ({unscheduled.length})</h3>
            {unscheduled.length === 0 && <Empty mood="happy">Tất cả việc đã có giờ rồi!</Empty>}
            {unscheduled.map((t) => (
              <div
                key={t._id}
                className="item drag-item"
                draggable={!closed}
                onDragStart={() => (drag.current = { id: t._id, off: 0 })}
                onClick={() => setEdit(t)}
              >
                <span className="title grow">{t.title}</span>
                <span className={'chip p-' + t.priority}>{t.priority === 'main' ? 'Chính' : 'Phụ'}</span>
                {t.start && <span className="muted small">{t.start}</span>}
              </div>
            ))}
          </div>
          {habits && habits.length > 0 && (
            <div className="card">
              <h3>🌱 Thói quen của ngày này</h3>
              <p className="muted small" style={{ margin: '4px 0 0' }}>{habits.map((h) => h.name).join(' · ')}</p>
            </div>
          )}
        </div>

        <div className="timeline">
          <div style={{ position: 'absolute', inset: 0 }}>
            {Array.from({ length: (END - START) / 60 }, (_, i) => (
              <div key={i} className="tl-hour"><span>{String(6 + i).padStart(2, '0')}:00</span></div>
            ))}
          </div>
          <div
            ref={bodyRef}
            className={'tl-body ' + (over ? 'tl-drop' : '')}
            style={{ height: ((END - START) / 60) * 60 }}
            onDragOver={(e) => { e.preventDefault(); setOver(true); }}
            onDragLeave={() => setOver(false)}
            onDrop={onDrop}
          >
            {isToday && nowMin >= START && <div className="now-line" style={{ top: nowMin - START }} />}
            {blocks.map(({ t, col, cols }) => {
              const s = hmToMin(t.start);
              const e = Math.max(s + 30, t.end ? hmToMin(t.end) : s + 60);
              return (
                <div
                  key={t._id}
                  className={'tl-block p-' + t.priority + (t.done ? ' done' : '')}
                  style={{ top: s - START, height: Math.min(e, END) - s, left: `calc(${(col / cols) * 100}% + 4px)`, width: `calc(${100 / cols}% - 8px)`, right: 'auto' }}
                  draggable={!closed}
                  onDragStart={(ev) => (drag.current = { id: t._id, off: ev.nativeEvent.offsetY })}
                  onClick={() => setEdit(t)}
                >
                  {t.start}{t.end ? '–' + t.end : ''} · {t.title}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {edit && (
        <EditTask
          task={edit}
          goals={goals || []}
          subjects={subjects || []}
          disabled={closed}
          err={err}
          onClose={() => { setErr(''); setEdit(null); }}
          onSave={(patch) => run(async () => { await api.patch('/tasks/' + edit._id, patch); setEdit(null); })}
          onDelete={() => run(async () => { await api.del('/tasks/' + edit._id); setEdit(null); })}
        />
      )}
    </div>
  );
}

function EditTask({ task, goals, subjects, disabled, err, onClose, onSave, onDelete }: any) {
  const [title, setTitle] = useState(task.title);
  const [prio, setPrio] = useState(task.priority);
  const [start, setStart] = useState(task.start || '');
  const [end, setEnd] = useState(task.end || '');
  const [goalId, setGoalId] = useState(task.goalId || '');
  const [subjectId, setSubjectId] = useState(task.subjectId || '');
  const [note, setNote] = useState<string>(task.note || '');
  const [excused, setExcused] = useState<boolean>(!!task.excused);
  const [localErr, setLocalErr] = useState('');

  const save = () => {
    if (!title.trim()) return setLocalErr('Bạn chưa nhập tên việc nhé.');
    if (end && !start) return setLocalErr('Bạn cần chọn giờ bắt đầu trước khi chọn giờ kết thúc nhé.');
    if (start && end && end <= start) return setLocalErr('Giờ kết thúc phải sau giờ bắt đầu nhé (ví dụ 09:15 → 12:00 trưa).');
    if (excused && !note.trim()) return setLocalErr('Bạn ghi lý do ở ô ghi chú để bỏ qua việc này nhé.');
    setLocalErr('');
    onSave({ title, priority: prio, start: start || null, end: start ? end || null : null, goalId: goalId || null, subjectId: subjectId || null, note, excused });
  };

  return (
    <Modal title="Sửa việc" onClose={onClose}>
      <ErrorBox msg={localErr || err} />
      <label className="field"><span>Tên việc</span><input type="text" value={title} onChange={(e) => setTitle(e.target.value)} /></label>
      <label className="field"><span>Mức quan trọng</span>
        <select value={prio} onChange={(e) => setPrio(e.target.value)}>
          <option value="main">⭐ Việc chính (bắt buộc để có phiếu)</option>
          <option value="sub">Việc phụ (thêm con dấu mèo)</option>
        </select>
      </label>
      <div className="grid2" style={{ gap: 10 }}>
        <label className="field"><span>Bắt đầu</span><TimePicker value={start} onChange={(v) => { setStart(v); setLocalErr(''); }} /></label>
        <label className="field"><span>Kết thúc</span><TimePicker value={end} onChange={(v) => { setEnd(v); setLocalErr(''); }} /></label>
      </div>
      <p className="muted small" style={{ margin: '-4px 0 10px' }}>Giờ theo kiểu 24 giờ: 12 giờ trưa là <b>12:00</b>, 6 giờ chiều là <b>18:00</b> nhé.</p>
      <label className="field"><span>Môn học</span>
        <select value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
          <option value="">(không)</option>
          {subjects.map((s: any) => <option key={s._id} value={s._id}>{s.name}</option>)}
        </select>
      </label>
      <label className="field"><span>Gắn vào mục tiêu</span>
        <select value={goalId} onChange={(e) => setGoalId(e.target.value)}>
          <GoalOptions goals={goals} date={task.date} selected={task.goalId} />
        </select>
      </label>
      <TaskNoteFields note={note} excused={excused} onNote={setNote} onExcused={setExcused} />
      <div className="row spread">
        <button className="btn danger sm" onClick={onDelete} disabled={disabled}>Xóa việc</button>
        <div className="row">
          {task.start && <button className="btn ghost sm" disabled={disabled} onClick={() => onSave({ start: null, end: null })}>Bỏ khỏi khung giờ</button>}
          <button className="btn" disabled={disabled} onClick={save}>Lưu</button>
        </div>
      </div>
    </Modal>
  );
}
