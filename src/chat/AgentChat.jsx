import { useEffect, useRef, useState } from 'react';
import Markdown from '../components/ui/Markdown.jsx';
import Soldier from '../components/ui/Soldier.jsx';
import { api } from '../lib/api.js';

// A chat with an agent that proposes actions. A proposal is either a `link` (a draft that opens in Outlook)
// or a `request` that changes something, which is sent only when the user clicks.
const STATE = { done: '✅ בוצע', rejected: 'בוטל', opened: 'נפתח ב-Outlook' };

// Conversations survive moving between screens (until the page is reloaded).
const saved = {};

// What the model is told about earlier turns, including what happened to its proposals.
const forModel = (messages) =>
  messages
    .filter((m) => !m.error)
    .map((m) => ({
      role: m.role,
      content:
        [
          m.content,
          ...(m.proposals ?? []).map(
            (p) =>
              `[הצעה: ${p.title} | ${p.rows.map(([k, v]) => `${k}: ${v}`).join(', ')} | ${
                p.state === 'done'
                  ? `אושרה ובוצעה${p.key ? ` (${p.key})` : ''}`
                  : p.state === 'opened'
                    ? 'נפתחה כטיוטה ב-Outlook; לא ידוע אם נשלחה או נשמרה'
                    : p.state === 'rejected'
                      ? 'נדחתה'
                      : 'עוד לא אושרה'
              }]`,
          ),
        ]
          .filter(Boolean)
          .join('\n') || '(ללא טקסט)',
    }));

export default function AgentChat({ agent, endpoint, ready, placeholder, suggestions }) {
  const [messages, setMessages] = useState(() => saved[agent] ?? []);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [applying, setApplying] = useState(false);
  const end = useRef(null);

  useEffect(() => {
    end.current?.scrollIntoView({ block: 'nearest' });
  }, [messages]);

  // Updates also reach `saved`, so an answer that arrives after leaving the screen is not lost.
  const update = (fn) => {
    saved[agent] = fn(saved[agent] ?? []);
    setMessages(saved[agent]);
  };

  async function send(text) {
    const content = text.trim();
    if (!content || busy) return;
    setInput('');
    setBusy(true);
    update((m) => [...m, { role: 'user', content }]);
    try {
      const { reply, proposals } = await api('POST', endpoint, { messages: forModel(saved[agent]) });
      update((m) => [...m, { role: 'assistant', content: reply, proposals }]);
    } catch (e) {
      update((m) => [...m, { role: 'assistant', content: `⚠️ ${e.message}`, error: true }]);
    } finally {
      setBusy(false);
    }
  }

  const patch = (index, id, changes) =>
    update((all) => all.map((m, i) => (i !== index ? m : { ...m, proposals: m.proposals.map((p) => (p.id === id ? { ...p, ...changes } : p)) })));

  // The only place a proposal turns into a change: the user's click.
  async function approve(index, proposal) {
    patch(index, proposal.id, { state: 'working', failed: null });
    try {
      const { method, url, body } = proposal.request;
      const result = await api(method, url, body);
      patch(index, proposal.id, { state: 'done', key: result.key, failed: result.warning ?? null });
    } catch (e) {
      patch(index, proposal.id, { state: undefined, failed: e.message });
    }
  }

  const pending = (m) => (m.proposals ?? []).filter((p) => p.request && !p.state);

  async function approveAll(index) {
    setApplying(true);
    for (const p of pending(saved[agent][index])) await approve(index, p);
    setApplying(false);
  }

  return (
    <>
      {messages.length === 0 && (
        <div className="chips">
          {suggestions.map((s) => (
            <button key={s} type="button" disabled={!ready} onClick={() => send(s)}>{s}</button>
          ))}
        </div>
      )}

      {messages.map((m, index) => (
        <div key={index} className="jagent">
          {m.content && (
            <div className={`msg ${m.role}`}>
              {m.role === 'assistant' ? (
                <div className="botrow">
                  <Soldier as={agent} mood={m.error ? 'alert' : m.proposals?.some((p) => p.state === 'done') ? 'done' : m.proposals?.length ? 'idea' : undefined} />
                  <div className="bubble"><Markdown text={m.content} /></div>
                </div>
              ) : (
                <div className="bubble">{m.content}</div>
              )}
            </div>
          )}
          {m.proposals?.map((p) => (
            <div key={p.id} className="card proposal">
              <h3><bdi>{p.title}</bdi></h3>
              <dl>
                {p.rows.map(([k, v]) => (
                  <div key={k} style={{ display: 'contents' }}>
                    <dt>{k}</dt>
                    <dd><bdi>{v}</bdi></dd>
                  </div>
                ))}
              </dl>
              {p.state === 'done' || p.state === 'rejected' ? (
                <span className="muted">
                  {STATE[p.state]} {p.state === 'done' && p.key && <a href={`#/task/${p.key}`}>{p.key}</a>}
                  {p.state === 'done' && p.request?.url === '/api/schedules' && <a href="#/schedules">למשימות המתוזמנות</a>}
                </span>
              ) : (
                <div className="orgfilter">
                  {p.link ? (
                    <a className="schedbtn" href={p.link} target="_blank" rel="noreferrer" onClick={() => patch(index, p.id, { state: 'opened' })}>
                      פתח ב-Outlook
                    </a>
                  ) : (
                    <button type="button" className="on" disabled={p.state === 'working' || applying} onClick={() => approve(index, p)}>
                      {p.state === 'working' ? 'מבצע…' : (p.approveLabel ?? 'אשר ובצע ב-Jira')}
                    </button>
                  )}
                  <button type="button" disabled={p.state === 'working' || applying} onClick={() => patch(index, p.id, { state: 'rejected' })}>בטל</button>
                  {p.state === 'opened' && <span className="muted small">{STATE.opened}</span>}
                </div>
              )}
              {p.failed && <p className="err">⚠️ {p.failed}</p>}
            </div>
          ))}
          {pending(m).length > 1 && (
            <div className="orgfilter">
              <button type="button" disabled={applying} onClick={() => approveAll(index)}>
                אשר את כל {pending(m).length} ההצעות
              </button>
            </div>
          )}
        </div>
      ))}

      {busy && (
        <p className="muted working">
          <Soldier as={agent} mood="thinking" />
          הסוכן עובד…
        </p>
      )}
      <div ref={end} />

      <form
        className="composer"
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
      >
        <input value={input} onChange={(e) => setInput(e.target.value)} placeholder={placeholder} autoFocus />
        <button type="submit" disabled={busy || !ready || !input.trim()}>שלח</button>
      </form>
      {messages.length > 0 && (
        <div className="orgfilter">
          <button type="button" disabled={busy || applying} onClick={() => update(() => [])}>שיחה חדשה</button>
        </div>
      )}
    </>
  );
}
