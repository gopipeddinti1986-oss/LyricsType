CREATE SCHEMA IF NOT EXISTS lyrictype;
CREATE TABLE IF NOT EXISTS lyrictype.profiles (
  user_id text PRIMARY KEY,
  username text NOT NULL CHECK (char_length(username) BETWEEN 1 AND 60),
  bio text NOT NULL DEFAULT '' CHECK (char_length(bio) <= 300),
  preferences jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(preferences) = 'object'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS lyrictype.sessions (
  user_id text NOT NULL REFERENCES lyrictype.profiles(user_id),
  id uuid NOT NULL,
  song_id text NOT NULL,
  song_title text NOT NULL,
  song_artist text NOT NULL,
  mode text NOT NULL CHECK (mode IN ('normal','rhythm','challenge','practice')),
  metrics jsonb NOT NULL CHECK (jsonb_typeof(metrics) = 'object'),
  created_at timestamptz NOT NULL,
  PRIMARY KEY(user_id, id)
);
CREATE INDEX IF NOT EXISTS sessions_user_created ON lyrictype.sessions(user_id, created_at DESC);
CREATE TABLE IF NOT EXISTS lyrictype.favorites (
  user_id text NOT NULL REFERENCES lyrictype.profiles(user_id),
  song_id text NOT NULL,
  active boolean NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(user_id, song_id)
);
CREATE TABLE IF NOT EXISTS lyrictype.race_rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text UNIQUE NOT NULL CHECK (char_length(code) = 8),
  host_id text NOT NULL REFERENCES lyrictype.profiles(user_id),
  song_id text NOT NULL,
  target text NOT NULL,
  title text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  starts_at timestamptz,
  ends_at timestamptz,
  cancelled boolean NOT NULL DEFAULT false
);
CREATE INDEX IF NOT EXISTS race_host_created ON lyrictype.race_rooms(host_id, created_at DESC);
CREATE TABLE IF NOT EXISTS lyrictype.race_players (
  room_id uuid NOT NULL REFERENCES lyrictype.race_rooms(id),
  user_id text NOT NULL REFERENCES lyrictype.profiles(user_id),
  username text NOT NULL,
  progress integer NOT NULL DEFAULT 0 CHECK (progress BETWEEN 0 AND 100),
  accuracy integer NOT NULL DEFAULT 100 CHECK (accuracy BETWEEN 0 AND 100),
  wpm integer NOT NULL DEFAULT 0 CHECK (wpm >= 0),
  entered text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  left_at timestamptz,
  PRIMARY KEY(room_id, user_id)
);
CREATE TABLE IF NOT EXISTS lyrictype.coach_results (
  user_id text NOT NULL,
  session_id uuid NOT NULL,
  result jsonb,
  requested_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(user_id, session_id),
  FOREIGN KEY(user_id, session_id) REFERENCES lyrictype.sessions(user_id,id)
);
CREATE INDEX IF NOT EXISTS coach_user_requested ON lyrictype.coach_results(user_id, requested_at DESC);
