import { supabase } from '../../utils/supabase'
import { unwrap } from '../errors'
import type { WorkoutShareStats } from '../workout-share'

export interface WorkoutPostLike {
  liked: boolean
  like_count: number
}

export interface WorkoutPost extends WorkoutPostLike {
  id: number
  user_id: string
  username: string
  display_name: string
  avatar_url: string | null
  workout_name: string
  performed_on: string
  stats: WorkoutShareStats
  caption: string
  has_photo: boolean
  published_at: string
  comment_count: number
}

export interface WorkoutPostComment {
  id: number
  user_id: string
  username: string
  display_name: string
  avatar_url: string | null
  body: string
  created_at: string
  thread_id: number | null
  parent_comment_id: number | null
  parent_username: string | null
  reply_count: number
}

export interface AddedWorkoutPostComment {
  comment: WorkoutPostComment
  comment_count: number
  thread_reply_count: number
}

export interface WorkoutPostStatus {
  post_id: number | null
  remaining: number
}

const PAGE_SIZE = 12
const COMMENTS_PAGE_SIZE = 20

export async function listWorkoutPosts(authorId?: string, beforeId?: number) {
  const rows = unwrap(await supabase.rpc('get_workout_posts', { p_author_id: authorId, p_before_id: beforeId }))
  const posts = rows.slice(0, PAGE_SIZE)
  return { posts, next: rows.length > PAGE_SIZE ? posts.at(-1)?.id : undefined }
}

export async function getWorkoutPostPhoto(postId: number) {
  return unwrap(await supabase.rpc('get_workout_post_photo', { p_post_id: postId }))
}

export async function getWorkoutPostStatus(sessionId: number) {
  return unwrap(await supabase.rpc('get_workout_post_status', { p_session_id: sessionId }))
}

export async function publishWorkoutPost(sessionId: number, caption: string, photo: Blob | null) {
  const encoded = photo ? await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '')
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(photo)
  }) : undefined
  return unwrap(await supabase.rpc('publish_workout_post', {
    p_session_id: sessionId,
    p_caption: caption,
    p_photo: encoded,
  }))
}

export async function deleteWorkoutPost(postId: number) {
  unwrap(await supabase.rpc('delete_workout_post', { p_post_id: postId }))
}

export async function setWorkoutPostLike(postId: number, liked: boolean) {
  return unwrap(await supabase.rpc('set_workout_post_like', { p_post_id: postId, p_liked: liked }))
}

export async function listWorkoutPostComments(postId: number, beforeId?: number, threadId?: number) {
  const rows = unwrap(await supabase.rpc('get_workout_post_comments', {
    p_post_id: postId, p_before_id: beforeId, p_thread_id: threadId,
  }))
  const comments = rows.slice(0, COMMENTS_PAGE_SIZE).reverse()
  return { comments, next: rows.length > COMMENTS_PAGE_SIZE ? comments[0]?.id : undefined }
}

export async function addWorkoutPostComment(requestId: string, postId: number, body: string, parentCommentId?: number) {
  return unwrap(await supabase.rpc('add_workout_post_comment', {
    p_post_id: postId, p_body: body, p_request_id: requestId, p_parent_comment_id: parentCommentId,
  }))
}
