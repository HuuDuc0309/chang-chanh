import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { api, refreshAll, useApi } from './api';
import { Cam } from './Cam';
import { beep, notify, todayStr } from './util';

type Phase = 'idle' | 'work' | 'short' | 'long';

interface PomoSettings {
  workOptions: number[];
  work: number;
  short: number;
  long: number;
  cyclesBeforeLong: number;
  auto: boolean;
  roundsTarget: number;
}

interface State {
  phase: Phase;
  running: boolean;
  endsAt: number; // khi đang chạy
  remainingMs: number; // khi đang tạm dừng
  workMin: number;
  cycle: number; // số vòng làm việc đã xong trong bộ hiện tại
  roundsToday: number;
  roundsDate: string;
  taskId: string | null;
  taskTitle: string;
  needTask: boolean; // vừa xong việc giữa chừng, hỏi vòng sau làm việc nào
  finishedTarget: boolean;
}

const KEY = 'cam-pomo-v1';
const DEFAULT_SETTINGS: PomoSettings = { workOptions: [25, 30, 35, 40], work: 25, short: 5, long: 15, cyclesBeforeLong: 4, auto: true, roundsTarget: 0 };

const fresh = (): State => ({
  phase: 'idle',
  running: false,
  endsAt: 0,
  remainingMs: 0,
  workMin: 25,
  cycle: 0,
  roundsToday: 0,
  roundsDate: todayStr(),
  taskId: null,
  taskTitle: '',
  needTask: false,
  finishedTarget: false,
});

function load(): State {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (s && typeof s.phase === 'string') {
      const base = { ...fresh(), ...s };
      if (base.roundsDate !== todayStr()) {
        base.roundsDate = todayStr();
        base.roundsToday = 0;
      }
      return base;
    }
  } catch {
    /* bỏ qua */
  }
  return fresh();
}

const fmt = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
};

interface Ctx {
  state: State;
  remainingMs: number;
  settings: PomoSettings;
  start: (taskId: string | null, title: string, workMin?: number) => void;
  pause: () => void;
  resume: () => void;
  stop: () => void;
  skip: () => void;
  setWorkMin: (m: number) => void;
  pickTask: (taskId: string | null, title: string) => void;
  taskDone: (taskId: string) => void;
}

const PomoCtx = createContext<Ctx>(null as any);
export const usePomo = () => useContext(PomoCtx);

export function PomoProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<State>(load);
  const [now, setNow] = useState(Date.now());
  const { data: st } = useApi<any>('/settings');
  const settings: PomoSettings = useMemo(() => ({ ...DEFAULT_SETTINGS, ...(st?.pomodoro || {}) }), [st]);
  const stRef = useRef(settings);
  stRef.current = settings;
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(state));
  }, [state]);

  // Khi chưa chạy, lấy số phút mặc định từ cài đặt.
  useEffect(() => {
    if (stateRef.current.phase === 'idle') setState((s) => ({ ...s, workMin: settings.work }));
    // eslint-disable-next-line
  }, [settings.work]);

  const minutesOf = (p: Phase, workMin: number) => (p === 'work' ? workMin : p === 'short' ? stRef.current.short : stRef.current.long);

  const advance = useCallback(() => {
    const s = stateRef.current;
    const t = Date.now();
    const cfg = stRef.current;
    let next: State = { ...s };
    if (s.phase === 'work') {
      api.post('/pomodoro', { taskId: s.taskId, minutes: s.workMin, endedAt: new Date(s.endsAt).toISOString() }).then(refreshAll).catch(() => {});
      const date = todayStr();
      next.cycle = s.cycle + 1;
      next.roundsToday = (s.roundsDate === date ? s.roundsToday : 0) + 1;
      next.roundsDate = date;
      beep();
      notify('Cam báo: hết giờ tập trung!', 'Giỏi quá! Nghỉ một chút nhé 🐾');
      if (cfg.roundsTarget > 0 && next.roundsToday >= cfg.roundsTarget) {
        next = { ...next, phase: 'idle', running: false, cycle: 0, finishedTarget: true, endsAt: 0, remainingMs: 0 };
        setState(next);
        return;
      }
      next.phase = next.cycle % cfg.cyclesBeforeLong === 0 ? 'long' : 'short';
    } else {
      beep();
      notify('Cam báo: hết giờ nghỉ!', 'Mình quay lại làm việc nào 💪');
      next.phase = 'work';
    }
    const dur = minutesOf(next.phase, s.workMin) * 60000;
    const startAt = t - s.endsAt < 5000 ? s.endsAt : t;
    if (cfg.auto) {
      next.running = true;
      next.endsAt = startAt + dur;
      next.remainingMs = dur;
    } else {
      next.running = false;
      next.remainingMs = dur;
    }
    setState(next);
  }, []);

  useEffect(() => {
    const id = setInterval(() => {
      const t = Date.now();
      setNow(t);
      const s = stateRef.current;
      if (s.running && t >= s.endsAt) advance();
    }, 400);
    const vis = () => {
      const s = stateRef.current;
      if (s.running && Date.now() >= s.endsAt) advance();
    };
    document.addEventListener('visibilitychange', vis);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', vis);
    };
  }, [advance]);

  const remainingMs = state.running ? Math.max(0, state.endsAt - now) : state.remainingMs;

  useEffect(() => {
    document.title = state.phase !== 'idle' ? `${fmt(remainingMs)} · ${state.phase === 'work' ? 'Tập trung' : 'Nghỉ'} · Cam` : 'Cam và Trang';
  }, [remainingMs, state.phase]);

  const start = (taskId: string | null, title: string, workMin?: number) => {
    try {
      if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission();
    } catch {
      /* bỏ qua */
    }
    const m = workMin || stateRef.current.workMin || stRef.current.work;
    setState((s) => ({
      ...s,
      phase: 'work',
      running: true,
      workMin: m,
      endsAt: Date.now() + m * 60000,
      remainingMs: m * 60000,
      cycle: s.phase === 'idle' ? 0 : s.cycle,
      taskId,
      taskTitle: title,
      needTask: false,
      finishedTarget: false,
    }));
  };
  const pause = () => setState((s) => (s.running ? { ...s, running: false, remainingMs: Math.max(0, s.endsAt - Date.now()) } : s));
  const resume = () => setState((s) => (!s.running && s.phase !== 'idle' ? { ...s, running: true, endsAt: Date.now() + s.remainingMs, needTask: false } : s));
  const stop = () => setState((s) => ({ ...fresh(), workMin: s.workMin, roundsToday: s.roundsToday, roundsDate: s.roundsDate }));
  const skip = () => setState((s) => (s.phase === 'idle' ? s : { ...s, running: true, endsAt: Date.now() - 1 }));
  const setWorkMin = (m: number) => setState((s) => ({ ...s, workMin: m }));
  const pickTask = (taskId: string | null, title: string) =>
    setState((s) => ({ ...s, taskId, taskTitle: title, needTask: false, running: true, endsAt: Date.now() + s.remainingMs }));
  const taskDone = (taskId: string) =>
    setState((s) => {
      if (s.phase === 'work' && s.taskId === taskId && !s.needTask) {
        const rem = s.running ? Math.max(0, s.endsAt - Date.now()) : s.remainingMs;
        return { ...s, running: false, remainingMs: rem, needTask: true };
      }
      return s;
    });

  return (
    <PomoCtx.Provider value={{ state, remainingMs, settings, start, pause, resume, stop, skip, setWorkMin, pickTask, taskDone }}>
      {children}
    </PomoCtx.Provider>
  );
}

/** Thẻ đồng hồ đầy đủ (trang "Hôm nay"). */
export function PomodoroCard({ date }: { date: string }) {
  const p = usePomo();
  const { state, remainingMs, settings } = p;
  const { data: tasks } = useApi<any[]>(`/tasks?date=${date}`);
  const [sel, setSel] = useState('');
  const open = (tasks || []).filter((t) => !t.done);
  const isWork = state.phase === 'work';
  const isBreak = state.phase === 'short' || state.phase === 'long';
  const mood = state.phase === 'idle' ? 'morning' : isWork ? 'focus' : 'rest';
  const label = state.phase === 'idle' ? 'Sẵn sàng' : isWork ? 'Đang tập trung' : state.phase === 'long' ? 'Nghỉ dài' : 'Nghỉ ngắn';
  const setNo = (state.cycle % settings.cyclesBeforeLong) + (isWork ? 1 : 0) || settings.cyclesBeforeLong;

  useEffect(() => {
    if (!sel && open.length) setSel(open[0]._id);
    if (sel && !open.find((t) => t._id === sel)) setSel(open[0]?._id || '');
    // eslint-disable-next-line
  }, [tasks]);

  return (
    <div className={'card pomo ' + (isBreak ? 'break' : '')}>
      <div className="row spread">
        <h2>⏱️ Pomodoro</h2>
        {settings.roundsTarget > 0 && <span className="chip">Hôm nay {state.roundsToday}/{settings.roundsTarget} vòng</span>}
        {settings.roundsTarget === 0 && state.roundsToday > 0 && <span className="chip">Hôm nay {state.roundsToday} vòng</span>}
      </div>
      <div className="row" style={{ justifyContent: 'center' }}>
        <Cam mood={state.finishedTarget ? 'celebrate' : (mood as any)} size={110} />
        <div>
          <div className="pomo-phase">{label}{state.phase !== 'idle' && ` · vòng ${setNo}/${settings.cyclesBeforeLong}`}</div>
          <div className="pomo-time">{state.phase === 'idle' ? fmt(state.workMin * 60000) : fmt(remainingMs)}</div>
          {state.taskTitle && state.phase !== 'idle' && <div className="muted">Đang làm: {state.taskTitle}</div>}
        </div>
      </div>

      {state.finishedTarget && <div className="bubble" style={{ margin: '8px 0' }}>Đủ số vòng hôm nay rồi! Cam ăn mừng cùng bạn 🎉</div>}

      {state.needTask && (
        <div className="card" style={{ background: '#fff8ee', margin: '10px 0' }}>
          <b>Bạn xong việc này rồi! Vòng tiếp theo làm việc nào?</b>
          <div className="stack" style={{ marginTop: 8 }}>
            {open.map((t) => (
              <button key={t._id} className="btn ghost sm" style={{ display: 'block', width: '100%', textAlign: 'left' }} onClick={() => p.pickTask(t._id, t.title)}>
                {t.start ? t.start + ' · ' : ''}{t.title}
              </button>
            ))}
            <button className="btn ghost sm" style={{ display: 'block', width: '100%' }} onClick={() => p.pickTask(null, '')}>Không gắn việc nào</button>
            <button className="btn danger sm" style={{ display: 'block', width: '100%' }} onClick={p.stop}>Dừng đồng hồ</button>
          </div>
        </div>
      )}

      {state.phase === 'idle' && (
        <div className="stack">
          <div className="pills" style={{ justifyContent: 'center' }}>
            {settings.workOptions.map((m) => (
              <button key={m} className={'pill ' + (state.workMin === m ? 'on' : '')} onClick={() => p.setWorkMin(m)}>{m} phút</button>
            ))}
          </div>
          <select value={sel} onChange={(e) => setSel(e.target.value)}>
            {open.length === 0 && <option value="">(Không gắn việc nào)</option>}
            {open.map((t) => <option key={t._id} value={t._id}>{t.priority === 'main' ? '⭐ ' : ''}{t.title}</option>)}
          </select>
          <button className="btn" onClick={() => p.start(sel || null, open.find((t) => t._id === sel)?.title || '')}>▶ Bắt đầu</button>
        </div>
      )}

      {state.phase !== 'idle' && !state.needTask && (
        <div className="row" style={{ justifyContent: 'center', marginTop: 8 }}>
          {state.running ? <button className="btn orange" onClick={p.pause}>⏸ Tạm dừng</button> : <button className="btn" onClick={p.resume}>▶ Tiếp tục</button>}
          <button className="btn ghost" onClick={p.skip}>⏭ Bỏ qua</button>
          <button className="btn danger" onClick={p.stop}>⏹ Dừng</button>
        </div>
      )}
      <p className="muted small" style={{ marginBottom: 0 }}>
        {settings.auto ? 'Chế độ tự động: hết giờ tự chuyển làm việc ↔ nghỉ.' : 'Chế độ thủ công: hết giờ sẽ chờ bạn bấm tiếp tục.'}
      </p>
    </div>
  );
}

/** Nút nhỏ nổi hiện đồng hồ khi đang chạy ở trang khác. */
export function PomoChip() {
  const { state, remainingMs } = usePomo();
  const loc = useLocation();
  if (state.phase === 'idle' || loc.pathname === '/') return null;
  return (
    <Link to="/" className="pomo-chip">
      <Cam mood={state.phase === 'work' ? 'focus' : 'rest'} size={34} />
      {fmt(remainingMs)}
    </Link>
  );
}
