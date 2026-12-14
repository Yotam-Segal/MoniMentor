import { useState, type FormEvent } from 'react';
import { useChat } from './ChatProvider.tsx';

// Where the question is typed; while an answer arrives, its button stops it.
export default function ChatComposer() {
  const { send, busy, streaming, stop } = useChat();
  const [input, setInput] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (send(input)) setInput('');
  };

  return (
    <form className="composer" onSubmit={handleSubmit}>
      <input
        value={input}
        onChange={(e) => setInput(e.target.value)}
        placeholder="שאל את MoniMentor…"
        autoFocus
      />
      {streaming ? (
        // Separate keys: the click that stops must not turn into a click that sends.
        <button key="stop" type="button" onClick={stop}>
          ■ עצור
        </button>
      ) : (
        <button key="send" type="submit" disabled={busy || !input.trim()}>
          שלח
        </button>
      )}
    </form>
  );
}
