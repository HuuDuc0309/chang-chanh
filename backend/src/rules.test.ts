import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluate,
  resolveStatus,
  closeAt,
  isClosed,
  overallStreak,
  habitStreak,
  pickQuoteIndex,
  dowMon,
  addDays,
  localDateStr,
} from './rules';

test('đạt khi xong hết việc chính và thói quen', () => {
  const ev = evaluate(
    [
      { priority: 'main', done: true },
      { priority: 'sub', done: false },
    ],
    [{ done: true }],
  );
  assert.equal(ev.qualified, true);
  assert.equal(ev.stamp, false);
});

test('thiếu một việc chính thì không đạt', () => {
  const ev = evaluate(
    [
      { priority: 'main', done: true },
      { priority: 'main', done: false },
    ],
    [],
  );
  assert.equal(ev.qualified, false);
});

test('thiếu một thói quen thì không đạt', () => {
  const ev = evaluate([{ priority: 'main', done: true }], [{ done: true }, { done: false }]);
  assert.equal(ev.qualified, false);
});

test('ngày không có mục nào thì không tự đạt', () => {
  const ev = evaluate([], []);
  assert.equal(ev.qualified, false);
  assert.equal(resolveStatus(ev, false, true), 'empty');
});

test('con dấu mèo khi xong cả việc phụ', () => {
  const ev = evaluate(
    [
      { priority: 'main', done: true },
      { priority: 'sub', done: true },
    ],
    [],
  );
  assert.equal(ev.stamp, true);
});

test('chốt ngày lúc 12h trưa hôm sau (giờ Việt Nam)', () => {
  // 12:00 ngày 15 giờ VN = 05:00 UTC ngày 15
  assert.equal(closeAt('2026-12-14').toISOString(), '2026-12-15T05:00:00.000Z');
  assert.equal(isClosed('2026-12-14', new Date('2026-12-15T04:59:00Z')), false);
  assert.equal(isClosed('2026-12-14', new Date('2026-12-15T05:00:00Z')), true);
});

test('ngày nghỉ ưu tiên, không đạt khi đã chốt là missed', () => {
  const ev = evaluate([{ priority: 'main', done: false }], []);
  assert.equal(resolveStatus(ev, true, true), 'rest');
  assert.equal(resolveStatus(ev, false, false), 'open');
  assert.equal(resolveStatus(ev, false, true), 'missed');
});

test('chuỗi ngày: ngày nghỉ không làm đứt chuỗi', () => {
  const s: any = {
    '2026-12-10': 'ticket',
    '2026-12-11': 'ticket',
    '2026-12-12': 'rest',
    '2026-12-13': 'ticket',
    '2026-12-14': 'open',
  };
  assert.equal(overallStreak(s, '2026-12-14'), 3);
  s['2026-12-13'] = 'missed';
  assert.equal(overallStreak(s, '2026-12-14'), 0);
});

test('chuỗi thói quen theo lịch tuần', () => {
  // 2026-12-14 là thứ Hai (dow = 1). Lịch: thứ Hai và thứ Tư.
  const logs = new Set(['2026-12-14', '2026-12-09', '2026-12-07']);
  assert.equal(habitStreak(logs, [1, 3], '2026-12-14', '2026-12-01'), 3);
  logs.delete('2026-12-09');
  assert.equal(habitStreak(logs, [1, 3], '2026-12-14', '2026-12-01'), 1);
});

test('7 ngày trong tuần luôn khác nhau, tuần sau lặp lại theo vòng', () => {
  const n = 56;
  const monday = '2026-12-14';
  assert.equal(dowMon(monday), 0);
  const idx = Array.from({ length: 7 }, (_, i) => pickQuoteIndex(addDays(monday, i), n));
  assert.equal(new Set(idx).size, 7);
  // 8 tuần sau lặp lại đúng
  assert.equal(pickQuoteIndex(addDays(monday, 56), n), idx[0]);
});

test('localDateStr theo giờ Việt Nam', () => {
  assert.equal(localDateStr(new Date('2026-12-14T17:30:00Z')), '2026-12-15');
});

import { countTicketDays, weekDates, weekStartOf } from './rules';

test('tuần chạy từ thứ Hai đến Chủ nhật', () => {
  // 2026-12-14 là thứ Hai, 2026-12-20 là Chủ nhật
  assert.equal(weekStartOf('2026-12-14'), '2026-12-14');
  assert.equal(weekStartOf('2026-12-17'), '2026-12-14');
  assert.equal(weekStartOf('2026-12-20'), '2026-12-14');
  assert.equal(weekStartOf('2026-12-21'), '2026-12-21');
  assert.deepEqual(weekDates('2026-12-28'), [
    '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03',
  ]);
});

test('đếm số ngày có phiếu trong tuần (ngày nghỉ không tính)', () => {
  const s: any = {
    '2026-12-14': 'ticket',
    '2026-12-15': 'ticket',
    '2026-12-16': 'rest',
    '2026-12-17': 'ticket',
    '2026-12-18': 'missed',
    '2026-12-19': 'ticket',
    '2026-12-20': 'ticket',
    '2026-12-21': 'ticket', // tuần sau, không tính
  };
  assert.equal(countTicketDays(s, '2026-12-14'), 5);
});

test('việc được bỏ qua vì lý do chính đáng không tính vào phiếu', () => {
  const ev = evaluate(
    [
      { priority: 'main', done: true },
      { priority: 'main', done: false, excused: true },
    ],
    [],
  );
  assert.equal(ev.mainTotal, 1);
  assert.equal(ev.excused, 1);
  assert.equal(ev.qualified, true);
});

test('chỉ có việc được bỏ qua thì ngày không tự có phiếu', () => {
  const ev = evaluate([{ priority: 'main', done: false, excused: true }], []);
  assert.equal(ev.qualified, false);
});
