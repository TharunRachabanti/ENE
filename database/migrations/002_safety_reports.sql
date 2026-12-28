-- ============================================================================
-- ENE V1 — Safety & Player Reports Migration
-- File: database/migrations/002_safety_reports.sql
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.player_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id TEXT NOT NULL,
  reported_player_id TEXT NOT NULL,
  reported_name TEXT NOT NULL DEFAULT 'Unknown',
  room_code TEXT,
  reason TEXT NOT NULL CHECK (char_length(reason) BETWEEN 1 AND 80),
  details TEXT CHECK (details IS NULL OR char_length(details) <= 500),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'reviewed', 'resolved')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_player_reports_created ON public.player_reports (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_player_reports_status ON public.player_reports (status);

ALTER TABLE public.player_reports ENABLE ROW LEVEL SECURITY;

-- Reports are write-only via client/server; moderators read using service role key.
DROP POLICY IF EXISTS player_reports_insert_own ON public.player_reports;
CREATE POLICY player_reports_insert_own ON public.player_reports
  FOR INSERT WITH CHECK (reporter_id = auth.uid()::text);
