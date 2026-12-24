import React, { useEffect, useRef, useState } from 'react';
import { api, refreshAll, useApi } from '../api';
import { Cam, CamMood } from '../Cam';
import { PomodoroCard, usePomo } from '../Pomo';
import { Bar, Empty, ErrorBox, Loading, Modal, TaskNoteFields, TicketPaper, TimePicker, toast } from '../ui';
import { addDays, daysUntil, fmtDate, fmtMinutes, greeting, todayStr } from '../util';

function TaskNoteModal({ task, onClose, onSave }: { task: any; onClose: () => void; onSave: (v: { note: string; excused: boolean }) => void }) {
  const [note, setNote] = useState<string>(task.note || '');
  const [excused, setExcused] = useState<boolean>(!!task.excused);
  return (
    <Modal title="Ghi chú cho việc" onClose={onClose}>
      <p style={{ marginTop: 0 }}><b>{task.title}</b></p>
      <TaskNoteFields note={note} excused={excused} onNote={setNote} onExcused={setExcused} />
      <div className="row" style={{ justifyContent: 'flex-end' }}>
        <button className="btn ghost" onClick={onClose}>Hủy</button>
        <button className="btn" disabled={excused && !note.trim()} onClick={() => onSave({ note, excused })}>Lưu</button>
      </div>
    </Modal>
  );
}

export default function Today() {
  const real = todayStr();
  const yesterday = addDays(real, -1);
  const [date, setDate] = useState(real);
  const pomo = usePomo();
  const { data: day, error: dayErr } = useApi<any>(`/days/${date}`, [date]);
  const { data: tasks, loading } = useApi<any[]>(`/tasks?date=${date}`, [date]);
  const { data: habits } = useApi<any[]>(`/habits/today?date=${date}`, [date]);
  const { data: home } = useApi<any>('/home');
  const { data: yday } = useApi<any>(`/days/${yesterday}`);
  const [err, setErr] = useState('');
  const [showTicket, setShowTicket] = useState(false);
  const [noteTask, setNoteTask] = useState<any>(null);
  const [justEarned, setJustEarned] = useState(false);
  const [dismissed, setDismissed] = useState(() => localStorage.getItem('cam-dismiss-' + yesterday) === '1');
  const prev = useRef<string | null>(null);

  // Phiếu hiện ngay khi vừa đủ điều kiện.
  useEffect(() => {
    if (!day) return;
    if (prev.current && prev.current !== 'ticket' && day.status === 'ticket') {
      setJustEarned(true);
      setShowTicket(true);
    }
    prev.current = day.status;
  }, [day?.status]);

  useEffect(() => {
    prev.current = null;
  }, [date]);

  const run = async (fn: () => Promise<any>) => {
    setErr('');
    try {
      await fn();
      refreshAll();
    } catch (e: any) {
      setErr(e.message);
    }
  };

  const toggleTask = (t: any) =>
    run(async () => {
      await api.patch('/tasks/' + t._id, { done: !t.done });
      if (!t.done) pomo.taskDone(t._id);
    });
  const toggleHabit = (h: any) => run(() => api.put(`/habits/${h._id}/log/${date}`, { done: !h.done }));
  const toggleRest = () => run(() => api.put(`/days/${date}/rest`, { rest: !day.rest }));

  const [title, setTitle] = useState('');
  const [prio, setPrio] = useState('main');
  const [start, setStart] = useState('');
  const addTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    run(async () => {
      await api.post('/tasks', { date, title, priority: prio, start: start || null });
      setTitle('');
      setStart('');
    });
  };

  const ev = day?.ev;
  const mood: CamMood = !day ? 'morning' : day.status === 'ticket' ? 'ticket' : day.status === 'rest' ? 'sleepy' : day.status === 'missed' ? 'sad' : 'morning';
  const isToday = date === real;
  const showMissed = isToday && yday?.status === 'missed' && !dismissed;

  return (
    <div className="stack">
      <div className="page-head">
        <h1>{isToday ? 'Hôm nay' : 'Hôm qua'} · {fmtDate(date)}</h1>
        {isToday && yday && !yday.closed && (
          <button className="btn ghost sm" onClick={() => setDate(yesterday)}>← Xem hôm qua (còn sửa đến 12h trưa)</button>
        )}
        {!isToday && <button className="btn ghost sm" onClick={() => setDate(real)}>Về hôm nay →</button>}
      </div>

      <ErrorBox msg={err || dayErr} />

      {showMissed && (
        <div className="card" style={{ background: '#fff6ee' }}>
          <div className="hero" style={{ background: 'none' }}>
            <Cam mood="cheer" size={120} />
            <div className="grow">
              <h2>Hôm qua chưa nhận được phiếu</h2>
              <p style={{ margin: '6px 0' }}>Cam nhắc nhẹ: hôm nay mình làm tốt hơn một chút nha.</p>
              {yday.quote && <p className="quote">“{yday.quote.text}” {yday.quote.author && <small>— {yday.quote.author}</small>}</p>}
              <p><b>{yday.cheer}</b></p>
              <button className="btn sm" onClick={() => { localStorage.setItem('cam-dismiss-' + yesterday, '1'); setDismissed(true); }}>Mai mình cố gắng hơn! 💪</button>
            </div>
          </div>
        </div>
      )}

      <div className="card hero">
        <div className="cam-wrap"><Cam mood={mood} size={150} /></div>
        <div className="grow">
          <div className="bubble">
            <div>{greeting()}, Trang ơi! 🧡</div>
            {home?.quote && (
              <div className="quote" style={{ marginTop: 6 }}>
                “{home.quote.text}” {home.quote.author && <small>— {home.quote.author}</small>}
              </div>
            )}
          </div>
          {day?.status === 'ticket' && (
            <div style={{ margin: '10px 0 0' }}>
              <p style={{ margin: '0 0 8px' }}><b>🎟️ Hôm nay bạn đã nhận phiếu bé iu ngoan!</b> {ev?.stamp && '🐾 Có thêm con dấu mèo vì xong cả việc phụ.'}</p>
              <button className="btn orange sm" onClick={() => { setJustEarned(false); setShowTicket(true); }}>🎟️ Xem phiếu hôm nay</button>
            </div>
          )}
          {day?.status === 'rest' && <p style={{ margin: '10px 0 0' }}><b>Hôm nay là ngày nghỉ.</b> Cam ngủ cùng bạn nhé.</p>}
        </div>
      </div>

      {home?.pinned?.length > 0 && (
        <div className="countdowns">
          {home.pinned.map((g: any) => {
            const n = g.deadline ? daysUntil(g.deadline) : null;
            return (
              <div key={g._id} className="countdown">
                <div className="small"><b>{g.title}</b></div>
                {n === null ? <span className="muted">chưa đặt hạn</span> : n >= 0 ? <><b className="num">{n}</b>ngày nữa</> : <><b className="num">{-n}</b>ngày đã qua hạn</>}
              </div>
            );
          })}
        </div>
      )}

      <div className="grid2">
        <div className="stack">
          <div className="card">
            <h2>Tiến độ hôm nay</h2>
            <div style={{ marginTop: 8 }}>
              <Bar label="⭐ Việc chính" value={ev?.mainDone || 0} max={ev?.mainTotal || 0} />
              <Bar label="🌱 Thói quen" value={ev?.habitDone || 0} max={ev?.habitTotal || 0} />
              <Bar label="🐾 Việc phụ (thêm)" value={ev?.subDone || 0} max={ev?.subTotal || 0} />
            </div>
            {ev?.excused > 0 && <p className="muted small" style={{ margin: '6px 0 0' }}>🙏 {ev.excused} việc được bỏ qua vì lý do chính đáng (không tính vào phiếu).</p>}
            <p className="muted small" style={{ marginBottom: 0 }}>
              Xong hết việc chính và thói quen là nhận phiếu bé iu ngoan. Ngày chốt lúc 12h trưa hôm sau.
            </p>
            {day && !day.closed && day.status !== 'ticket' && (
              <div className="row" style={{ marginTop: 10 }}>
                <button className="btn ghost sm" onClick={toggleRest}>{day.rest ? 'Bỏ ngày nghỉ' : '🛌 Hôm nay nghỉ'}</button>
                <span className="muted small">Đã dùng {day.restUsed}/{day.restLimit} ngày nghỉ tháng này</span>
              </div>
            )}
          </div>

          <div className="card">
            <h2>🌱 Thói quen tốt</h2>
            {habits && habits.length === 0 && <Empty mood="happy">Hôm nay không có thói quen nào. Thêm ở mục Thói quen nhé.</Empty>}
            {habits?.map((h) => (
              <label key={h._id} className={'item ' + (h.done ? 'done' : '')} style={{ cursor: 'pointer' }}>
                <input type="checkbox" checked={h.done} onChange={() => toggleHabit(h)} disabled={day?.closed} />
                <span className="title grow">{h.name}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="stack">
          <PomodoroCard date={date} />
        </div>
      </div>

      <div className="card">
        <h2>📝 Việc hôm nay</h2>
        {loading && <Loading />}
        {tasks && tasks.length === 0 && <Empty mood="remind">Chưa có việc nào. Tối hôm trước bạn lên kế hoạch ở trang “Ngày mai” nha.</Empty>}
        {tasks?.map((t) => (
          <div key={t._id} className={'item ' + (t.done ? 'done' : '')} style={t.excused ? { opacity: 0.8 } : undefined}>
            <input type="checkbox" checked={t.done} onChange={() => toggleTask(t)} disabled={day?.closed} />
            <span className="time">{t.start ? `${t.start}${t.end ? '–' + t.end : ''}` : 'Chưa xếp giờ'}</span>
            <div className="grow">
              <span className="title">{t.title}</span>
              {t.note && <div className="task-note">📝 {t.note}</div>}
            </div>
            {t.excused && <span className="chip excused" title="Có lý do chính đáng nên không bị tính vào phiếu">🙏 Được bỏ qua</span>}
            <span className={'chip p-' + t.priority}>{t.priority === 'main' ? 'Chính' : 'Phụ'}</span>
            {!day?.closed && <button className="icon-btn" title="Ghi chú / lý do bỏ qua" onClick={() => setNoteTask(t)}>📝</button>}
            {t.focusMinutes > 0 && <span className="muted small">⏱ {fmtMinutes(t.focusMinutes)}</span>}
            {!t.done && <button className="icon-btn" title="Bắt đầu Pomodoro cho việc này" onClick={() => { pomo.start(t._id, t.title); toast('Cam bắt đầu tính giờ cho bạn nè!'); }}>▶️</button>}
            {!day?.closed && <button className="icon-btn" title="Xóa" onClick={() => run(() => api.del('/tasks/' + t._id))}>🗑️</button>}
          </div>
        ))}
        {!day?.closed && (
          <form className="add-row" onSubmit={addTask}>
            <input type="text" placeholder="Thêm việc mới…" value={title} onChange={(e) => setTitle(e.target.value)} />
            <select value={prio} onChange={(e) => setPrio(e.target.value)}>
              <option value="main">Chính</option>
              <option value="sub">Phụ</option>
            </select>
            <TimePicker value={start} onChange={setStart} />
            <button className="btn">Thêm</button>
          </form>
        )}
      </div>

      {noteTask && (
        <TaskNoteModal
          task={noteTask}
          onClose={() => setNoteTask(null)}
          onSave={(v) => run(async () => { await api.patch('/tasks/' + noteTask._id, v); setNoteTask(null); })}
        />
      )}

      {showTicket && (
        <Modal onClose={() => setShowTicket(false)}>
          <div className="center ticket-modal">
            <h2 style={{ color: 'var(--pink-d)' }}>{justEarned ? '🎉 Bạn nhận được phiếu rồi!' : '🎟️ Phiếu bé iu ngoan hôm nay'}</h2>
            <div className="ticket-pop"><TicketPaper date={date} stamp={ev?.stamp} big /></div>
            <p style={{ margin: '10px 0 12px' }}>
              {justEarned ? 'Hôm nay bạn đã làm xong tất cả việc chính và thói quen. Cam tự hào về bạn lắm! 🧡' : 'Cứ làm xong hết việc chính và thói quen là mỗi ngày bạn lại có thêm một phiếu xinh như thế này nè.'}
            </p>
            <button className="btn" onClick={() => setShowTicket(false)}>Meo! Cảm ơn Cam 🧡</button>
          </div>
        </Modal>
      )}
    </div>
  );
}
