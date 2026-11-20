// Sends due meal / water / workout / daily-check reminders as Web Push notifications.
// Called every 5 minutes by pg_cron (service role). Expired subscriptions (404 / 410) are removed.
// Env: VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (e.g. mailto:podpora@gymdecoded.com).
// Native iOS / Android tokens are stored too; add an FCM / APNs sender here once the mobile apps ship.

import webpush from 'npm:web-push@3.6.7'
import { adminClient, env, json, requireServiceRole, serve } from '../_shared/supabase.ts'

interface Subscription {
  id: number
  platform: 'web' | 'ios' | 'android'
  endpoint: string
  p256dh: string | null
  auth: string | null
}

serve(async (req) => {
  requireServiceRole(req)
  webpush.setVapidDetails(env('VAPID_SUBJECT'), env('VAPID_PUBLIC_KEY'), env('VAPID_PRIVATE_KEY'))

  const admin = adminClient()
  const { data: due, error } = await admin.rpc('claim_due_reminders')
  if (error) throw error

  let sent = 0
  const expired: number[] = []

  for (const reminder of due ?? []) {
    const payload = JSON.stringify({
      title: reminder.title,
      body: reminder.body,
      tag: `reminder-${reminder.kind}${reminder.meal ? `-${reminder.meal}` : ''}`,
      data: { kind: reminder.kind, meal: reminder.meal },
    })

    for (const sub of (reminder.subscriptions ?? []) as Subscription[]) {
      if (sub.platform !== 'web' || !sub.p256dh || !sub.auth) continue
      try {
        await webpush.sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, payload, {
          TTL: 3600,
        })
        sent++
      } catch (failure) {
        const status = (failure as { statusCode?: number }).statusCode
        if (status === 404 || status === 410) expired.push(sub.id)
        else console.error('Push failed', sub.id, failure)
      }
    }
  }

  if (expired.length > 0) await admin.from('push_subscriptions').delete().in('id', expired)
  return json({ reminders: due?.length ?? 0, sent, expired: expired.length })
})
