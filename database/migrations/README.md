# Database Migrations (Phase 5)

Supabase PostgreSQL migrations for `profiles`, `game_sessions`, `session_players`, `achievements`, `mission_results`, `clue_collections`, `memory_cards`, and `friends` will be placed here with full Row Level Security (RLS) policies in Phase 5.

Real-time player coordinates are managed exclusively in Colyseus memory and are never written per frame to PostgreSQL.
