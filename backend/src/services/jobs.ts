import { Job } from '../models/Job.js';

type JobHandler = (payload: any) => Promise<string | void>;

const handlers = new Map<string, JobHandler>();
let timer: ReturnType<typeof setInterval> | null = null;
let processing = false;

export function registerJobHandler(type: string, handler: JobHandler) {
  handlers.set(type, handler);
}

export function registeredJobTypes() {
  return [...handlers.keys()];
}

export async function enqueueJob(
  type: string,
  payload: Record<string, unknown> = {},
  options: { label?: string; runAt?: Date; maxAttempts?: number } = {},
) {
  try {
    return await Job.create({
      type,
      payload,
      label: options.label ?? '',
      runAt: options.runAt ?? new Date(),
      maxAttempts: options.maxAttempts ?? 3,
    });
  } catch (error) {
    console.warn('Could not enqueue job:', error);
    return null;
  }
}

export async function processJobs(limit = 5) {
  if (processing) return 0;
  processing = true;
  let processed = 0;
  try {
    for (let i = 0; i < limit; i += 1) {
      const job = await Job.findOneAndUpdate(
        { status: 'queued', runAt: { $lte: new Date() } },
        { $set: { status: 'running', startedAt: new Date() }, $inc: { attempts: 1 } },
        { sort: { runAt: 1 }, new: true },
      );
      if (!job) break;
      processed += 1;
      try {
        const handler = handlers.get(job.type);
        if (!handler) throw new Error(`No handler registered for job type "${job.type}"`);
        const result = await handler(job.payload ?? {});
        job.status = 'done';
        job.finishedAt = new Date();
        job.error = '';
        job.result = String(result ?? 'done').slice(0, 300);
      } catch (error: any) {
        job.error = String(error?.message ?? error).slice(0, 600);
        if (job.attempts >= job.maxAttempts) {
          job.status = 'failed';
          job.finishedAt = new Date();
        } else {
          job.status = 'queued';
          job.runAt = new Date(Date.now() + Math.min(60, 2 ** job.attempts) * 60 * 1000);
        }
      }
      await job.save().catch(() => undefined);
    }
  } catch (error) {
    console.warn('Job worker error:', error);
  } finally {
    processing = false;
  }
  return processed;
}

export function startJobWorker() {
  if (timer) return;
  timer = setInterval(() => {
    void processJobs();
  }, 4000);
  setTimeout(() => {
    void processJobs();
  }, 6000);
  console.log('Job worker started');
}

export function stopJobWorker() {
  if (timer) clearInterval(timer);
  timer = null;
}

export async function jobStats() {
  const rows = await Job.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]);
  const stats: Record<string, number> = { queued: 0, running: 0, done: 0, failed: 0, cancelled: 0 };
  for (const row of rows as any[]) stats[String(row._id)] = row.count;
  return stats;
}
