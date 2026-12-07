-- New friend requests reach the addressee through Realtime instead of a 3 s poll on every screen.
-- Realtime applies the "Participants can read their requests" policy, so only the two participants receive a row.
alter publication supabase_realtime add table public.friend_requests;
