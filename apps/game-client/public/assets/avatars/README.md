# ENE Painted 2D Chibi Character Sprite Sheets

Each ENE crew member has a full hand-painted 2D character sheet sliced into transparent `160×160` sprite frames + a `256×256` bust portrait:

- `portrait.png` — Character Select, Friend Lobby, and Profile bust portrait
- `idle_0.png` .. `idle_3.png` — 4-frame breathing idle animation
- `run_0.png` .. `run_3.png` — 4-frame dynamic run/walk cycle
- `jump.png` — Jump / Dance / Surprise pose
- `attack.png` — Action / Wave pose
- `hurt.png` — Hurt / Mistake / Cry reaction
- `die.png` — Flop / Sleep / Dramatic Laugh pose

## Crew Folders
- `vivek/` — **Tharun** (Host & Director)
- `kaushik/` — **Kaushik** (The Actor)
- `karthik/` — **Karthik** (The Planner)
- `uppi/` — **Uppi** (The Sound Guy)
- `shirley/` — **Shirley** (The Spark)
- `rishi/` — **Rishi** (Goa Driver)

To slice a new matching 1:1 character sheet image into any slot:
```bash
python scripts/slice_character_sheet.py <path_to_sheet.png> <character_id>
```
