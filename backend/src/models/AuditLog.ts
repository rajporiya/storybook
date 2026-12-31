import mongoose, { Schema, Document } from 'mongoose';

export interface IAuditLog extends Document {
  adminEmail: string;
  adminName: string;
  action: string;
  entityType: string;
  entityId?: string;
  label?: string;
  details?: Record<string, unknown>;
  before?: Record<string, unknown>;
  after?: Record<string, unknown>;
  method?: string;
  path?: string;
  statusCode?: number;
  createdAt: Date;
}

const AuditLogSchema = new Schema<IAuditLog>({
  adminEmail: { type: String, required: true, index: true },
  adminName: { type: String, default: '' },
  action: { type: String, required: true, index: true },
  entityType: { type: String, required: true, index: true },
  entityId: { type: String, default: '' },
  label: { type: String, default: '', maxlength: 240 },
  details: { type: Schema.Types.Mixed, default: {} },
  before: { type: Schema.Types.Mixed, default: null },
  after: { type: Schema.Types.Mixed, default: null },
  method: { type: String, default: '' },
  path: { type: String, default: '' },
  statusCode: { type: Number, default: 200 },
  createdAt: { type: Date, default: Date.now, index: true },
});

AuditLogSchema.index({ createdAt: -1 });

export const AuditLog = mongoose.model<IAuditLog>('AuditLog', AuditLogSchema);
