import mongoose, { Schema, Document } from 'mongoose';

export interface IWebhookEvent extends Document {
  provider: string;
  event: string;
  signatureValid: boolean;
  payload: Record<string, unknown>;
  status: 'received' | 'processed' | 'failed' | 'replayed';
  error: string;
  createdAt: Date;
  processedAt: Date | null;
}

const WebhookEventSchema = new Schema<IWebhookEvent>({
  provider: { type: String, default: 'razorpay' },
  event: { type: String, default: '', index: true },
  signatureValid: { type: Boolean, default: false },
  payload: { type: Schema.Types.Mixed, default: {} },
  status: { type: String, enum: ['received', 'processed', 'failed', 'replayed'], default: 'received', index: true },
  error: { type: String, default: '', maxlength: 600 },
  createdAt: { type: Date, default: Date.now, index: true },
  processedAt: { type: Date, default: null },
});

export const WebhookEvent = mongoose.model<IWebhookEvent>('WebhookEvent', WebhookEventSchema);
