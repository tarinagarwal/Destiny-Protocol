import { Schema, model, type Types } from 'mongoose'

export const beneficiaryRelationships = ['spouse', 'child', 'parent', 'trustee'] as const
export type BeneficiaryRelationship = (typeof beneficiaryRelationships)[number]

export interface BeneficiaryRecord {
  userId: Types.ObjectId
  name: string
  relationship: BeneficiaryRelationship
  walletAddress: string | null
  email: string | null
  createdAt: Date
  updatedAt: Date
}

const beneficiarySchema = new Schema<BeneficiaryRecord>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    relationship: { type: String, enum: beneficiaryRelationships, required: true },
    walletAddress: { type: String, default: null, trim: true, maxlength: 128 },
    email: { type: String, default: null, lowercase: true, trim: true, maxlength: 254 },
  },
  { timestamps: true, versionKey: false },
)

beneficiarySchema.index({ userId: 1, createdAt: -1 })

export const Beneficiary = model<BeneficiaryRecord>('Beneficiary', beneficiarySchema)

export function toPublicBeneficiary(beneficiary: { _id: Types.ObjectId } & BeneficiaryRecord) {
  return {
    id: beneficiary._id.toString(), name: beneficiary.name, relationship: beneficiary.relationship,
    walletAddress: beneficiary.walletAddress, email: beneficiary.email, createdAt: beneficiary.createdAt.toISOString(),
  }
}
