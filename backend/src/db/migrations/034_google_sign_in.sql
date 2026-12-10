-- "Continue with Google" (owner, 2026-12-11). A Google account is known by Google's own id for it (the ID
-- token's `sub`), never by its e-mail alone: an address can change hands, the id cannot. One Google account,
-- one Kaho account. A Google account has no password: its hash is random and matches nothing.
ALTER TABLE users ADD COLUMN IF NOT EXISTS google_sub text UNIQUE CHECK (google_sub ~ '^[0-9A-Za-z_-]{1,255}$');
