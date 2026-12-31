import mongoose, { Schema, Document } from 'mongoose';

export type JobStatus = 'queued' | 'running' | 'done' | 'failed' | 'cancelled';

/** Durable background work processed by the job worker (book builds, embeddings, campaigns, reports). */
export interface IJob extends Document {
  type: string;
  status: JobStatus;
  payload: Record<string, unknown>;
  attempts: number;
  maxAttempts: number;
  error: string;
  runAt: Date;
  startedAt: Date | null;
  finishedAt: Date | null;
  result: string;
  label: string;
  createdAt: Date;
  updatedAt: Date;
}

const JobSchema = new Schema<IJob>(
  {
    type: { type: String, required: true, index: true },
    status: { type: String, enum: ['queued', 'running', 'done', 'failed', 'cancelled'], default: 'queued', index: true },
    payload: { type: Schema.Types.Mixed, default: {} },
    attempts: { type: Number, default: 0 },
    maxAttempts: { type: Number, default: 3 },
    error: { type: String, default: '', maxlength: 600 },
    runAt: { type: Date, default: Date.now, index: true },
    startedAt: { type: Date, default: null },
    finishedAt: { type: Date, default: null },
    result: { type: String, default: '', maxlength: 300 },
    label: { type: String, default: '', maxlength: 200 },
  },
  { timestamps: true },
);

JobSchema.index({ status: 1, runAt: 1 });
JobSchema.index({ createdAt: -1 });

export const Job = mongoose.model<IJob>('Job', JobSchema);
