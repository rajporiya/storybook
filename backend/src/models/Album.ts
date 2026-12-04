import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IAlbumPhoto {
  _id?: Types.ObjectId;
  url: string;
  caption: string;
  date: string;
}

export interface IAlbum extends Document {
  family: Types.ObjectId;
  createdBy: Types.ObjectId;
  title: string;
  description: string;
  cover: string;
  photos: IAlbumPhoto[];
  createdAt: Date;
}

const AlbumPhotoSchema = new Schema<IAlbumPhoto>(
  {
    url: { type: String, required: true },
    caption: { type: String, default: '', maxlength: 600 },
    date: { type: String, default: '' },
  },
  { _id: true },
);

const AlbumSchema = new Schema<IAlbum>({
  family: { type: Schema.Types.ObjectId, ref: 'Family', required: true, index: true },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  title: { type: String, required: true, trim: true, maxlength: 120 },
  description: { type: String, default: '', maxlength: 600 },
  cover: { type: String, default: '' },
  photos: { type: [AlbumPhotoSchema], default: [] },
  createdAt: { type: Date, default: Date.now },
});

export const Album = mongoose.model<IAlbum>('Album', AlbumSchema);
