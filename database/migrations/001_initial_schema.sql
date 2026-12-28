-- ============================================================================
-- ENE V1 — Initial PostgreSQL / Supabase Migration
-- File: database/migrations/001_initial_schema.sql
--
-- Notes:
--   * Idempotent: safe to re-run in Supabase SQL Editor or migration runner.
--   * Strict Row Level Security (RLS) is enabled on EVERY table.
--   * Live player (x, y) coordinates are NEVER stored in PostgreSQL; real-time
--     positions live strictly in Colyseus authoritative memory.
--   * Authoritative game writes (sessions, mission_results, clues, awards)
--     are performed by the multiplayer server using SUPABASE_SERVICE_ROLE_KEY.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. PROFILES
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT NOT NULL DEFAULT 'Friend' CHECK (char_length(username) BETWEEN 1 AND 24),
  avatar_id TEXT NOT NULL DEFAULT 'fox',
  outfit_id TEXT NOT NULL DEFAULT 'classic',
  hat_id TEXT NOT NULL DEFAULT 'none',
  preferences JSONB NOT NULL DEFAULT '{"musicEnabled": true, "sfxEnabled": true, "volume": 0.5}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE OR REPLACE FUNCTION public.ene_touch_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.ene_touch_updated_at();

-- ----------------------------------------------------------------------------
-- 2. GAME_SESSIONS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.game_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  episode_id TEXT NOT NULL DEFAULT 'the-seventh-guest',
  room_code TEXT NOT NULL,
  owner_id TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('lobby', 'active', 'completed', 'abandoned')),
  ending_choice TEXT CHECK (ending_choice IN ('take_treasure', 'open_tomorrow') OR ending_choice IS NULL),
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_game_sessions_room_code ON public.game_sessions (room_code);
CREATE INDEX IF NOT EXISTS idx_game_sessions_status ON public.game_sessions (status);
CREATE INDEX IF NOT EXISTS idx_game_sessions_started_at ON public.game_sessions (started_at DESC);

-- ----------------------------------------------------------------------------
-- 3. SESSION_PLAYERS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.session_players (
  session_id UUID NOT NULL REFERENCES public.game_sessions(id) ON DELETE CASCADE,
  player_id TEXT NOT NULL,
  display_name TEXT NOT NULL DEFAULT 'Friend',
  character_id TEXT NOT NULL DEFAULT 'fox',
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  disconnected_at TIMESTAMPTZ,
  participation_status TEXT NOT NULL DEFAULT 'active'
    CHECK (participation_status IN ('active', 'reconnecting', 'left', 'completed')),
  PRIMARY KEY (session_id, player_id)
);

CREATE INDEX IF NOT EXISTS idx_session_players_player ON public.session_players (player_id);

-- ----------------------------------------------------------------------------
-- 4. MISSION_RESULTS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.mission_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES public.game_sessions(id) ON DELETE CASCADE,
  player_id TEXT NOT NULL,
  mission_id TEXT NOT NULL,
  score INTEGER NOT NULL DEFAULT 0 CHECK (score >= 0),
  completion_status TEXT NOT NULL CHECK (completion_status IN ('success', 'failed')),
  completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_mission_results_session ON public.mission_results (session_id);
CREATE INDEX IF NOT EXISTS idx_mission_results_player ON public.mission_results (player_id);

-- ----------------------------------------------------------------------------
-- 5. CLUE_COLLECTIONS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.clue_collections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES public.game_sessions(id) ON DELETE CASCADE,
  clue_id TEXT NOT NULL,
  unlocked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (session_id, clue_id)
);

CREATE INDEX IF NOT EXISTS idx_clue_collections_session ON public.clue_collections (session_id);

-- ----------------------------------------------------------------------------
-- 6. ACHIEVEMENTS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.achievements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id TEXT NOT NULL,
  session_id UUID NOT NULL REFERENCES public.game_sessions(id) ON DELETE CASCADE,
  achievement_type TEXT NOT NULL,
  unlocked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (session_id, player_id, achievement_type)
);

CREATE INDEX IF NOT EXISTS idx_achievements_player ON public.achievements (player_id);

-- ----------------------------------------------------------------------------
-- 7. MEMORY_CARDS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.memory_cards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES public.game_sessions(id) ON DELETE CASCADE,
  episode_id TEXT NOT NULL DEFAULT 'the-seventh-guest',
  ending_choice TEXT NOT NULL CHECK (ending_choice IN ('take_treasure', 'open_tomorrow')),
  summary_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  image_reference TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (session_id)
);

-- ----------------------------------------------------------------------------
-- 8. FRIENDS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.friends (
  player_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  friend_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (player_id, friend_id),
  CHECK (player_id <> friend_id)
);

-- ----------------------------------------------------------------------------
-- 9. SESSION_FEEDBACK (privacy-conscious: no private chat content stored)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.session_feedback (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID REFERENCES public.game_sessions(id) ON DELETE SET NULL,
  player_id TEXT NOT NULL,
  favourite_activity TEXT,
  most_boring_activity TEXT,
  everyone_involved TEXT,
  easy_to_understand TEXT,
  would_play_again TEXT,
  suggestions TEXT CHECK (suggestions IS NULL OR char_length(suggestions) <= 600),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_session_feedback_created ON public.session_feedback (created_at DESC);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.game_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.session_players ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mission_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clue_collections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.memory_cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.friends ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.session_feedback ENABLE ROW LEVEL SECURITY;

-- Profiles: users can only read, create, and update their OWN profile
DROP POLICY IF EXISTS profiles_select_own ON public.profiles;
CREATE POLICY profiles_select_own ON public.profiles
  FOR SELECT USING (auth.uid() = id);

DROP POLICY IF EXISTS profiles_insert_own ON public.profiles;
CREATE POLICY profiles_insert_own ON public.profiles
  FOR INSERT WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS profiles_update_own ON public.profiles;
CREATE POLICY profiles_update_own ON public.profiles
  FOR UPDATE USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

-- Game sessions: readable by participants only
DROP POLICY IF EXISTS sessions_select_participant ON public.game_sessions;
CREATE POLICY sessions_select_participant ON public.game_sessions
  FOR SELECT USING (
    owner_id = auth.uid()::text OR EXISTS (
      SELECT 1 FROM public.session_players sp
      WHERE sp.session_id = game_sessions.id
        AND sp.player_id = auth.uid()::text
    )
  );

-- Session players: participants can read fellow members of their session
DROP POLICY IF EXISTS session_players_select_participant ON public.session_players;
CREATE POLICY session_players_select_participant ON public.session_players
  FOR SELECT USING (
    player_id = auth.uid()::text OR EXISTS (
      SELECT 1 FROM public.session_players sp
      WHERE sp.session_id = session_players.session_id
        AND sp.player_id = auth.uid()::text
    )
  );

-- Mission results: readable by session participants
DROP POLICY IF EXISTS mission_results_select_participant ON public.mission_results;
CREATE POLICY mission_results_select_participant ON public.mission_results
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.session_players sp
      WHERE sp.session_id = mission_results.session_id
        AND sp.player_id = auth.uid()::text
    )
  );

-- Clues: readable by session participants
DROP POLICY IF EXISTS clue_collections_select_participant ON public.clue_collections;
CREATE POLICY clue_collections_select_participant ON public.clue_collections
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.session_players sp
      WHERE sp.session_id = clue_collections.session_id
        AND sp.player_id = auth.uid()::text
    )
  );

-- Achievements: readable by owner
DROP POLICY IF EXISTS achievements_select_own ON public.achievements;
CREATE POLICY achievements_select_own ON public.achievements
  FOR SELECT USING (player_id = auth.uid()::text);

-- Memory cards: readable by session participants
DROP POLICY IF EXISTS memory_cards_select_participant ON public.memory_cards;
CREATE POLICY memory_cards_select_participant ON public.memory_cards
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.session_players sp
      WHERE sp.session_id = memory_cards.session_id
        AND sp.player_id = auth.uid()::text
    )
  );

-- Friends: users manage only their own friendships
DROP POLICY IF EXISTS friends_select_own ON public.friends;
CREATE POLICY friends_select_own ON public.friends
  FOR SELECT USING (auth.uid() = player_id OR auth.uid() = friend_id);

DROP POLICY IF EXISTS friends_insert_own ON public.friends;
CREATE POLICY friends_insert_own ON public.friends
  FOR INSERT WITH CHECK (auth.uid() = player_id);

DROP POLICY IF EXISTS friends_delete_own ON public.friends;
CREATE POLICY friends_delete_own ON public.friends
  FOR DELETE USING (auth.uid() = player_id);

-- Feedback: authenticated users can submit their own feedback (write-only for clients)
DROP POLICY IF EXISTS feedback_insert_own ON public.session_feedback;
CREATE POLICY feedback_insert_own ON public.session_feedback
  FOR INSERT WITH CHECK (player_id = auth.uid()::text);
