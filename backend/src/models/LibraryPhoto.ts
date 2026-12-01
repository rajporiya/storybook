import mongoose, { Schema, Document, Types } from 'mongoose';

export interface ILibraryPhoto extends Document {
  family: Types.ObjectId;
  createdBy: Types.ObjectId;
  photo: string;
  caption: string;
  folder: string;
  createdAt: Date;
}

const LibraryPhotoSchema = new Schema<ILibraryPhoto>({
  family: { type: Schema.Types.ObjectId, ref: 'Family', required: true, index: true },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  photo: { type: String, required: true },
  caption: { type: String, default: '', maxlength: 600 },
  folder: { type: String, default: 'Uncategorised', maxlength: 80 },
  createdAt: { type: Date, default: Date.now },
});

export const LibraryPhoto = mongoose.model<ILibraryPhoto>('LibraryPhoto', LibraryPhotoSchema);
