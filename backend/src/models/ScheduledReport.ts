import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IScheduledReport extends Document {
  name: string;
  frequency: 'weekly' | 'monthly' | 'daily';
  emails: string[];
  format: 'csv' | 'pdf' | 'both';
  section: 'kpi' | 'revenue' | 'moderation';
  active: boolean;
  nextRunAt: Date | null;
  lastRunAt: Date | null;
  lastRunId: Types.ObjectId | null;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

const ScheduledReportSchema = new Schema<IScheduledReport>(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    frequency: { type: String, enum: ['daily', 'weekly', 'monthly'], default: 'weekly' },
    emails: { type: [String], default: [] },
    format: { type: String, enum: ['csv', 'pdf', 'both'], default: 'both' },
    section: { type: String, enum: ['kpi', 'revenue', 'moderation'], default: 'kpi' },
    active: { type: Boolean, default: true },
    nextRunAt: { type: Date, default: null, index: true },
    lastRunAt: { type: Date, default: null },
    lastRunId: { type: Schema.Types.ObjectId, ref: 'ReportRun', default: null },
    createdBy: { type: String, default: '' },
  },
  { timestamps: true },
);

export const ScheduledReport = mongoose.model<IScheduledReport>('ScheduledReport', ScheduledReportSchema);
