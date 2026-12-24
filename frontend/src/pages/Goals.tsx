import React, { useState } from 'react';
import { api, refreshAll, useApi } from '../api';
import { ErrorBox, Loading, Modal } from '../ui';
import { addDays, daysUntil, fmtDM, fmtShort, monthWeeks, todayStr, weekStartOf } from '../util';

type View =
  | { scope: 'year' }
  | { scope: 'month'; month: number }
  | { scope: 'week'; month: number; weekStart: string };

const SCOPE_NAME: Record<string, string> = { year: 'mục tiêu lớn của năm', month: 'mục tiêu tháng', week: 'mục tiêu tuần' };

function Countdown({ deadline }: { deadline?: string | null }) {
  if (!deadline) return null;
  const n = daysUntil(deadline);
  if (n > 0) return <span className="streak">⏳ còn {n} ngày (đến {fmtShort(deadline)})</span>;
  if (n === 0) return <span className="streak">⏳ hạn là hôm nay!</span>;
  return <span className="muted small">đã qua hạn {-n} ngày ({fmtShort(deadline)})</span>;
}

function GoalForm({ initial, scopeLabel, onClose, onSave }: any) {
  const [title, setTitle] = useState(initial?.title || '');
  const [deadline, setDeadline] = useState(initial?.deadline || '');
  const [note, setNote] = useState(initial?.note || '');
  return (
    <Modal title={initial ? 'Sửa mục tiêu' : 'Thêm ' + scopeLabel} onClose={onClose}>
      <p className="muted" style={{ marginTop: 0 }}>{scopeLabel}</p>
      <label className="field"><span>Tên mục tiêu</span><input type="text" value={title} onChange={(e) => setTitle(e.target.value)} autoFocus /></label>
      <label className="field"><span>Ngày hạn (không bắt buộc)</span><input type="date" value={deadline || ''} onChange={(e) => setDeadline(e.target.value)} /></label>
      <label className="field"><span>Ghi chú</span><textarea value={note} onChange={(e) => setNote(e.target.value)} style={{ minHeight: 70 }} /></label>
      <div className="row" style={{ justifyContent: 'flex-end' }}>
        <button className="btn ghost" onClick={onClose}>Hủy</button>
        <button className="btn" disabled={!title.trim()} onClick={() => onSave({ title, deadline: deadline || null, note })}>Lưu</button>
      </div>
    </Modal>
  );
}

/** Tổng số mục tiêu đã xong / tất cả, dùng cho thanh tiến độ trên các ô. */
function tally(list: any[]) {
  const done = list.filter((g) => g.done).length;
  return { done, total: list.length, pct: list.length ? Math.round((done / list.length) * 100) : 0 };
}

function Tile({ title, sub, goals, current, onClick }: { title: string; sub?: string; goals: any[]; current?: boolean; onClick: () => void }) {
  const t = tally(goals);
  return (
    <button className="goal-tile" onClick={onClick} style={current ? { borderColor: 'var(--orange)', background: '#fff8ee' } : undefined}>
      <div className="row spread" style={{ gap: 6 }}>
        <b>{title}</b>
        {current && <span className="chip goal">hiện tại</span>}
      </div>
      {sub && <div className="muted small">{sub}</div>}
      <div className="goal-tile-list">
        {goals.length === 0 && <span className="muted small">Bấm để thêm mục tiêu</span>}
        {goals.slice(0, 2).map((g) => <div key={g._id} className={'small ' + (g.done ? 'tile-done' : '')}>{g.done ? '✅' : '▫️'} {g.title}</div>)}
        {goals.length > 2 && <div className="muted small">… và {goals.length - 2} mục tiêu nữa</div>}
      </div>
      {goals.length > 0 && (
        <>
          <div className="progress" style={{ height: 8, marginTop: 6 }}><i style={{ width: t.pct + '%' }} /></div>
          <div className="muted small">{t.done}/{t.total} xong</div>
        </>
      )}
    </button>
  );
}

function GoalList({ goals, run, onEdit }: { goals: any[]; run: (fn: () => Promise<any>) => void; onEdit: (g: any) => void }) {
  if (goals.length === 0) return <p className="muted small">Chưa có mục tiêu nào ở đây.</p>;
  return (
    <>
      {goals.map((g) => (
        <div key={g._id} className={'item ' + (g.done ? 'done' : '')} style={{ alignItems: 'flex-start' }}>
          <div className="grow">
            <div className="title" style={{ fontWeight: 800 }}>{g.title}</div>
            <Countdown deadline={g.deadline} />
            {g.note && <div className="muted small" style={{ whiteSpace: 'pre-wrap' }}>{g.note}</div>}
            <div className="progress" style={{ height: 8, marginTop: 4 }}><i style={{ width: (g.progress ?? 0) + '%' }} /></div>
            <div className="muted small">{g.progress === null ? 'Gắn việc hằng ngày vào mục tiêu này để thấy tiến độ' : `${g.progress}% · ${g.tasksDone}/${g.tasksTotal} việc đã xong`}</div>
          </div>
          <button className="icon-btn" title="Ghim lên trang chủ (tối đa 3)" onClick={() => run(() => api.patch('/goals/' + g._id, { pinned: !g.pinned }))}>{g.pinned ? '📌' : '📍'}</button>
          <button className="icon-btn" title={g.done ? 'Bỏ đánh dấu hoàn thành' : 'Đánh dấu hoàn thành'} onClick={() => run(() => api.patch('/goals/' + g._id, { done: !g.done }))}>{g.done ? '↩️' : '✅'}</button>
          <button className="icon-btn" title="Sửa" onClick={() => onEdit(g)}>✏️</button>
          <button className="icon-btn" title="Xóa" onClick={() => confirm('Xóa mục tiêu này?') && run(() => api.del('/goals/' + g._id))}>🗑️</button>
        </div>
      ))}
    </>
  );
}

/** Các mục tiêu lớn hơn, hiện gọn để nhớ mình đang hướng tới điều gì. */
function Context({ label, goals }: { label: string; goals: any[] }) {
  if (goals.length === 0) return null;
  return (
    <div className="muted small" style={{ margin: '0 0 10px' }}>
      <b>{label}:</b> {goals.map((g) => (g.done ? '✅ ' : '') + g.title).join(' · ')}
    </div>
  );
}

export default function Goals() {
  const { data: goals, loading, error } = useApi<any[]>('/goals');
  const today = todayStr();
  const [year, setYear] = useState(Math.max(2027, +today.slice(0, 4)));
  const [view, setView] = useState<View>({ scope: 'year' });
  const [form, setForm] = useState<any>(null);
  const [err, setErr] = useState('');
  const run = async (fn: () => Promise<any>) => {
    setErr('');
    try { await fn(); refreshAll(); } catch (e: any) { setErr(e.message); }
  };

  const all = goals || [];
  const yearGoals = all.filter((g) => g.type === 'year' && g.year === year);
  const monthGoals = (m: number) => all.filter((g) => g.type === 'month' && g.year === year && g.month === m);
  const weekGoals = (ws: string) => all.filter((g) => g.type === 'week' && g.weekStart === ws);
  const thisMonth = today.startsWith(year + '-') ? +today.slice(5, 7) : 0;
  const thisWeek = weekStartOf(today);

  const go = (v: View) => { setView(v); window.scrollTo({ top: 0 }); };
  const changeYear = (y: number) => { setYear(y); setView({ scope: 'year' }); };

  // Nội dung đang xem
  let heading = '';
  let list: any[] = [];
  let payload: any = {};
  if (view.scope === 'year') {
    heading = `🎯 Mục tiêu lớn năm ${year}`;
    list = yearGoals;
    payload = { type: 'year', year };
  } else if (view.scope === 'month') {
    heading = `📅 Mục tiêu tháng ${view.month}/${year}`;
    list = monthGoals(view.month);
    payload = { type: 'month', year, month: view.month };
  } else {
    heading = `🗓️ Mục tiêu tuần ${fmtDM(view.weekStart)} – ${fmtDM(addDays(view.weekStart, 6))}`;
    list = weekGoals(view.weekStart);
    payload = { type: 'week', weekStart: view.weekStart };
  }

  const crumb = (label: string, onClick: () => void, active: boolean) => (
    <button key={label} className={'tab' + (active ? ' on' : '')} onClick={onClick}>{label}</button>
  );
  const weeksOfMonth = view.scope !== 'year' ? monthWeeks(year, view.month) : [];

  return (
    <div className="stack">
      <div className="page-head">
        <h1>Mục tiêu</h1>
        <div className="row">
          <button className="btn ghost sm" onClick={() => changeYear(year - 1)}>◀</button>
          <b style={{ fontSize: '1.2rem' }}>Năm {year}</b>
          <button className="btn ghost sm" onClick={() => changeYear(year + 1)}>▶</button>
        </div>
      </div>
      <ErrorBox msg={err || error} />
      {loading && <Loading />}

      <div className="tabs" style={{ marginBottom: 0 }}>
        {crumb(`🎯 Năm ${year}`, () => go({ scope: 'year' }), view.scope === 'year')}
        {view.scope !== 'year' && crumb(`📅 Tháng ${view.month}`, () => go({ scope: 'month', month: view.month }), view.scope === 'month')}
        {view.scope === 'week' && crumb(`🗓️ Tuần ${fmtDM(view.weekStart)}`, () => {}, true)}
      </div>

      {goals && (
        <div className="card">
          <div className="row spread">
            <h2>{heading}</h2>
            <button className="btn sm" onClick={() => setForm({ payload, label: SCOPE_NAME[payload.type] })}>+ Thêm mục tiêu</button>
          </div>
          {view.scope === 'month' && <Context label="Mục tiêu lớn của năm" goals={yearGoals} />}
          {view.scope === 'week' && <Context label={`Mục tiêu tháng ${view.month}`} goals={monthGoals(view.month)} />}
          <GoalList goals={list} run={run} onEdit={(g) => setForm({ edit: g, label: SCOPE_NAME[g.type] })} />
        </div>
      )}

      {goals && view.scope === 'year' && (
        <>
          <h2>📅 12 tháng của năm {year}</h2>
          <p className="muted small" style={{ margin: 0 }}>Bấm vào một tháng để đặt mục tiêu tháng và chọn từng tuần.</p>
          <div className="goal-tiles">
            {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
              <Tile key={m} title={`Tháng ${m}`} goals={monthGoals(m)} current={m === thisMonth} onClick={() => go({ scope: 'month', month: m })} />
            ))}
          </div>
        </>
      )}

      {goals && view.scope === 'month' && (
        <>
          <h2>🗓️ Các tuần trong tháng {view.month}</h2>
          <p className="muted small" style={{ margin: 0 }}>Bấm vào một tuần để đặt mục tiêu tuần (tuần chạy từ thứ Hai đến Chủ nhật).</p>
          <div className="goal-tiles">
            {weeksOfMonth.map((ws, i) => (
              <Tile key={ws} title={`Tuần ${i + 1}`} sub={`${fmtDM(ws)} – ${fmtDM(addDays(ws, 6))}`} goals={weekGoals(ws)} current={ws === thisWeek} onClick={() => go({ scope: 'week', month: view.month, weekStart: ws })} />
            ))}
          </div>
        </>
      )}

      {form && (
        <GoalForm
          initial={form.edit}
          scopeLabel={form.label}
          onClose={() => setForm(null)}
          onSave={(v: any) =>
            run(async () => {
              if (form.edit) await api.patch('/goals/' + form.edit._id, v);
              else await api.post('/goals', { ...v, ...form.payload });
              setForm(null);
            })
          }
        />
      )}
    </div>
  );
}
