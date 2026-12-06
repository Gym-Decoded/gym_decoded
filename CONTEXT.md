# Gym Decoded

A Czech fitness app (food diary, workouts, community, shop) that talks only to a self-hosted Supabase; all access rules live in the database (see [docs/architecture.md](docs/architecture.md)).

## Language

**Client request id**:
A UUID the app attaches to a user-initiated write; it stays the same across automatic and manual retries of that write and is unique per owner, so the server stores the write at most once.
_Avoid_: idempotency key, request token, nonce

**Pending deletion**:
A diary item the user deleted that is hidden at once but deleted on the server only when its undo window (5 s) ends, the user signs out, or the app restarts after a refresh; until then "Vrátit zpět" restores it. Day totals keep counting it until the server confirms the deletion.
_Avoid_: soft delete, trash, queued delete
