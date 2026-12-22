import { useEffect, useRef, useState, type FormEvent } from 'react';
import Markdown from '@/components/ui/Markdown.tsx';
import Soldier from '@/components/ui/Soldier.tsx';
import { api } from '@/lib/api.ts';
import type { ChangeResult } from '@shared/types.ts';
import type { AgentMessage, Proposal } from './AgentChat.store.ts';
import { forModel, moodOf, pending } from './AgentChat.utils.ts';
import ProposalCard from './ProposalCard.tsx';

type AgentChatProps = {
  /** The agent's name, also its soldier. */
  agent: string;
  endpoint: string;
  /** False while the agent cannot work (e.g. its source is not connected); null while asking. */
  ready: boolean | null | undefined;
  placeholder: string;
  suggestions: string[];
};

// Conversations survive moving between screens (until the page is reloaded).
const saved: Record<string, AgentMessage[]> = {};

// A chat with an agent that proposes actions; nothing changes before the user approves a proposal.
export default function AgentChat({
  agent,
  endpoint,
  ready,
  placeholder,
  suggestions,
}: AgentChatProps) {
  const [messages, setMessages] = useState(() => saved[agent] ?? []);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [applying, setApplying] = useState(false);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    end.current?.scrollIntoView({ block: 'nearest' });
  }, [messages]);

  // Updates also reach `saved`, so an answer that arrives after leaving the screen is not lost.
  const update = (fn: (messages: AgentMessage[]) => AgentMessage[]) => {
    saved[agent] = fn(saved[agent] ?? []);
    setMessages(saved[agent]);
  };

  async function send(text: string) {
    const content = text.trim();
    if (!content || busy) return;
    setInput('');
    setBusy(true);
    update((m) => [...m, { role: 'user', content }]);
    try {
      const { reply, proposals } = await api<{ reply: string; proposals: Proposal[] }>(
        'POST',
        endpoint,
        {
          messages: forModel(saved[agent]),
        }
      );
      update((m) => [...m, { role: 'assistant', content: reply, proposals }]);
    } catch (e) {
      update((m) => [...m, { role: 'assistant', content: e.message, error: true }]);
    } finally {
      setBusy(false);
    }
  }

  const patch = (index: number, id: string, changes: Partial<Proposal>) =>
    update((all) =>
      all.map((m, i) =>
        i !== index
          ? m
          : { ...m, proposals: m.proposals.map((p) => (p.id === id ? { ...p, ...changes } : p)) }
      )
    );

  // The only place a proposal turns into a change: the user's click.
  async function approve(index: number, proposal: Proposal) {
    patch(index, proposal.id, { state: 'working', failed: null });
    try {
      const { method, url, body } = proposal.request;
      const result = await api<ChangeResult>(method, url, body);
      patch(index, proposal.id, { state: 'done', key: result.key, failed: result.warning ?? null });
    } catch (e) {
      patch(index, proposal.id, { state: undefined, failed: e.message });
    }
  }

  async function approveAll(index: number) {
    setApplying(true);
    for (const p of pending(saved[agent][index])) await approve(index, p);
    setApplying(false);
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    send(input);
  };

  return (
    <>
      {messages.length === 0 && (
        <div className="chips">
          {suggestions.map((s) => (
            <button key={s} type="button" disabled={!ready} onClick={() => send(s)}>
              {s}
            </button>
          ))}
        </div>
      )}

      {messages.map((m, index) => (
        <div key={index} className="jagent">
          {m.content && (
            <div className={`msg ${m.role}`}>
              {m.role === 'assistant' ? (
                <div className="botrow">
                  <Soldier as={agent} mood={moodOf(m)} />
                  <div className={m.error ? 'bubble err' : 'bubble'}>
                    <Markdown text={m.content} />
                  </div>
                </div>
              ) : (
                <div className="bubble">{m.content}</div>
              )}
            </div>
          )}
          {m.proposals?.map((p) => (
            <ProposalCard
              key={p.id}
              proposal={p}
              applying={applying}
              onApprove={() => approve(index, p)}
              onReject={() => patch(index, p.id, { state: 'rejected' })}
              onOpened={() => patch(index, p.id, { state: 'opened' })}
            />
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

      <form className="composer" onSubmit={handleSubmit}>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={placeholder}
          autoFocus
        />
        <button type="submit" disabled={busy || !ready || !input.trim()}>
          שלח
        </button>
      </form>
      {messages.length > 0 && (
        <div className="orgfilter">
          <button type="button" disabled={busy || applying} onClick={() => update(() => [])}>
            שיחה חדשה
          </button>
        </div>
      )}
    </>
  );
}
