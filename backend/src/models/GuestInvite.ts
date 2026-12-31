import mongoose, { Schema, Document, Types } from 'mongoose';

export type GuestAllowedKind = 'voice' | 'photo' | 'text';

export interface IGuestInvite extends Document {
  family: Types.ObjectId;
  createdBy: Types.ObjectId;
  createdByName: string;
  token: string;
  label: string;
  relationship: string;
  prompt: string;
  message: string;
  allowedKinds: GuestAllowedKind[];
  expiresAt: Date | null;
  maxUses: number;
  uses: number;
  revoked: boolean;
  createdAt: Date;
}

const GuestInviteSchema = new Schema<IGuestInvite>(
  {
    family: { type: Schema.Types.ObjectId, ref: 'Family', required: true, index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    createdByName: { type: String, default: '' },
    token: { type: String, required: true, unique: true, index: true },
    label: { type: String, default: '', maxlength: 80 },
    relationship: { type: String, default: '', maxlength: 80 },
    prompt: { type: String, default: '', maxlength: 400 },
    message: { type: String, default: '', maxlength: 600 },
    allowedKinds: {
      type: [{ type: String, enum: ['voice', 'photo', 'text'] }],
      default: ['voice', 'text', 'photo'],
    },
    expiresAt: { type: Date, default: null },
    maxUses: { type: Number, default: 0 },
    uses: { type: Number, default: 0 },
    revoked: { type: Boolean, default: false },
  },
  { timestamps: false },
);

GuestInviteSchema.index({ family: 1, createdAt: -1 });

export const GuestInvite = mongoose.model<IGuestInvite>('GuestInvite', GuestInviteSchema);
