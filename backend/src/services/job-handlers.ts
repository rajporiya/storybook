import { registerJobHandler } from './jobs.js';

let registered = false;

/** Registers the handlers for durable background jobs. Call once during server boot. */
export function registerDefaultJobHandlers() {
  if (registered) return;
  registered = true;

  registerJobHandler('book', async (payload) => {
    const { generateBook } = await import('../routes/books.js');
    await generateBook(String(payload.bookId));
    return 'memory book processed';
  });

  registerJobHandler('reindex', async (payload) => {
    const { reindexFamily } = await import('./archive.js');
    const result = await reindexFamily(String(payload.familyId));
    return result.message;
  });

  registerJobHandler('campaign', async (payload) => {
    const { executeCampaign } = await import('./reports.js');
    return executeCampaign(String(payload.campaignId));
  });

  registerJobHandler('report', async (payload) => {
    const { runScheduledReport } = await import('./reports.js');
    await runScheduledReport(String(payload.reportId));
    return 'scheduled report sent';
  });

  registerJobHandler('webhook_replay', async (payload) => {
    const { replayStoredWebhook } = await import('../routes/payments.js');
    return replayStoredWebhook(String(payload.webhookId));
  });
}
