import { Schema, model, type Types } from 'mongoose'

export const propertyStatuses = ['verified', 'verifying'] as const
export type PropertyStatus = (typeof propertyStatuses)[number]

export interface PropertyRecord {
  userId: Types.ObjectId
  title: string
  location: string
  status: PropertyStatus
  parcelId: string | null
  area: string | null
  classification: string | null
  verificationNote: string | null
  createdAt: Date
  updatedAt: Date
}

const propertySchema = new Schema<PropertyRecord>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    location: { type: String, required: true, trim: true, maxlength: 300 },
    status: { type: String, enum: propertyStatuses, required: true, default: 'verifying', index: true },
    parcelId: { type: String, default: null, trim: true, maxlength: 120 },
    area: { type: String, default: null, trim: true, maxlength: 100 },
    classification: { type: String, default: null, trim: true, maxlength: 160 },
    verificationNote: { type: String, default: null, trim: true, maxlength: 400 },
  },
  { timestamps: true, versionKey: false },
)

propertySchema.index({ userId: 1, status: 1, createdAt: -1 })

export const Property = model<PropertyRecord>('Property', propertySchema)

export function toPublicProperty(property: { _id: Types.ObjectId } & PropertyRecord) {
  return {
    id: property._id.toString(), title: property.title, location: property.location, status: property.status,
    parcelId: property.parcelId, area: property.area, classification: property.classification,
    verificationNote: property.verificationNote, createdAt: property.createdAt.toISOString(),
    updatedAt: property.updatedAt.toISOString(),
  }
}
