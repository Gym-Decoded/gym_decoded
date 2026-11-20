// Daily cleanup of voice / photo capture drafts older than 30 days that are confirmed, discarded or failed:
// removes their media from storage and deletes the rows. Called by pg_cron (service role).

import { adminClient, json, requireServiceRole, serve } from '../_shared/supabase.ts'

serve(async (req) => {
  requireServiceRole(req)
  const admin = adminClient()
  const cutoff = new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString()

  let removed = 0
  for (;;) {
    const { data: drafts, error } = await admin
      .from('food_capture_drafts')
      .select('id, media_path')
      .in('status', ['confirmed', 'discarded', 'failed'])
      .lt('updated_at', cutoff)
      .limit(200)
    if (error) throw error
    if (!drafts || drafts.length === 0) break

    const paths = drafts.map((d) => d.media_path).filter((p): p is string => !!p)
    if (paths.length > 0) {
      const { error: storageError } = await admin.storage.from('meal-captures').remove(paths)
      if (storageError) throw storageError
    }
    const { error: deleteError } = await admin.from('food_capture_drafts').delete().in('id', drafts.map((d) => d.id))
    if (deleteError) throw deleteError
    removed += drafts.length
    if (drafts.length < 200) break
  }

  return json({ removed })
})
