import mongoose, { Schema, Document, Types } from 'mongoose';

export type SubscriptionPlan = 'monthly' | 'yearly';
export type SubscriptionStatus = 'created' | 'active' | 'past_due' | 'cancelled' | 'halted' | 'expired';

export interface ISubscription extends Document {
  family: Types.ObjectId;
  user: Types.ObjectId;
  plan: SubscriptionPlan;
  status: SubscriptionStatus;
  razorpaySubscriptionId: string;
  razorpayPlanId: string;
  amount: number;
  currency: string;
  currentStart: Date;
  currentEnd: Date;
  cancelAtPeriodEnd: boolean;
  couponCode: string;
  createdAt: Date;
  updatedAt: Date;
}

const SubscriptionSchema = new Schema<ISubscription>(
  {
    family: { type: Schema.Types.ObjectId, ref: 'Family', required: true, index: true },
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    plan: { type: String, enum: ['monthly', 'yearly'], required: true },
    status: {
      type: String,
      enum: ['created', 'active', 'past_due', 'cancelled', 'halted', 'expired'],
      default: 'created',
      index: true,
    },
    razorpaySubscriptionId: { type: String, required: true, unique: true, index: true },
    razorpayPlanId: { type: String, default: '' },
    amount: { type: Number, required: true },
    currency: { type: String, default: 'INR' },
    currentStart: { type: Date, default: Date.now },
    currentEnd: { type: Date, default: () => new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) },
    cancelAtPeriodEnd: { type: Boolean, default: false },
    couponCode: { type: String, default: '' },
  },
  { timestamps: true },
);

SubscriptionSchema.index({ family: 1, createdAt: -1 });

export const Subscription = mongoose.model<ISubscription>('Subscription', SubscriptionSchema);
