import mongoose, { Schema, Document, Types } from 'mongoose';

export type StoryStatus = 'pending' | 'approved' | 'rejected';

export interface IPublicStory extends Document {
  family: Types.ObjectId;
  memory: Types.ObjectId | null;
  publishedBy: Types.ObjectId;
  authorName: string;
  authorRole: string;
  title: string;
  body: string;
  excerpt: string;
  category: string;
  coverPhoto: string;
  status: StoryStatus;
  moderationNote: string;
  moderatedBy: string;
  heartsCount: number;
  views: number;
  createdAt: Date;
  publishedAt: Date | null;
}

const PublicStorySchema = new Schema<IPublicStory>(
  {
    family: { type: Schema.Types.ObjectId, ref: 'Family', required: true, index: true },
    memory: { type: Schema.Types.ObjectId, ref: 'Memory', default: null },
    publishedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    authorName: { type: String, default: 'A family storyteller', maxlength: 80 },
    authorRole: { type: String, default: '', maxlength: 120 },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    body: { type: String, required: true, trim: true, maxlength: 5000 },
    excerpt: { type: String, default: '', maxlength: 280 },
    category: { type: String, default: 'Family', maxlength: 60 },
    coverPhoto: { type: String, default: '' },
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending', index: true },
    moderationNote: { type: String, default: '', maxlength: 400 },
    moderatedBy: { type: String, default: '' },
    heartsCount: { type: Number, default: 0 },
    views: { type: Number, default: 0 },
    createdAt: { type: Date, default: Date.now },
    publishedAt: { type: Date, default: null },
  },
  { timestamps: false },
);

PublicStorySchema.index({ status: 1, publishedAt: -1 });
PublicStorySchema.index({ family: 1, createdAt: -1 });

export const PublicStory = mongoose.model<IPublicStory>('PublicStory', PublicStorySchema);
