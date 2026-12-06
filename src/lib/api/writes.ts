import type { PostgrestError } from '@supabase/supabase-js'

/** A `.single()` result: `data` is the row whenever `error` is null. */
type SingleResult<T> = { data: T | null; error: PostgrestError | null }

/** Unique violation of a per-owner `*_client_request_idx` index, i.e. this write was already stored. */
function isRepeatedRequest(error: PostgrestError): boolean {
  return error.code === '23505' && /client_request/.test(`${error.message} ${error.details ?? ''}`)
}

function row<T>(result: SingleResult<T>): T {
  if (result.error) throw result.error
  return result.data as T
}

/**
 * Insert keyed by a client request id: a retry returns the row stored by the first attempt.
 * Any other unique violation stays an error.
 */
export async function insertOnce<T>(insert: PromiseLike<SingleResult<T>>, stored: () => PromiseLike<SingleResult<T>>): Promise<T> {
  const result = await insert
  if (result.error && isRepeatedRequest(result.error)) return row(await stored())
  return row(result)
}
