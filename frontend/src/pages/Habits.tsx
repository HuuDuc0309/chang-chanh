import React, { useState } from 'react';
import { api, refreshAll, useApi } from '../api';
import { Empty, ErrorBox, Loading, Modal, MonthNav } from '../ui';
import { DOW_SHORT, addDays, daysInMonth, dowOf, monthOf, todayStr } from '../util';

const ORDER = [1, 2, 3, 4, 5, 6, 0]; // T2 → CN

function DayPills({ value, onChange }: { value: number[]; onChange: (v: number[]) => void }) {
  return (
    <div className="pills">
      {ORDER.map((d) => (
        <button
          type="button"
          key={d}
          className={'pill ' + (value.includes(d) ? 'on' : '')}
          onClick={() => onChange(value.includes(d) ? value.filter((x) => x !== d) : [...value, d])}
        >
          {DOW_SHORT[d]}
        </button>
      ))}
    </div>
  );
}

export default function Habits() {
  const [ym, setYm] = useState(monthOf(todayStr()));
  const { data: list, loading, error } = useApi<any[]>('/habits');
  const { data: month } = useApi<any>(`/habits/month/${ym}`, [ym]);
  const [name, setName] = useState('');
  const [days, setDays] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);
  const [edit, setEdit] = useState<any>(null);
  const [err, setErr] = useState('');
  const today = todayStr();

  const run = async (fn: () => Promise<any>) => {
    setErr('');
    try { await fn(); refreshAll(); } catch (e: any) { setErr(e.message); }
  };

  const logs = new Set((month?.logs || []).map((l: any) => l.habitId + '|' + l.date));
  const n = daysInMonth(ym);

  return (
    <div className="stack">
      <h1>Thói quen tốt</h1>
      <ErrorBox msg={err || error} />
      <div className="card">
        <h2>Thêm thói quen</h2>
        <form onSubmit={(e) => { e.preventDefault(); if (!name.trim()) return; run(async () => { await api.post('/habits', { name, days }); setName(''); }); }}>
          <input type="text" placeholder="Ví dụ: Uống đủ nước, ngủ trước 12h, đọc sách 15 phút…" value={name} onChange={(e) => setName(e.target.value)} style={{ marginBottom: 8 }} />
          <div className="row spread">
            <DayPills value={days} onChange={setDays} />
            <button className="btn" disabled={!days.length}>Thêm</button>
          </div>
        </form>
        <p className="muted small" style={{ marginBottom: 0 }}>Thói quen phải làm xong hằng ngày thì mới được phiếu bé iu ngoan. Bạn chọn những ngày trong tuần có thói quen đó.</p>
      </div>

      <div className="card">
        <h2>Danh sách</h2>
        {loading && <Loading />}
        {list && list.length === 0 && <Empty mood="happy">Chưa có thói quen nào.</Empty>}
        {list?.map((h) => (
          <div key={h._id} className="item">
            <span className="title grow">{h.name}</span>
            <span className="muted small">{h.days.length === 7 ? 'Mỗi ngày' : ORDER.filter((d) => h.days.includes(d)).map((d) => DOW_SHORT[d]).join(', ')}</span>
            <span className="streak">🔥 {h.streak}</span>
            <button className="icon-btn" onClick={() => setEdit(h)}>✏️</button>
            <button className="icon-btn" onClick={() => confirm('Xóa thói quen này?') && run(() => api.del('/habits/' + h._id))}>🗑️</button>
          </div>
        ))}
      </div>

      <div className="card">
        <div className="row spread" style={{ marginBottom: 8 }}>
          <h2>Bảng cả tháng</h2>
          <MonthNav ym={ym} onChange={setYm} />
        </div>
        {month?.habits?.length === 0 && <p className="muted">Chưa có thói quen nào để hiển thị.</p>}
        {month?.habits?.length > 0 && (
          <div className="hgrid">
            <table>
              <thead>
                <tr>
                  <th />
                  {Array.from({ length: n }, (_, i) => <th key={i}>{i + 1}</th>)}
                </tr>
              </thead>
              <tbody>
                {month.habits.map((h: any) => (
                  <tr key={h._id}>
                    <td className="name">{h.name}</td>
                    {Array.from({ length: n }, (_, i) => {
                      const d = `${ym}-${String(i + 1).padStart(2, '0')}`;
                      const scheduled = h.days.includes(dowOf(d)) && (!h.since || h.since <= d);
                      const on = logs.has(h._id + '|' + d);
                      return (
                        <td key={i}>
                          <div className={'hcell ' + (on ? 'on ' : '') + (!scheduled ? 'off ' : '') + (d === today ? 'today' : '')}>{on ? '✓' : scheduled && d <= today ? '·' : ''}</div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {edit && <EditHabit habit={edit} onClose={() => setEdit(null)} onSave={(v: any) => run(async () => { await api.patch('/habits/' + edit._id, v); setEdit(null); })} />}
    </div>
  );
}

function EditHabit({ habit, onClose, onSave }: any) {
  const [name, setName] = useState(habit.name);
  const [days, setDays] = useState<number[]>(habit.days);
  return (
    <Modal title="Sửa thói quen" onClose={onClose}>
      <label className="field"><span>Tên</span><input type="text" value={name} onChange={(e) => setName(e.target.value)} /></label>
      <div style={{ marginBottom: 12 }}><DayPills value={days} onChange={setDays} /></div>
      <div className="row" style={{ justifyContent: 'flex-end' }}>
        <button className="btn ghost" onClick={onClose}>Hủy</button>
        <button className="btn" disabled={!name.trim() || !days.length} onClick={() => onSave({ name, days })}>Lưu</button>
      </div>
    </Modal>
  );
}
