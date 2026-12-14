import React, { useState } from 'react';
import { api, refreshAll, useApi } from '../api';
import { Empty, ErrorBox, Loading, Modal } from '../ui';
import { daysUntil, fmtShort, todayStr } from '../util';

function Countdown({ deadline }: { deadline?: string | null }) {
  if (!deadline) return <span className="muted small">chưa đặt hạn</span>;
  const n = daysUntil(deadline);
  if (n > 0) return <span className="streak">⏳ còn {n} ngày (đến {fmtShort(deadline)})</span>;
  if (n === 0) return <span className="streak">⏳ hạn là hôm nay!</span>;
  return <span className="muted small">đã qua hạn {-n} ngày ({fmtShort(deadline)})</span>;
}

function GoalForm({ initial, type, parent, onClose, onSave }: any) {
  const [title, setTitle] = useState(initial?.title || '');
  const [deadline, setDeadline] = useState(initial?.deadline || '');
  const [note, setNote] = useState(initial?.note || '');
  return (
    <Modal title={initial ? 'Sửa mục tiêu' : type === 'year' ? 'Mục tiêu năm mới' : 'Mục tiêu tháng mới'} onClose={onClose}>
      {parent && <p className="muted">Thuộc mục tiêu: <b>{parent.title}</b></p>}
      <label className="field"><span>Tên mục tiêu</span><input type="text" value={title} onChange={(e) => setTitle(e.target.value)} autoFocus /></label>
      <label className="field"><span>Ngày hạn</span><input type="date" value={deadline || ''} onChange={(e) => setDeadline(e.target.value)} /></label>
      <label className="field"><span>Ghi chú</span><textarea value={note} onChange={(e) => setNote(e.target.value)} style={{ minHeight: 70 }} /></label>
      <div className="row" style={{ justifyContent: 'flex-end' }}>
        <button className="btn ghost" onClick={onClose}>Hủy</button>
        <button className="btn" disabled={!title.trim()} onClick={() => onSave({ title, deadline: deadline || null, note })}>Lưu</button>
      </div>
    </Modal>
  );
}

export default function Goals() {
  const { data: goals, loading, error } = useApi<any[]>('/goals');
  const [form, setForm] = useState<any>(null);
  const [err, setErr] = useState('');
  const run = async (fn: () => Promise<any>) => {
    setErr('');
    try { await fn(); refreshAll(); } catch (e: any) { setErr(e.message); }
  };
  const years = (goals || []).filter((g) => g.type === 'year' || !g.parentId);
  const kids = (id: string) => (goals || []).filter((g) => g.parentId === id);
  const topLevel = years.filter((g) => !g.parentId);
  const open = topLevel.filter((g) => !g.done);
  const finished = topLevel.filter((g) => g.done);

  const Card = ({ g }: { g: any }) => (
    <div className="card">
      <div className="row spread">
        <div className="grow">
          <h2>🎯 {g.title}</h2>
          <Countdown deadline={g.deadline} />
        </div>
        <div className="row">
          <button className="icon-btn" title="Ghim lên trang chủ (tối đa 3)" onClick={() => run(() => api.patch('/goals/' + g._id, { pinned: !g.pinned }))}>{g.pinned ? '📌' : '📍'}</button>
          <button className="icon-btn" title="Đánh dấu hoàn thành" onClick={() => run(() => api.patch('/goals/' + g._id, { done: !g.done }))}>{g.done ? '↩️' : '✅'}</button>
          <button className="icon-btn" title="Sửa" onClick={() => setForm({ edit: g })}>✏️</button>
          <button className="icon-btn" title="Xóa" onClick={() => confirm('Xóa mục tiêu này? Các mục tiêu tháng bên dưới sẽ tách ra.') && run(() => api.del('/goals/' + g._id))}>🗑️</button>
        </div>
      </div>
      {g.note && <p className="muted" style={{ margin: '6px 0' }}>{g.note}</p>}
      <div style={{ margin: '8px 0' }}>
        <div className="progress"><i style={{ width: (g.progress ?? 0) + '%' }} /></div>
        <div className="muted small">{g.progress === null ? 'Gắn việc hằng ngày vào mục tiêu này để thấy tiến độ' : `${g.progress}% · ${g.tasksDone}/${g.tasksTotal} việc đã xong`}</div>
      </div>
      <h3>📅 Mục tiêu tháng</h3>
      {kids(g._id).length === 0 && <p className="muted small">Chưa có mục tiêu tháng nào.</p>}
      {kids(g._id).map((k) => (
        <div key={k._id} className={'item ' + (k.done ? 'done' : '')}>
          <div className="grow">
            <div className="title">{k.title}</div>
            <Countdown deadline={k.deadline} />
            <div className="progress" style={{ height: 8, marginTop: 4 }}><i style={{ width: (k.progress ?? 0) + '%' }} /></div>
          </div>
          <button className="icon-btn" onClick={() => run(() => api.patch('/goals/' + k._id, { done: !k.done }))}>{k.done ? '↩️' : '✅'}</button>
          <button className="icon-btn" onClick={() => setForm({ edit: k })}>✏️</button>
          <button className="icon-btn" onClick={() => confirm('Xóa mục tiêu tháng này?') && run(() => api.del('/goals/' + k._id))}>🗑️</button>
        </div>
      ))}
      <button className="btn ghost sm" style={{ marginTop: 8 }} onClick={() => setForm({ type: 'month', parent: g })}>+ Mục tiêu tháng</button>
    </div>
  );

  return (
    <div className="stack">
      <div className="page-head">
        <h1>Mục tiêu</h1>
        <button className="btn" onClick={() => setForm({ type: 'year' })}>+ Mục tiêu năm</button>
      </div>
      <ErrorBox msg={err || error} />
      {loading && <Loading />}
      {goals && open.length === 0 && <Empty mood="excited">Chưa có mục tiêu nào. Mình đặt mục tiêu năm đầu tiên nhé!</Empty>}
      {open.map((g) => <Card key={g._id} g={g} />)}
      {finished.length > 0 && (
        <>
          <h2>🏆 Đã hoàn thành</h2>
          {finished.map((g) => <Card key={g._id} g={g} />)}
        </>
      )}
      <p className="muted small">Mục tiêu năm đã qua hạn vẫn được lưu lại ở đây để bạn xem lại.</p>

      {form && (
        <GoalForm
          initial={form.edit}
          type={form.edit?.type || form.type}
          parent={form.parent}
          onClose={() => setForm(null)}
          onSave={(v: any) =>
            run(async () => {
              if (form.edit) await api.patch('/goals/' + form.edit._id, v);
              else await api.post('/goals', { ...v, type: form.type, parentId: form.parent?._id || null });
              setForm(null);
            })
          }
        />
      )}
    </div>
  );
}
