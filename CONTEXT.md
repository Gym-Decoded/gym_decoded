# Gym Decoded

A Czech fitness app (food diary, workouts, community, shop) that talks only to a self-hosted Supabase; all access rules live in the database (see [docs/architecture.md](docs/architecture.md)).

## Language

**Client request id**:
A UUID the app attaches to a user-initiated write; it stays the same across automatic and manual retries of that write and is unique per owner, so the server stores the write at most once.
_Avoid_: idempotency key, request token, nonce
