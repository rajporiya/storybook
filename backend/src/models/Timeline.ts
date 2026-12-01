import mongoose, { Schema, Document, Types } from 'mongoose';

export interface ITimelineEvent {
  _id?: Types.ObjectId;
  title: string;
  date: string;
  place: string;
  description: string;
  photo: string;
}

export interface ITimeline extends Document {
  family: Types.ObjectId;
  createdBy: Types.ObjectId;
  title: string;
  events: ITimelineEvent[];
  createdAt: Date;
}

const TimelineEventSchema = new Schema<ITimelineEvent>(
  {
    title: { type: String, required: true, trim: true, maxlength: 160 },
    date: { type: String, default: '' },
    place: { type: String, default: '', maxlength: 160 },
    description: { type: String, default: '', maxlength: 4000 },
    photo: { type: String, default: '' },
  },
  { _id: true },
);

const TimelineSchema = new Schema<ITimeline>({
  family: { type: Schema.Types.ObjectId, ref: 'Family', required: true, index: true },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  title: { type: String, required: true, trim: true, maxlength: 120 },
  events: { type: [TimelineEventSchema], default: [] },
  createdAt: { type: Date, default: Date.now },
});

export const Timeline = mongoose.model<ITimeline>('Timeline', TimelineSchema);
