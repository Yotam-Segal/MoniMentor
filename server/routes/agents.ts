// The API of the chat and of the agents that answer in a conversation.
import type { Express, Request } from 'express';
import { logUnexpected, need } from '@server/core/errors.ts';
import { route, sendError } from '@server/core/http.ts';
import { llmReady, requireLlm } from '@server/core/llm.ts';
import { streamChat } from '@server/agents/chatAgent.ts';
import { askJiraAgent } from '@server/agents/jiraAgent.ts';
import { askOutlookAgent, outlookSources } from '@server/agents/outlookAgent.ts';

type Message = { role: string; content: string };

/** Only the recent part of a long conversation goes to the model. */
const MAX_MESSAGES = 30;

// Without empty answers, and starting with the user, as the model demands.
function conversation(req: Request): Message[] {
  const sent: Message[] = Array.isArray(req.body?.messages) ? req.body.messages : [];
  const messages = sent.filter((m) => String(m?.content ?? '').trim()).slice(-MAX_MESSAGES);
  while (messages[0]?.role === 'assistant') messages.shift();
  need(messages.length, 'חסרה הודעה');
  return messages;
}

/** Adds the routes of the chat and the agents. */
export function agentRoutes(app: Express): void {
  app.get(
    '/api/health',
    route(() => ({ ok: true, llmReady: llmReady() }))
  );
  app.post(
    '/api/agents/jira',
    route((req) => askJiraAgent(conversation(req)))
  );
  app.get('/api/agents/outlook', route(outlookSources));
  app.post(
    '/api/agents/outlook',
    route((req) => askOutlookAgent(conversation(req)))
  );

  // Streams the assistant reply as plain text chunks.
  app.post('/api/chat', async (req, res) => {
    // A closed page stops the answer, so no more of it is generated (or paid for).
    const abort = new AbortController();
    res.on('close', () => !res.writableFinished && abort.abort());
    try {
      const messages = conversation(req);
      requireLlm();
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache');
      await streamChat(messages, (chunk) => res.write(chunk), abort.signal);
      res.end();
    } catch (error) {
      if (abort.signal.aborted) return;
      if (!res.headersSent) return sendError(res, error);
      logUnexpected(error);
      res.end('\n\n[שגיאה בקבלת התשובה]');
    }
  });
}
