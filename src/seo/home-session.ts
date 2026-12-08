import { paths } from '../router/paths'
import { authStorage, getSessionStorageKey, supabaseConfigured } from '../utils/supabase-config'

async function openDiaryForSignedInVisitor() {
  if (window.location.pathname !== '/' || !supabaseConfigured) return

  try {
    // Only load the auth client if there is a saved session to check.
    if (!authStorage.getItem(getSessionStorageKey())) return
    const { supabase } = await import('../utils/supabase')
    const { data, error } = await supabase.auth.getSession()
    if (!error && data.session) window.location.replace(`/${paths.diary}`)
  } catch {
    // If browser storage or auth is unavailable, keep the public page usable.
  }
}

void openDiaryForSignedInVisitor()
window.addEventListener('pageshow', (event) => {
  if (event.persisted) void openDiaryForSignedInVisitor()
})
