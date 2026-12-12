import { afterAll, beforeAll, expect, it } from 'vitest'
import { anonClient, befriend, createUser, deleteUser, must, type TestUser } from './env'

let author: TestUser
let friend: TestUser
let stranger: TestUser

beforeAll(async () => {
  author = await createUser('post-author')
  friend = await createUser('post-friend')
  stranger = await createUser('post-stranger')
  await befriend(author, friend)
})

afterAll(async () => {
  await Promise.all([deleteUser(author), deleteUser(friend), deleteUser(stranger)])
})

it('publishes measured stats and private photos, with a concurrent daily limit', async () => {
  const { client } = author
  const exercises = must(await client.rpc('search_exercises', { p_limit: 200 }))
  const strength = exercises.find((e) => e.kind === 'strength')!
  const cardio = exercises.find((e) => e.kind === 'cardio' && e.cardio_type === 'walk_run')!
  const routine = must(await client.rpc('save_workout', {
    p_workout_id: null as unknown as number,
    p_name: 'Nohy a běh',
    p_exercises: [{ exercise_id: strength.id, sets: 1 }, { exercise_id: cardio.id }],
  }))

  const sessions: number[] = []
  for (let i = 0; i < 4; i++) {
    const started = must(await client.rpc('start_workout_session', { p_workout_id: routine }))
    const [set, run] = started.exercises
    must(await client.rpc('log_workout_set', { p_session_exercise_id: set!.id, p_load_kg: 100, p_reps: 5, p_set_number: 1 }))
    must(await client.rpc('log_cardio', { p_session_exercise_id: run!.id, p_duration_seconds: 600, p_distance_km: 2, p_avg_heart_rate: 150 }))
    must(await client.rpc('finish_workout_session', { p_session_id: started.id, p_aborted: false }))
    sessions.push(started.id)
  }
  const [first, ...others] = sessions as [number, ...number[]]

  const webp = 'UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA'
  const photo = `data:image/webp;base64,${webp}`
  const oversized = await client.rpc('publish_workout_post', { p_session_id: first, p_photo: 'A'.repeat(300377) })
  expect(oversized.error?.hint).toBe('workout_post_photo')

  const postId = must(await client.rpc('publish_workout_post', { p_session_id: first, p_caption: 'Povedený trénink', p_photo: webp }))
  expect(must(await client.rpc('publish_workout_post', { p_session_id: first }))).toBe(postId)
  expect(must(await client.rpc('get_workout_post_status', { p_session_id: first }))).toEqual({ post_id: postId, remaining: 1 })

  const competing = await Promise.all(others.map((id) => client.rpc('publish_workout_post', { p_session_id: id })))
  expect(competing.filter((result) => !result.error)).toHaveLength(1)
  expect(competing.filter((result) => result.error?.hint === 'workout_post_limit')).toHaveLength(2)

  const friendPosts = must(await friend.client.rpc('get_workout_posts', { p_author_id: author.id }))
  expect(friendPosts).toHaveLength(2)
  expect(friendPosts.find((post) => post.id === postId)).toMatchObject({
    workout_name: 'Nohy a běh', caption: 'Povedený trénink', has_photo: true,
    stats: { sets: 1, volume_kg: 500, cardio_seconds: 600, distance_km: 2, avg_heart_rate: 150 },
  })
  expect(must(await friend.client.rpc('get_workout_post_photo', { p_post_id: postId }))).toBe(photo)
  expect(must(await stranger.client.rpc('get_workout_posts', { p_author_id: author.id }))).toEqual([])
  expect((await stranger.client.rpc('get_workout_post_photo', { p_post_id: postId })).data).toBeNull()
  expect((await anonClient().rpc('get_workout_posts', {})).error).not.toBeNull()

  const likeArgs = { p_post_id: postId, p_liked: true }
  const reactions = await Promise.all([friend.client.rpc('set_workout_post_like', likeArgs), friend.client.rpc('set_workout_post_like', likeArgs)])
  expect(reactions.map(must)).toEqual([{ liked: true, like_count: 1 }, { liked: true, like_count: 1 }])
  const commentArgs = { p_post_id: postId, p_body: '  Skvělý trénink!  ', p_request_id: crypto.randomUUID() }
  const comments = await Promise.all([friend.client.rpc('add_workout_post_comment', commentArgs), friend.client.rpc('add_workout_post_comment', commentArgs)])
  const [comment, retry] = comments.map(must)
  expect(comment).toEqual(retry)
  expect(comment).toMatchObject({ comment: { user_id: friend.id, body: 'Skvělý trénink!' }, comment_count: 1 })
  expect(must(await client.rpc('get_workout_post_comments', { p_post_id: postId }))).toEqual([comment?.comment])
  expect(must(await client.rpc('get_workout_posts', {})).find((post) => post.id === postId)).toMatchObject({
    liked: false, like_count: 1, comment_count: 1,
  })

  const rootId = comment!.comment.id
  const replyArgs = { ...commentArgs, p_body: 'Díky!', p_parent_comment_id: rootId, p_request_id: crypto.randomUUID() }
  const reply = must(await client.rpc('add_workout_post_comment', replyArgs))
  expect(must(await client.rpc('add_workout_post_comment', replyArgs))).toEqual(reply)
  expect(reply).toMatchObject({ comment: { parent_comment_id: rootId, thread_id: rootId }, comment_count: 2, thread_reply_count: 1 })

  const followUpArgs = { ...replyArgs, p_body: 'Příště spolu?', p_parent_comment_id: reply.comment.id, p_request_id: crypto.randomUUID() }
  const followUp = must(await friend.client.rpc('add_workout_post_comment', followUpArgs))
  expect(followUp).toMatchObject({
    comment: { parent_comment_id: reply.comment.id, thread_id: rootId }, comment_count: 3, thread_reply_count: 2,
  })
  expect(must(await client.rpc('get_workout_post_comments', { p_post_id: postId }))).toEqual([{ ...comment!.comment, reply_count: 2 }])
  const threadArgs = { p_post_id: postId, p_thread_id: rootId }
  expect(must(await friend.client.rpc('get_workout_post_comments', threadArgs))).toEqual([followUp.comment, reply.comment])
  expect(must(await friend.client.rpc('get_workout_post_comments', { ...threadArgs, p_before_id: followUp.comment.id }))).toEqual([reply.comment])
  expect((await client.rpc('add_workout_post_comment', {
    ...replyArgs, p_post_id: friendPosts.find((post) => post.id !== postId)!.id, p_request_id: crypto.randomUUID(),
  })).error?.hint).toBe('workout_post_comment_unavailable')
  expect((await stranger.client.rpc('get_workout_post_comments', threadArgs)).error?.hint).toBe('workout_post_unavailable')
  expect((await stranger.client.rpc('add_workout_post_comment', followUpArgs)).error?.hint).toBe('workout_post_unavailable')

  expect((await stranger.client.rpc('set_workout_post_like', likeArgs)).error?.hint).toBe('workout_post_unavailable')
  expect((await stranger.client.rpc('add_workout_post_comment', commentArgs)).error?.hint).toBe('workout_post_unavailable')
  expect((await anonClient().rpc('get_workout_post_comments', { p_post_id: postId })).error).not.toBeNull()
  expect(must(await friend.client.rpc('set_workout_post_like', { ...likeArgs, p_liked: false }))).toEqual({ liked: false, like_count: 0 })

  await friend.client.rpc('delete_workout_post', { p_post_id: postId })
  expect(must(await client.rpc('get_workout_post_photo', { p_post_id: postId }))).toBe(photo)
  expect(must(await client.rpc('remove_friend', { p_user_id: friend.id }))).toBe(true)
  expect((await friend.client.rpc('get_workout_post_photo', { p_post_id: postId })).data).toBeNull()
  expect((await friend.client.rpc('get_workout_post_comments', { p_post_id: postId })).error?.hint).toBe('workout_post_unavailable')

  expect((await client.rpc('delete_workout_post', { p_post_id: postId })).error).toBeNull()
  expect((await client.rpc('publish_workout_post', { p_session_id: first })).error?.hint).toBe('workout_post_limit')
  expect(must(await client.rpc('get_workout_session', { p_session_id: first })).status).toBe('completed')
})
