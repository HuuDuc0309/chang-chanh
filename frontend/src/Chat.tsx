import React, { useEffect, useRef, useState } from 'react';
import { api } from './api';
import { Cam, CamMood } from './Cam';

interface Msg {
  role: 'user' | 'assistant';
  content: string;
  mood?: CamMood;
}

const HELLO: Msg = {
  role: 'assistant',
  mood: 'happy',
  content: 'Meo~ Cam đây! 🧡 Hôm nay của bạn thế nào? Mình có thể ngồi nghe bạn tâm sự, cùng học tiếng Trung, hay chỉ kể chuyện vui cho bạn nghe thôi cũng được nè 🐾',
};

const QUICK: { label: string; text: string }[] = [
  { label: '📚 Học tiếng Trung', text: 'Cùng học tiếng Trung với mình đi! Hôm nay dạy mình một câu tiếng Trung mới nhé.' },
  { label: '📖 Ôn từ vựng', text: 'Mình muốn ôn vài từ vựng tiếng Trung, Cam hỏi mình vài từ nhé.' },
  { label: '🌷 Động viên mình', text: 'Hôm nay mình hơi buồn và mệt, Cam động viên mình với.' },
  { label: '🧡 Tâm sự', text: 'Mình muốn tâm sự với Cam một chút.' },
];

const SAD_RE = /(buồn|mệt|khóc|chán|cô đơn|thất bại|tệ|tụt|lo lắng|stress|áp lực|tuyệt vọng|mất động lực|không làm được|k làm được|thua|đau lòng|tổn thương|tự ti|vô dụng|chẳng ra gì|mỏi|kiệt sức|bế tắc|sợ|hụt hẫng|nản)/i;
const LOVE_RE = /(cảm ơn|cám ơn|thương|yêu|cute|dễ thương|iu|thanks|thank|tuyệt vời|hay quá|giỏi quá)/i;
const LAUGH_RE = /(haha|hihi|hì hì|hehe|😂|🤣|vui quá|hài quá|buồn cười)/i;
const CN_RE = /(tiếng trung|trung quốc|中文|hán|pinyin|từ vựng|câu tiếng trung|ngữ pháp|汉字|汉语|tiếng hoa)/i;

function moodAfter(userText: string, reply: string): CamMood {
  if (SAD_RE.test(userText)) return 'cheer';
  if (CN_RE.test(userText) || /[一-鿿]/.test(reply)) return 'excited';
  if (LAUGH_RE.test(userText)) return 'laugh';
  if (LOVE_RE.test(userText)) return 'love';
  return 'happy';
}

/** Gắn biểu cảm mèo cho từng tin nhắn của Cam dựa vào tin nhắn trước đó của Trang. */
function withMoods(list: Msg[]): Msg[] {
  return list.map((m, i) => {
    if (m.role !== 'assistant') return m;
    const prevUser = [...list.slice(0, i)].reverse().find((x) => x.role === 'user');
    return { ...m, mood: m.mood || moodAfter(prevUser?.content || '', m.content) };
  });
}

export function ChatCam() {
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [mood, setMood] = useState<CamMood>('happy');
  const log = useRef<HTMLDivElement>(null);

  // Tải lại cuộc trò chuyện đã lưu để không bị mất khi tải lại trang hay vào lại web.
  useEffect(() => {
    let alive = true;
    api
      .get('/ai/history')
      .then((r: any) => {
        if (!alive) return;
        const raw: Msg[] = (r?.messages || [])
          .filter((m: any) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
          .map((m: any) => ({ role: m.role, content: m.content }));
        const list = raw.length ? withMoods(raw) : [HELLO];
        setMsgs(list);
        const lastMood = [...list].reverse().find((m) => m.role === 'assistant')?.mood;
        setMood(lastMood || 'happy');
      })
      .catch(() => {
        if (alive) setMsgs([HELLO]);
      })
      .finally(() => {
        if (alive) setLoaded(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight });
  }, [msgs, open, busy, loaded]);

  const sendText = async (raw: string) => {
    const t = raw.trim();
    if (!t || busy || !loaded) return;
    const next: Msg[] = [...msgs, { role: 'user', content: t }];
    setMsgs(next);
    setText('');
    setBusy(true);
    if (SAD_RE.test(t)) setMood('cheer');
    try {
      const r = await api.post('/ai/chat', { message: t });
      const reply = String(r?.reply || '').trim() || 'Meo~ Cam ở đây với bạn nè 🧡';
      const m = moodAfter(t, reply);
      setMood(m);
      setMsgs([...next, { role: 'assistant', content: reply, mood: m }]);
    } catch (err: any) {
      setMood('sad');
      setMsgs([...next, { role: 'assistant', mood: 'sad', content: err.message || 'Cam đang bận chút xíu, bạn thử lại sau nhé 🐾' }]);
    } finally {
      setBusy(false);
    }
  };

  const send = (e: React.FormEvent) => {
    e.preventDefault();
    sendText(text);
  };

  const reset = async () => {
    if (busy) return;
    if (!confirm('Bắt đầu cuộc trò chuyện mới? Cam sẽ quên các tin nhắn cũ trong khung chat này nhé.')) return;
    setBusy(true);
    try {
      await api.del('/ai/history');
    } catch {
      /* vẫn bắt đầu lại ở máy này */
    }
    setMsgs([HELLO]);
    setMood('happy');
    setBusy(false);
  };

  return (
    <>
      {!open && (
        <button className="chat-fab" onClick={() => setOpen(true)} aria-label="Trò chuyện với Cam">
          <Cam mood="happy" size={54} />
        </button>
      )}
      {open && (
        <div className="chat-panel">
          <div className="chat-head">
            <div className="chat-ava"><Cam mood={busy ? 'focus' : mood} size={42} /></div>
            <div className="chat-title">
              <div>Cam 🧡</div>
              <div className="chat-sub">{busy ? 'Cam đang gõ… 🐾' : 'Bạn thân của Trang · luôn bên bạn nè'}</div>
            </div>
            <button className="icon-btn" style={{ color: '#fff' }} onClick={reset} title="Cuộc trò chuyện mới">🔄</button>
            <button className="icon-btn" style={{ color: '#fff' }} onClick={() => setOpen(false)} aria-label="Đóng">✕</button>
          </div>
          <div className="chat-log" ref={log}>
            {!loaded && (
              <div className="chat-bot-row">
                <div className="chat-mini"><Cam mood="sleepy" size={32} /></div>
                <div className="msg bot muted">Cam đang mở lại cuộc trò chuyện… 🐾</div>
              </div>
            )}
            {loaded &&
              msgs.map((m, i) =>
                m.role === 'user' ? (
                  <div key={i} className="msg user">{m.content}</div>
                ) : (
                  <div key={i} className="chat-bot-row">
                    <div className="chat-mini"><Cam mood={m.mood || 'happy'} size={32} /></div>
                    <div className="msg bot">{m.content}</div>
                  </div>
                ),
              )}
            {busy && (
              <div className="chat-bot-row">
                <div className="chat-mini"><Cam mood="focus" size={32} /></div>
                <div className="msg bot muted">Cam đang gõ… 🐾</div>
              </div>
            )}
          </div>
          <div className="chat-quick-bar">
            {QUICK.map((q) => (
              <button key={q.label} type="button" className="chat-chip" disabled={busy || !loaded} onClick={() => sendText(q.text)}>
                {q.label}
              </button>
            ))}
          </div>
          <form className="chat-in" onSubmit={send}>
            <input type="text" placeholder="Nhắn cho Cam nè…" value={text} onChange={(e) => setText(e.target.value)} />
            <button className="btn sm" disabled={busy || !loaded || !text.trim()}>Gửi</button>
          </form>
        </div>
      )}
    </>
  );
}
