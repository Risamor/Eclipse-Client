CREATE TABLE IF NOT EXISTS eclipse_auth_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  username varchar(24) NOT NULL,
  username_normalized varchar(24) NOT NULL UNIQUE,
  password_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT eclipse_username_format CHECK (username ~ '^[A-Za-z0-9_]{3,24}$')
);

CREATE TABLE IF NOT EXISTS eclipse_auth_sessions (
  token_hash char(64) PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES eclipse_auth_users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz
);
CREATE INDEX IF NOT EXISTS eclipse_auth_sessions_user_idx ON eclipse_auth_sessions(user_id);
CREATE INDEX IF NOT EXISTS eclipse_auth_sessions_expiry_idx ON eclipse_auth_sessions(expires_at);

CREATE TABLE IF NOT EXISTS eclipse_auth_identities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES eclipse_auth_users(id) ON DELETE CASCADE,
  provider varchar(16) NOT NULL CHECK (provider IN ('discord', 'microsoft')),
  provider_user_id varchar(128) NOT NULL,
  linked_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, provider),
  UNIQUE (provider, provider_user_id)
);

CREATE TABLE IF NOT EXISTS eclipse_auth_rate_limits (
  key_hash char(64) PRIMARY KEY,
  window_bucket bigint NOT NULL,
  attempts integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS eclipse_auth_rate_limits_updated_idx ON eclipse_auth_rate_limits(updated_at);

