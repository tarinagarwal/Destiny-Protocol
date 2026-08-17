import { ActivityLog, type ActivityAction } from '../models/activity-log.js'

export async function recordActivity(
  userId: string,
  action: ActivityAction,
  description: string,
  metadata: Record<string, unknown> = {},
) {
  await ActivityLog.create({ userId, action, description, metadata })
}
