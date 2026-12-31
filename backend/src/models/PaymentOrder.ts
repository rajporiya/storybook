import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IPendingSignup {
  name: string;
  email: string;
  passwordHash: string;
  familyName?: string;
}

export interface IPaymentOrder extends Document {
  orderId: string;
  kind: 'signup' | 'upgrade' | 'subscription';
  userId?: Types.ObjectId | null;
  familyId?: Types.ObjectId | null;
  pending?: IPendingSignup | null;
  amount: number;
  currency: string;
  status: 'created' | 'paid';
  paymentId?: string | null;
  couponCode?: string;
  discountPaise?: number;
  subscriptionId?: string;
  createdAt: Date;
  paidAt?: Date | null;
}

const PendingSignupSchema = new Schema<IPendingSignup>(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, lowercase: true },
    passwordHash: { type: String, required: true },
    familyName: { type: String },
  },
  { _id: false },
);

const PaymentOrderSchema = new Schema<IPaymentOrder>({
  orderId: { type: String, required: true, unique: true, index: true },
  kind: { type: String, enum: ['signup', 'upgrade', 'subscription'], required: true },
  userId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  familyId: { type: Schema.Types.ObjectId, ref: 'Family', default: null },
  pending: { type: PendingSignupSchema, default: null },
  amount: { type: Number, required: true },
  currency: { type: String, required: true },
  status: { type: String, enum: ['created', 'paid'], default: 'created' },
  paymentId: { type: String, default: null },
  couponCode: { type: String, default: '' },
  discountPaise: { type: Number, default: 0 },
  subscriptionId: { type: String, default: '' },
  createdAt: { type: Date, default: Date.now },
  paidAt: { type: Date, default: null },
});

export const PaymentOrder = mongoose.model<IPaymentOrder>('PaymentOrder', PaymentOrderSchema);
