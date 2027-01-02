CREATE TABLE IF NOT EXISTS lyrictype.coach_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL REFERENCES lyrictype.profiles(user_id),
  attempted_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS coach_attempts_global_time ON lyrictype.coach_attempts(attempted_at DESC);
CREATE INDEX IF NOT EXISTS coach_attempts_user_time ON lyrictype.coach_attempts(user_id, attempted_at DESC);
