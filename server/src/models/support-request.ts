import { Schema, model, type Types } from 'mongoose'

export interface SupportRequestRecord {
  userId: Types.ObjectId
  subject: string
  message: string
  status: 'open' | 'closed'
  createdAt: Date
  updatedAt: Date
}

const supportRequestSchema = new Schema<SupportRequestRecord>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    subject: { type: String, required: true, trim: true, maxlength: 120 },
    message: { type: String, required: true, trim: true, maxlength: 2000 },
    status: { type: String, enum: ['open', 'closed'], required: true, default: 'open' },
  },
  { timestamps: true, versionKey: false },
)

supportRequestSchema.index({ userId: 1, createdAt: -1 })

export const SupportRequest = model<SupportRequestRecord>('SupportRequest', supportRequestSchema)
