-- Whether this account has a password at all. An account made with "Continue with Google" holds a random hash that
-- matches nothing, and could never "change" it: it sets its first one instead.
ALTER TABLE users ADD COLUMN IF NOT EXISTS has_password boolean NOT NULL DEFAULT true;
UPDATE users SET has_password = false WHERE google_sub IS NOT NULL;
