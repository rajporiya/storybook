import mongoose, { Schema, Document, Types } from 'mongoose';

export type InvoiceKind = 'upgrade' | 'subscription' | 'signup' | 'gift';
export type InvoiceStatus = 'paid' | 'created' | 'refunded' | 'failed';

export interface IInvoice extends Document {
  number: string;
  family: Types.ObjectId | null;
  user: Types.ObjectId | null;
  kind: InvoiceKind;
  status: InvoiceStatus;
  amount: number;
  currency: string;
  paymentId: string;
  orderId: string;
  subscriptionId: string;
  couponCode: string;
  notes: string;
  createdAt: Date;
  paidAt: Date | null;
}

const InvoiceSchema = new Schema<IInvoice>({
  number: { type: String, required: true, unique: true, index: true },
  family: { type: Schema.Types.ObjectId, ref: 'Family', default: null, index: true },
  user: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  kind: { type: String, enum: ['upgrade', 'subscription', 'signup', 'gift'], default: 'upgrade' },
  status: { type: String, enum: ['paid', 'created', 'refunded', 'failed'], default: 'paid' },
  amount: { type: Number, required: true },
  currency: { type: String, default: 'INR' },
  paymentId: { type: String, default: '' },
  orderId: { type: String, default: '' },
  subscriptionId: { type: String, default: '' },
  couponCode: { type: String, default: '' },
  notes: { type: String, default: '', maxlength: 400 },
  createdAt: { type: Date, default: Date.now },
  paidAt: { type: Date, default: null },
});

InvoiceSchema.index({ createdAt: -1 });

export const Invoice = mongoose.model<IInvoice>('Invoice', InvoiceSchema);
