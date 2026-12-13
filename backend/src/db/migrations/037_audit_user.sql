-- Who did it, not just the name they had at the time. The admin site shows one person's whole
-- history across organizations, and a name is not an identity: people are renamed, and two
-- people can share a name. Old rows keep their actor name and have no id.
ALTER TABLE audit_log ADD COLUMN IF NOT EXISTS user_id text;
CREATE INDEX IF NOT EXISTS audit_log_user ON audit_log (user_id, at DESC);
CREATE INDEX IF NOT EXISTS audit_log_at ON audit_log (at DESC);
