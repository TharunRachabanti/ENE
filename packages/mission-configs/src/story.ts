import type {
  AchievementId,
  CrossTeamClueInfo,
  EndingChoice,
  KeySymbol,
  SurpriseEventId,
} from "@ene/shared-types";

export interface KeySymbolDef {
  id: KeySymbol;
  label: string;
  symbol: string;
  color: string;
}

export const SIX_KEY_SYMBOLS: KeySymbolDef[] = [
  { id: "moon", label: "Moon", symbol: "☾", color: "#A7C7E7" },
  { id: "star", label: "Star", symbol: "★", color: "#F6C15B" },
  { id: "diamond", label: "Diamond", symbol: "◆", color: "#7FD1C8" },
  { id: "flower", label: "Flower", symbol: "✿", color: "#F4A4B4" },
  { id: "lightning", label: "Lightning", symbol: "⚡", color: "#F69B56" },
  { id: "sun", label: "Sun", symbol: "☀", color: "#FFE27A" },
];

export const CROSS_TEAM_INTEL: CrossTeamClueInfo[] = [
  {
    clueId: "clue_kitchen_recipe",
    sourceMissionId: "kitchen_impossible_dinner",
    title: "Charred Recipe Note",
    summary: "Pulled from the bubbling broth steam in the Kitchen.",
    targetMissionId: "bedroom_phantom_photo",
    crossTeamHint:
      "Kitchen → Bedroom Intel: Check the lampshade color, wall clock, and dresser edge in the photograph!",
  },
  {
    clueId: "clue_bedroom_silver_key",
    sourceMissionId: "bedroom_phantom_photo",
    title: "Silver Crescent Key",
    summary: "Found inside the secret crescent drawer in the Bedroom.",
    targetMissionId: "garden_living_drawings",
    crossTeamHint:
      "Bedroom → Garden Intel: The secret sketches hide silly visitors — animals with props like umbrellas, pots, or bicycles!",
  },
  {
    clueId: "clue_garden_sketch",
    sourceMissionId: "garden_living_drawings",
    title: "Living Ink Leaf",
    summary: "Awakened by imagination in the Garden.",
    targetMissionId: "kitchen_impossible_dinner",
    crossTeamHint:
      "Garden → Kitchen Intel: Listen carefully midway — the Chef always sneezes and swaps the final two steps!",
  },
];

export interface SurpriseEventDefinition {
  id: SurpriseEventId;
  title: string;
  symbol: string;
  durationMs: number;
  message: string;
}

export const SURPRISE_EVENTS: SurpriseEventDefinition[] = [
  {
    id: "power_outage",
    title: "Power Outage!",
    symbol: "🔦",
    durationMs: 9000,
    message: "Click! The villa lights flickered out — warm lanterns keep glowing around every friend!",
  },
  {
    id: "mystery_phone",
    title: "Mysterious Telephone Call",
    symbol: "☎️",
    durationMs: 6500,
    message: "BRRRING! A cheerful voice on the red phone whispers: 'Count the chairs in the kitchen again...'",
  },
  {
    id: "robot_visitor",
    title: "Unexpected Robot Visitor!",
    symbol: "🤖",
    durationMs: 9500,
    message: "Beep boop! A tiny brass butler bot rolled into the room looking for snacks!",
  },
  {
    id: "random_dance",
    title: "Spontaneous Dance Party!",
    symbol: "💃",
    durationMs: 5000,
    message: "The radio burst into a jazzy tune — everyone break into a happy dance!",
  },
  {
    id: "silly_transform",
    title: "Sparkly Hat Spell!",
    symbol: "✨",
    durationMs: 8000,
    message: "Poof! Glitter dust made everyone bounce with giant joyful sparkles!",
  },
];

export const EPISODE_INTRO_SLIDES = [
  {
    id: "arrive",
    icon: "🏡",
    title: "Six Friends. One Golden-Hour Villa.",
    text: "You followed a wax-sealed envelope to the warm hillside villa on the edge of town. The porch lanterns flicker on as your group steps inside together.",
  },
  {
    id: "chairs",
    icon: "🪑",
    title: "Seven Chairs for Six Guests",
    text: "In the Kitchen sits a grand dining table — set carefully for six friends... plus one glowing golden seventh chair waiting at the head of the table.",
  },
  {
    id: "letter",
    icon: "💌",
    title: "The Mysterious Invitation",
    text: `"Welcome, my six guests. I've been waiting for this evening. Your seventh guest has already visited the villa and hidden something inside it. Find all three clues before midnight."`,
  },
] as const;

export const FINALE_EMPTY_CHEST_MESSAGE =
  "You have found every clue. But the treasure doesn't exist yet. You are the ones who must create it.";

export const EPISODE_ENDINGS: Record<
  EndingChoice,
  {
    id: EndingChoice;
    label: string;
    buttonHint: string;
    icon: string;
    headline: string;
    story: string;
    reveal: string;
  }
> = {
  take_treasure: {
    id: "take_treasure",
    label: "Take the Treasure",
    buttonHint: "Claim the glowing box of shared memories",
    icon: "💎",
    headline: "A Chest Full of Laughs",
    story:
      "Inside the unlocked chest aren't gold coins — there's a warm photograph of the six of you laughing right now, framed with glitter ink and burnt soup stains.",
    reveal:
      "A note slips out: 'We sent this invitation from the future so you'd never forget tonight. There was never a seventh guest — the seventh chair is saved for your next adventure!'",
  },
  open_tomorrow: {
    id: "open_tomorrow",
    label: "Open Tomorrow's Door",
    buttonHint: "Save the magic for your next evening together",
    icon: "🚪",
    headline: "Tomorrow's Door Opens",
    story:
      "The Mystery Room wall parts to reveal a bright starlight balcony overlooking a brand-new horizon — and a folded postcard addressed to your next hangout night.",
    reveal:
      "The postcard reads: 'You chose each other over the prize. We sent this invitation from your own future selves. The seventh chair is always waiting for your next adventure!'",
  },
};

export const ACHIEVEMENT_DEFS: Record<
  AchievementId,
  { id: AchievementId; title: string; symbol: string; description: string }
> = {
  master_chef: {
    id: "master_chef",
    title: "Master Chef",
    symbol: "👨‍🍳",
    description: "Conquered The Impossible Dinner without blowing up the kitchen.",
  },
  detective: {
    id: "detective",
    title: "Detective",
    symbol: "🕵️",
    description: "Spotted the impossible shifts in the Bedroom photograph.",
  },
  artist: {
    id: "artist",
    title: "Artist",
    symbol: "🎨",
    description: "Brought wild imagination to life in the Garden.",
  },
  team_hero: {
    id: "team_hero",
    title: "Team Hero",
    symbol: "🦸",
    description: "Stepped up during The Six Keys of Time finale!",
  },
  laughing_legend: {
    id: "laughing_legend",
    title: "Laughing Legend",
    symbol: "😂",
    description: "Kept the whole villa smiling with emotes and good vibes.",
  },
  explorer: {
    id: "explorer",
    title: "Explorer",
    symbol: "🧭",
    description: "Wandered across the villa discovering hidden rooms.",
  },
  best_communicator: {
    id: "best_communicator",
    title: "Best Communicator",
    symbol: "💬",
    description: "Shared helpful clues and kept the crew connected.",
  },
};
