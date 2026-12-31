import mongoose, { Schema, Document, Types } from 'mongoose';

export interface ICoupon extends Document {
  code: string;
  description: string;
  percentOff: number;
  amountOffPaise: number;
  maxRedemptions: number;
  redeemed: number;
  expiresAt: Date | null;
  active: boolean;
  createdBy: Types.ObjectId | null;
  createdAt: Date;
}

const CouponSchema = new Schema<ICoupon>({
  code: { type: String, required: true, unique: true, uppercase: true, trim: true, index: true },
  description: { type: String, default: '', maxlength: 200 },
  percentOff: { type: Number, default: 0, min: 0, max: 100 },
  amountOffPaise: { type: Number, default: 0, min: 0 },
  maxRedemptions: { type: Number, default: 0, min: 0 },
  redeemed: { type: Number, default: 0, min: 0 },
  expiresAt: { type: Date, default: null },
  active: { type: Boolean, default: true },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  createdAt: { type: Date, default: Date.now },
});

export const Coupon = mongoose.model<ICoupon>('Coupon', CouponSchema);
