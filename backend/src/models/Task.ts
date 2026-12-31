import mongoose, { Schema, Document, Types } from 'mongoose';

export interface ITask extends Document {
  family: Types.ObjectId | null;
  title: string;
  note: string;
  dueAt: Date | null;
  done: boolean;
  doneAt: Date | null;
  assignedTo: string;
  createdAt: Date;
}

const TaskSchema = new Schema<ITask>({
  family: { type: Schema.Types.ObjectId, ref: 'Family', default: null, index: true },
  title: { type: String, required: true, maxlength: 200 },
  note: { type: String, default: '', maxlength: 1000 },
  dueAt: { type: Date, default: null, index: true },
  done: { type: Boolean, default: false, index: true },
  doneAt: { type: Date, default: null },
  assignedTo: { type: String, default: '', maxlength: 160 },
  createdAt: { type: Date, default: Date.now },
});

TaskSchema.index({ done: 1, dueAt: 1 });

export const Task = mongoose.model<ITask>('Task', TaskSchema);
