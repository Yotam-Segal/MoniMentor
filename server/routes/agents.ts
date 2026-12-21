import { streamChat, llmReady } from '@server/core/llm.ts';
import { askJiraAgent, jiraAgentReady } from '@server/agents/jiraAgent.ts';
import { askOutlookAgent, outlookSources } from '@server/agents/outlookAgent.ts';

export function agentRoutes(app) {
  app.post('/api/agents/jira', async (req, res) => {
    const messages = Array.isArray(req.body?.messages) ? req.body.messages.slice(-30) : [];
    if (!messages.length) return res.status(400).json({ error: 'messages required' });
    if (!jiraAgentReady())
      return res.status(400).json({ error: 'הסוכן עובד רק בנתונים אמיתיים, כש-Jira מחובר' });
    if (!llmReady()) return res.status(500).json({ error: 'ANTHROPIC_API_KEY חסר בקובץ .env' });
    try {
      res.json(await askJiraAgent(messages));
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/agents/outlook', (_req, res) => res.json(outlookSources()));
  app.post('/api/agents/outlook', async (req, res) => {
    const messages = Array.isArray(req.body?.messages) ? req.body.messages.slice(-30) : [];
    if (!messages.length) return res.status(400).json({ error: 'messages required' });
    if (!outlookSources().calendar)
      return res.status(400).json({ error: 'קודם צריך לחבר יומן או Microsoft בהגדרות החיבורים' });
    if (!llmReady()) return res.status(500).json({ error: 'ANTHROPIC_API_KEY חסר בקובץ .env' });
    try {
      res.json(await askOutlookAgent(messages));
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/health', (_req, res) => res.json({ ok: true, llmReady: llmReady() }));

  // Streams the assistant reply as plain text chunks.
  app.post('/api/chat', async (req, res) => {
    // Only the recent part of a long conversation goes to the model, and empty answers are left out.
    const messages = (Array.isArray(req.body?.messages) ? req.body.messages : [])
      .filter((m) => String(m?.content ?? '').trim())
      .slice(-30);
    while (messages[0]?.role === 'assistant') messages.shift();
    if (!messages.length) return res.status(400).json({ error: 'messages required' });
    if (!llmReady()) {
      return res.status(500).json({ error: 'ANTHROPIC_API_KEY חסר בקובץ .env' });
    }

    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache');
    // A closed page stops the answer, so no more of it is generated (or paid for).
    const abort = new AbortController();
    res.on('close', () => !res.writableFinished && abort.abort());
    try {
      await streamChat(messages, (chunk) => res.write(chunk), abort.signal);
      res.end();
    } catch (err) {
      if (abort.signal.aborted) return;
      console.error(err);
      if (!res.headersSent) res.status(500).json({ error: err.message });
      else res.end('\n\n[שגיאה בקבלת התשובה]');
    }
  });
}
