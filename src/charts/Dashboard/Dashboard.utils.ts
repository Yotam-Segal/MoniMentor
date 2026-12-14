import type { DashboardBoard } from '@shared/types.ts';

// Asks for a graph in words. The server answers with one JSON line per step, and last the new screen or an error.
export async function buildGraph(
  url: string,
  request: string,
  onStep: (step: string) => void
): Promise<DashboardBoard> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ request }),
  });
  if (!res.ok || !res.body) throw new Error(`שגיאה ${res.status}`);
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) throw new Error('החיבור נקטע לפני שהגרף נשמר. רעננו את הדף ובדקו אם הוא נוסף.');
    const lines = (buffer + value).split('\n');
    buffer = lines.pop();
    for (const line of lines.filter(Boolean)) {
      const message = JSON.parse(line);
      if (message.error) throw new Error(message.error);
      if (message.board) return message.board;
      onStep(message.step);
    }
  }
}
