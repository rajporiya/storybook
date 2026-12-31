import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IPrintOrder extends Document {
  family: Types.ObjectId | null;
  familyName: string;
  orderedByName: string;
  orderedByEmail: string;
  book: Types.ObjectId | null;
  bookTitle: string;
  product: 'memory_book' | 'canvas' | 'acrylic' | 'other';
  quantity: number;
  amount: number;
  currency: string;
  status: 'placed' | 'processing' | 'shipped' | 'delivered' | 'cancelled';
  paymentId: string;
  shipping: {
    name: string;
    phone: string;
    line1: string;
    line2: string;
    city: string;
    state: string;
    pincode: string;
    country: string;
  };
  trackingNumber: string;
  notes: string;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

const PrintOrderSchema = new Schema<IPrintOrder>(
  {
    family: { type: Schema.Types.ObjectId, ref: 'Family', default: null, index: true },
    familyName: { type: String, default: '', maxlength: 120 },
    orderedByName: { type: String, default: '', maxlength: 120 },
    orderedByEmail: { type: String, default: '', lowercase: true, maxlength: 160 },
    book: { type: Schema.Types.ObjectId, ref: 'Book', default: null },
    bookTitle: { type: String, default: '', maxlength: 200 },
    product: { type: String, enum: ['memory_book', 'canvas', 'acrylic', 'other'], default: 'memory_book' },
    quantity: { type: Number, default: 1, min: 1 },
    amount: { type: Number, default: 0, min: 0 },
    currency: { type: String, default: 'INR' },
    status: { type: String, enum: ['placed', 'processing', 'shipped', 'delivered', 'cancelled'], default: 'placed', index: true },
    paymentId: { type: String, default: '' },
    shipping: {
      name: { type: String, default: '' },
      phone: { type: String, default: '' },
      line1: { type: String, default: '' },
      line2: { type: String, default: '' },
      city: { type: String, default: '' },
      state: { type: String, default: '' },
      pincode: { type: String, default: '' },
      country: { type: String, default: 'India' },
    },
    trackingNumber: { type: String, default: '' },
    notes: { type: String, default: '', maxlength: 600 },
    createdBy: { type: String, default: '' },
  },
  { timestamps: true },
);

export const PrintOrder = mongoose.model<IPrintOrder>('PrintOrder', PrintOrderSchema);
