import bcrypt from 'bcryptjs'
import { Router } from 'express'
import { Types } from 'mongoose'
import { z } from 'zod'
import { requireAuth, requireKyc } from '../middleware/auth.js'
import { ActivityLog } from '../models/activity-log.js'
import { Beneficiary, beneficiaryRelationships, toPublicBeneficiary } from '../models/beneficiary.js'
import { Property, toPublicProperty } from '../models/property.js'
import { SupportRequest } from '../models/support-request.js'
import { toPublicUser, User } from '../models/user.js'
import { recordActivity } from '../services/activity.js'

export const protectedAppRouter = Router()

protectedAppRouter.use(requireAuth, requireKyc)

function toPublicActivity(activity: { _id: Types.ObjectId; action: string; description: string; createdAt: Date }) {
  return { id: activity._id.toString(), action: activity.action, description: activity.description, createdAt: activity.createdAt.toISOString() }
}

protectedAppRouter.get('/bootstrap', async (request, response) => {
  const user = request.authUser!
  const [properties, beneficiaries, activities] = await Promise.all([
    Property.find({ userId: user._id }).sort({ createdAt: -1 }),
    Beneficiary.find({ userId: user._id }).sort({ createdAt: -1 }),
    ActivityLog.find({ userId: user._id }).sort({ createdAt: -1 }).limit(100),
  ])
  const verified = properties.filter((property) => property.status === 'verified').length
  const verifying = properties.filter((property) => property.status === 'verifying')
  const total = properties.length

  response.json({
    user: toPublicUser(user),
    portfolio: { total, verified, verifying: verifying.length, protectionScore: total === 0 ? 0 : Math.round((verified / total) * 100), capacity: total * 8 },
    properties: properties.map(toPublicProperty),
    beneficiaries: beneficiaries.map(toPublicBeneficiary),
    activities: activities.map(toPublicActivity),
    notifications: verifying.map((property) => ({
      id: `property-${property._id.toString()}`, title: 'Vault verification in progress',
      message: `${property.title} is still being checked against its source record.`,
      createdAt: property.updatedAt.toISOString(), type: 'verification' as const,
    })),
  })
})

protectedAppRouter.get('/properties/:propertyId', async (request, response) => {
  if (!Types.ObjectId.isValid(request.params.propertyId)) {
    response.status(400).json({ error: 'Invalid property identifier', code: 'VALIDATION_ERROR' })
    return
  }
  const property = await Property.findOne({ _id: request.params.propertyId, userId: request.authUser!._id })
  if (!property) {
    response.status(404).json({ error: 'Property was not found', code: 'PROPERTY_NOT_FOUND' })
    return
  }
  response.json({ property: toPublicProperty(property) })
})

protectedAppRouter.post('/beneficiaries', async (request, response) => {
  const input = z.object({
    name: z.string().trim().min(2).max(120),
    relationship: z.enum(beneficiaryRelationships),
    walletAddress: z.string().trim().max(128).optional().transform((value) => value || null),
    email: z.string().trim().email().max(254).optional().or(z.literal('')).transform((value) => value || null),
  }).parse(request.body)
  const beneficiary = await Beneficiary.create({ userId: request.authUser!._id, ...input })
  await recordActivity(request.authUser!._id.toString(), 'beneficiary_added', `${beneficiary.name} added as a beneficiary`, { relationship: beneficiary.relationship })
  response.status(201).json({ beneficiary: toPublicBeneficiary(beneficiary) })
})

protectedAppRouter.delete('/beneficiaries/:beneficiaryId', async (request, response) => {
  if (!Types.ObjectId.isValid(request.params.beneficiaryId)) {
    response.status(400).json({ error: 'Invalid beneficiary identifier', code: 'VALIDATION_ERROR' })
    return
  }
  const beneficiary = await Beneficiary.findOneAndDelete({ _id: request.params.beneficiaryId, userId: request.authUser!._id })
  if (!beneficiary) {
    response.status(404).json({ error: 'Beneficiary was not found', code: 'BENEFICIARY_NOT_FOUND' })
    return
  }
  await recordActivity(request.authUser!._id.toString(), 'beneficiary_removed', `${beneficiary.name} removed from beneficiaries`)
  response.status(204).end()
})

protectedAppRouter.patch('/preferences', async (request, response) => {
  const input = z.object({
    language: z.enum(['en', 'hi']).optional(),
    notifications: z.object({ security: z.boolean().optional(), verification: z.boolean().optional(), activity: z.boolean().optional() }).optional(),
  }).refine((value) => value.language !== undefined || value.notifications !== undefined, 'No preference changes supplied').parse(request.body)
  const user = request.authUser!
  if (input.language) user.preferences.language = input.language
  if (input.notifications) {
    if (input.notifications.security !== undefined) user.preferences.notifications.security = input.notifications.security
    if (input.notifications.verification !== undefined) user.preferences.notifications.verification = input.notifications.verification
    if (input.notifications.activity !== undefined) user.preferences.notifications.activity = input.notifications.activity
  }
  user.markModified('preferences')
  await user.save()
  await recordActivity(user._id.toString(), 'preferences_updated', 'Notification or language preferences updated')
  response.json({ user: toPublicUser(user) })
})

protectedAppRouter.put('/wallet', async (request, response) => {
  const { walletAddress } = z.object({ walletAddress: z.union([
    z.string().trim().regex(/^0x[a-fA-F0-9]{40}$/, 'Enter a valid Ethereum wallet address'), z.null(),
  ]) }).parse(request.body)
  const user = request.authUser!
  user.walletAddress = walletAddress
  await user.save()
  await recordActivity(user._id.toString(), 'wallet_updated', walletAddress ? 'Wallet address linked to profile' : 'Wallet address removed from profile')
  response.json({ user: toPublicUser(user) })
})

protectedAppRouter.put('/password', async (request, response) => {
  const input = z.object({
    currentPassword: z.string().min(8).max(72),
    newPassword: z.string().min(8, 'New password must be at least 8 characters').max(72),
  }).refine((value) => value.currentPassword !== value.newPassword, { path: ['newPassword'], message: 'Choose a different password' }).parse(request.body)
  const user = await User.findById(request.authUser!._id).select('+passwordHash')
  if (!user?.passwordHash) {
    response.status(409).json({ error: 'This account does not use a password', code: 'PASSWORD_NOT_AVAILABLE' })
    return
  }
  if (!await bcrypt.compare(input.currentPassword, user.passwordHash)) {
    response.status(422).json({ error: 'Current password is incorrect', code: 'INVALID_PASSWORD' })
    return
  }
  user.passwordHash = await bcrypt.hash(input.newPassword, 12)
  await user.save()
  await recordActivity(user._id.toString(), 'password_changed', 'Account password changed')
  response.status(204).end()
})

protectedAppRouter.post('/support', async (request, response) => {
  const input = z.object({ subject: z.string().trim().min(3).max(120), message: z.string().trim().min(10).max(2000) }).parse(request.body)
  const supportRequest = await SupportRequest.create({ userId: request.authUser!._id, ...input, status: 'open' })
  await recordActivity(request.authUser!._id.toString(), 'support_requested', 'Support request submitted', { supportRequestId: supportRequest._id.toString() })
  response.status(201).json({ requestId: supportRequest._id.toString(), status: supportRequest.status })
})
