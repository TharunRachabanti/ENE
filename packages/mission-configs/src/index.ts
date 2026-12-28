import {
  type CharacterDefinition,
  type CharacterId,
  type EmoteDefinition,
  type EmoteId,
  type QuickMessageDefinition,
  type QuickMessageId,
} from "@ene/shared-types";

export {
  ALL_ROOM_IDS,
  BEDROOM_LAYOUT,
  GARDEN_LAYOUT,
  KITCHEN_LAYOUT,
  LIVING_ROOM_LAYOUT,
  MYSTERY_ROOM_LAYOUT,
  ROOM_LAYOUTS,
} from "./rooms.js";

export {
  COOKING_VARIANTS,
  DRAWING_VARIANTS,
  FUNNY_MISTAKE_LINES,
  GARDEN_PROP_SPOTS,
  MEMORY_VARIANTS,
  MISSION_DEFINITIONS,
  MISSION_LIST,
  isGuessMatch,
} from "./missions.js";

export {
  ACHIEVEMENT_DEFS,
  CROSS_TEAM_INTEL,
  EPISODE_ENDINGS,
  EPISODE_INTRO_SLIDES,
  FINALE_EMPTY_CHEST_MESSAGE,
  SIX_KEY_SYMBOLS,
  SURPRISE_EVENTS,
  type SurpriseEventDefinition,
} from "./story.js";

export const CHARACTERS: CharacterDefinition[] = [
  {
    id: "fox",
    name: "Foxy",
    tagline: "Curious & quick-witted",
    primaryColor: "#E06D3B",
    secondaryColor: "#A9441E",
    bellyColor: "#FFF2DF",
    accentColor: "#F6C26B",
  },
  {
    id: "panda",
    name: "Pando",
    tagline: "Calm snack strategist",
    primaryColor: "#F7F4EE",
    secondaryColor: "#2F3542",
    bellyColor: "#FFFFFF",
    accentColor: "#63B08A",
  },
  {
    id: "rabbit",
    name: "Pip",
    tagline: "Always spots the clue",
    primaryColor: "#F2D7DC",
    secondaryColor: "#C68F9E",
    bellyColor: "#FFF9FA",
    accentColor: "#8E7DBE",
  },
  {
    id: "cat",
    name: "Milo",
    tagline: "Mischief coordinator",
    primaryColor: "#7E8FA6",
    secondaryColor: "#4A596E",
    bellyColor: "#ECF1F6",
    accentColor: "#E9A949",
  },
  {
    id: "bear",
    name: "Barnaby",
    tagline: "Gives the best hugs",
    primaryColor: "#9B6A45",
    secondaryColor: "#684126",
    bellyColor: "#E7C9A9",
    accentColor: "#D9604F",
  },
  {
    id: "monkey",
    name: "Kiki",
    tagline: "First to dance on tables",
    primaryColor: "#B3743F",
    secondaryColor: "#6E431E",
    bellyColor: "#F3D3AE",
    accentColor: "#45B0A8",
  },
  {
    id: "dog",
    name: "Biscuit",
    tagline: "Loyal hype machine",
    primaryColor: "#DFB165",
    secondaryColor: "#9B6F2C",
    bellyColor: "#FFF4DC",
    accentColor: "#4E86C6",
  },
  {
    id: "penguin",
    name: "Waddles",
    tagline: "Cool under pressure",
    primaryColor: "#3D4F68",
    secondaryColor: "#1F2B3D",
    bellyColor: "#F8FAFC",
    accentColor: "#F08C4B",
  },
];

export const CHARACTER_BY_ID: Record<CharacterId, CharacterDefinition> = CHARACTERS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<CharacterId, CharacterDefinition>
);

export const QUICK_MESSAGES: QuickMessageDefinition[] = [
  { id: "come_here", text: "Come here!", icon: "👋" },
  { id: "wait", text: "Wait!", icon: "✋" },
  { id: "found_something", text: "I found something!", icon: "🔎" },
  { id: "help_me", text: "Help me!", icon: "🆘" },
  { id: "look_behind", text: "Look behind you!", icon: "👀" },
  { id: "lets_go", text: "Let's go!", icon: "🚀" },
  { id: "not_correct", text: "That's not correct!", icon: "🤔" },
  { id: "lol", text: "LOL!", icon: "😂" },
];

export const QUICK_MESSAGE_BY_ID: Record<QuickMessageId, QuickMessageDefinition> =
  QUICK_MESSAGES.reduce(
    (acc, msg) => {
      acc[msg.id] = msg;
      return acc;
    },
    {} as Record<QuickMessageId, QuickMessageDefinition>
  );

export const EMOTES: EmoteDefinition[] = [
  { id: "wave", label: "Wave", symbol: "👋", animation: "wave", durationMs: 2200 },
  { id: "laugh", label: "Laugh", symbol: "😂", animation: "laugh", durationMs: 2400 },
  { id: "dance", label: "Dance", symbol: "💃", animation: "dance", durationMs: 3200 },
  { id: "surprise", label: "Whoa", symbol: "😮", animation: "surprise", durationMs: 2000 },
  { id: "heart", label: "Heart", symbol: "❤️", animation: "wave", durationMs: 2200 },
  { id: "cry", label: "Cry", symbol: "😭", animation: "cry", durationMs: 2400 },
  { id: "angry", label: "Hmph", symbol: "😤", animation: "surprise", durationMs: 2000 },
  { id: "sleep", label: "Sleepy", symbol: "😴", animation: "idle", durationMs: 3000 },
];

export const EMOTE_BY_ID: Record<EmoteId, EmoteDefinition> = EMOTES.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<EmoteId, EmoteDefinition>
);

export const OUTFIT_LABELS = {
  classic: "Classic",
  cozy_sweater: "Cozy Sweater",
  adventure_vest: "Explorer Vest",
  party_jacket: "Party Jacket",
} as const;

export const ACCESSORY_LABELS = {
  none: "None",
  beret: "Beret",
  sunhat: "Sun Hat",
  beanie: "Beanie",
  party_hat: "Party Hat",
  glasses: "Round Glasses",
  bow: "Ribbon Bow",
} as const;

export const EPISODE_ONE = {
  id: "the-seventh-guest",
  title: "The Seventh Guest",
  tagline: "Six friends. One villa. One mysterious invitation.",
  estimatedMinutes: 35,
  openingLetter: [
    "Welcome, my six guests.",
    "I've been waiting for this evening.",
    "Your seventh guest has already visited the villa and hidden something inside it.",
    "Find out who sent the invitation before the clock runs out.",
  ],
  cluesRequired: 3,
} as const;
