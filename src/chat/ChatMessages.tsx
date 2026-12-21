import { useEffect, useRef } from 'react';
import Markdown from '@/components/ui/Markdown.tsx';
import Soldier from '@/components/ui/Soldier.tsx';
import { startDraft } from '@/lib/scheduleDraft.ts';
import { useChat } from './ChatProvider.tsx';
import { isError, withoutMark } from './chat.utils.ts';
import Rating from './Rating.tsx';

// The conversation: the user's questions, and the answers with their rating and actions.
export default function ChatMessages() {
  const { messages, busy, activeId, answeredId } = useChat();
  const listRef = useRef<HTMLElement>(null);

  // Scrolls only the message list, never the page behind it.
  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages]);

  return (
    <main className="messages" ref={listRef}>
      {messages.map((m, i) => (
        <div key={i} className={`msg ${m.role}`}>
          {m.role === 'assistant' ? (
            <div className="botrow">
              <Soldier
                mood={!m.content ? 'thinking' : isError(m) ? 'alert' : undefined}
                className={
                  activeId === answeredId && i === messages.length - 1 && !isError(m) ? 'hop' : ''
                }
              />
              <div className={isError(m) ? 'bubble err' : 'bubble'}>
                {!m.content ? (
                  <span className="dots">...</span>
                ) : (
                  <Markdown text={withoutMark(m.content)} />
                )}
              </div>
            </div>
          ) : (
            <div className="bubble">{m.content}</div>
          )}
          {/* no rating on errors or on an answer that is still streaming */}
          {m.role === 'assistant' &&
            m.content &&
            !isError(m) &&
            !(busy && i === messages.length - 1) && <AnswerActions index={i} />}
        </div>
      ))}
    </main>
  );
}

// Under a finished answer: rate it, branch a new chat from it, or schedule its question.
function AnswerActions({ index: i }: { index: number }) {
  const { messages, busy, rate, branchFrom, activeId } = useChat();
  const question = messages[i - 1];
  return (
    <>
      <Rating value={messages[i].feedback} onChange={(f) => rate(i, f)} />
      <button
        type="button"
        className="branchbtn"
        disabled={busy}
        onClick={() => branchFrom(activeId, i)}
        title="פתח שיחה חדשה שממשיכה מהתשובה הזו"
      >
        ענף חדש מכאן
      </button>
      {question?.role === 'user' && (
        <button
          type="button"
          className="branchbtn"
          onClick={() => startDraft(question.content)}
          title="קבל את זה באופן קבוע"
        >
          תזמן
        </button>
      )}
    </>
  );
}
