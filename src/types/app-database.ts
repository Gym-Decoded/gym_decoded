import type { Database } from './database'
import type { DiaryDayData } from '../lib/api/diary'
import type { ProfileRows, ReferralChange, ReferralStatus, SuggestedTargets } from '../lib/api/settings'
import type { Cart, CatalogColor, OrderPayload } from '../lib/api/shop'
import type { FriendRequestItem, SharedSnapshot } from '../lib/api/social'
import type { SessionPayload } from '../lib/api/workouts'
import type { AddedWorkoutPostComment, WorkoutPost, WorkoutPostComment, WorkoutPostLike, WorkoutPostStatus } from '../lib/api/workout-posts'
import type { CoachingDay, CoachingOverview, CoachingProgress, CoachSearchResult } from '../lib/api/coaching'
import type { ActivitySummary } from '../lib/session'

type PublicSchema = Database['public']
type Functions = PublicSchema['Functions']
type ShopCatalog = PublicSchema['Views']['shop_catalog']

/** Payloads of the RPCs that build their result as jsonb; the generator can only type them as `Json`. */
interface JsonReturns {
  find_coach: CoachSearchResult | null
  get_coaching: CoachingOverview
  get_coaching_day: CoachingDay
  get_coaching_progress: CoachingProgress
  get_diary_day: DiaryDayData
  record_activity: ActivitySummary
  save_profile: ProfileRows
  suggest_nutrition_targets: SuggestedTargets | null
  get_shop_status: { sales_enabled: boolean }
  get_cart: Cart
  place_order: OrderPayload
  get_order: OrderPayload | null
  submit_withdrawal: { id: number; status: string }
  submit_complaint: { id: number; complaint_number: string }
  get_friend_requests: { received: FriendRequestItem[]; sent: FriendRequestItem[] }
  get_friends: SharedSnapshot[]
  get_friend_snapshot: SharedSnapshot | null
  preview_my_sharing: SharedSnapshot | null
  start_workout_session: SessionPayload
  get_active_workout_session: SessionPayload | null
  get_workout_session: SessionPayload | null
  pause_workout_session: SessionPayload
  resume_workout_session: SessionPayload
  finish_workout_session: SessionPayload
  get_workout_post_status: WorkoutPostStatus
  get_workout_posts: WorkoutPost[]
  get_workout_post_photo: string | null
  get_workout_post_comments: WorkoutPostComment[]
  add_workout_post_comment: AddedWorkoutPostComment
  set_workout_post_like: WorkoutPostLike
}

type ReferralFunctions = {
  get_my_referral_status: { Args: never; Returns: ReferralStatus | null }
  change_my_referral_code: { Args: { p_code: string; p_expected_code: string | null }; Returns: ReferralChange }
}

type TypedFunctions = Omit<Functions, keyof JsonReturns | keyof ReferralFunctions> & ReferralFunctions & {
  [Name in keyof JsonReturns]: Omit<Functions[Name], 'Returns'> & { Returns: JsonReturns[Name] }
}

type TypedViews = Omit<PublicSchema['Views'], 'shop_catalog'> & {
  shop_catalog: Omit<ShopCatalog, 'Row'> & { Row: Omit<ShopCatalog['Row'], 'colors'> & { colors: CatalogColor[] | null } }
}

/** The generated schema with typed JSON payloads; the type of every Supabase client in the app. */
export type AppDatabase = Omit<Database, 'public'> & {
  public: Omit<PublicSchema, 'Functions' | 'Views'> & { Functions: TypedFunctions; Views: TypedViews }
}
