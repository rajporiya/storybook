import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IReportRun extends Document {
  report: Types.ObjectId | null;
  name: string;
  section: string;
  token: string;
  summary: Record<string, unknown>;
  rows: string;
  emailedTo: string[];
  createdAt: Date;
}

const ReportRunSchema = new Schema<IReportRun>({
  report: { type: Schema.Types.ObjectId, ref: 'ScheduledReport', default: null, index: true },
  name: { type: String, default: '' },
  section: { type: String, default: 'kpi' },
  token: { type: String, required: true, unique: true, index: true },
  summary: { type: Schema.Types.Mixed, default: {} },
  rows: { type: String, default: '' },
  emailedTo: { type: [String], default: [] },
  createdAt: { type: Date, default: Date.now, index: true },
});

export const ReportRun = mongoose.model<IReportRun>('ReportRun', ReportRunSchema);
