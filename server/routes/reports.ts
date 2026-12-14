import { llmReady } from '@server/core/llm.ts';
import { generateDigest } from '@server/agents/digest.ts';
import { computeWeekly, generateWeekly } from '@server/agents/weekly.ts';
import { listFeedback, saveFeedback } from '@server/core/feedback.ts';
import { generateDaily, dailyTeams, computeDaily } from '@server/agents/daily.ts';

export function reportRoutes(app) {
  app.get('/api/daily/teams', (_req, res) => res.json(dailyTeams()));
  // Numbers only (no LLM), so the charts show up immediately.
  app.get('/api/daily/:teamId/stats', (req, res) => {
    if (!dailyTeams().some((t) => t.id === req.params.teamId))
      return res.status(404).json({ error: 'צוות לא תקין' });
    res.json(computeDaily(req.params.teamId));
  });
  app.post('/api/daily', async (req, res) => {
    const teamId = req.body?.teamId;
    if (!dailyTeams().some((t) => t.id === teamId))
      return res.status(400).json({ error: 'צוות לא תקין' });
    if (!llmReady()) return res.status(500).json({ error: 'ANTHROPIC_API_KEY חסר בקובץ .env' });
    try {
      res.json(await generateDaily(teamId));
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/feedback', (_req, res) => res.json(listFeedback()));
  app.post('/api/feedback', (req, res) => {
    if (!saveFeedback(req.body ?? {})) return res.status(400).json({ error: 'משוב לא תקין' });
    res.json({ ok: true });
  });

  const validTeam = (id) => dailyTeams().some((t) => t.id === id);
  app.get('/api/weekly/:teamId/stats', (req, res) => {
    if (!validTeam(req.params.teamId)) return res.status(404).json({ error: 'צוות לא תקין' });
    res.json(computeWeekly(req.params.teamId));
  });
  app.post('/api/weekly', async (req, res) => {
    const teamId = req.body?.teamId;
    if (!validTeam(teamId)) return res.status(400).json({ error: 'צוות לא תקין' });
    if (!llmReady()) return res.status(500).json({ error: 'ANTHROPIC_API_KEY חסר בקובץ .env' });
    try {
      res.json(await generateWeekly(teamId));
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/digest', async (_req, res) => {
    if (!llmReady()) return res.status(500).json({ error: 'ANTHROPIC_API_KEY חסר בקובץ .env' });
    try {
      res.json(await generateDigest());
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: err.message });
    }
  });
}
