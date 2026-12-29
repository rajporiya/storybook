import mongoose, { Schema, Document, Types } from 'mongoose';

export type FamilyRole = 'Owner' | 'Admin' | 'Member';

export interface IFamilyMember {
  user: Types.ObjectId;
  role: FamilyRole;
  joinedAt: Date;
}

export interface IFamily extends Document {
  name: string;
  owner: Types.ObjectId;
  inviteCode: string;
  plan: 'free' | 'premium';
  /** Admin-only override in MB for the family's shared storage cap. */
  storageLimitMb?: number | null;
  members: IFamilyMember[];
  relations: Map<string, string>;
  createdAt: Date;
}

const FamilyMemberSchema = new Schema<IFamilyMember>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    role: { type: String, enum: ['Owner', 'Admin', 'Member'], default: 'Member' },
    joinedAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const FamilySchema = new Schema<IFamily>({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  owner: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  inviteCode: { type: String, required: true, unique: true, index: true },
  plan: { type: String, enum: ['free', 'premium'], default: 'free' },
  storageLimitMb: { type: Number, default: null, min: 0 },
  members: { type: [FamilyMemberSchema], default: [] },
  relations: { type: Map, of: String, default: () => new Map() },
  createdAt: { type: Date, default: Date.now },
});

export function makeInviteCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 8; i += 1) {
    code += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return code;
}

export const Family = mongoose.model<IFamily>('Family', FamilySchema);
