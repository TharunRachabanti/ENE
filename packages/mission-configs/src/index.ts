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
    id: "vivek",
    name: "Tharun",
    tagline: "Host & Director — 'Idhi cinema level ra!'",
    primaryColor: "#24272D",
    secondaryColor: "#14161A",
    bellyColor: "#3D424D",
    accentColor: "#E06D3B",
  },
  {
    id: "kaushik",
    name: "Kaushik",
    tagline: "The Actor — Blazer on, hero entry ready",
    primaryColor: "#262B34",
    secondaryColor: "#14171D",
    bellyColor: "#F2E6CE",
    accentColor: "#C87D4E",
  },
  {
    id: "karthik",
    name: "Karthik",
    tagline: "The Planner — Shades on, Goa mode activated",
    primaryColor: "#2B303A",
    secondaryColor: "#171A21",
    bellyColor: "#C6CAD0",
    accentColor: "#2C8E9B",
  },
  {
    id: "uppi",
    name: "Uppi",
    tagline: "The Sound Guy — Clean vibes, big smile",
    primaryColor: "#F0ECE4",
    secondaryColor: "#2A2E35",
    bellyColor: "#FFFFFF",
    accentColor: "#C97D4F",
  },
  {
    id: "shirley",
    name: "Shirley",
    tagline: "The Spark — Teal kurta & main-character energy",
    primaryColor: "#1F7C84",
    secondaryColor: "#134C52",
    bellyColor: "#E8D5B7",
    accentColor: "#C98556",
  },
  {
    id: "rishi",
    name: "Rishi",
    tagline: "Goa Driver — Plaid shirt & aux cable boss",
    primaryColor: "#505660",
    secondaryColor: "#262930",
    bellyColor: "#EAECEF",
    accentColor: "#C67E50",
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
  { id: "come_here", text: "Come here fast!", icon: "" },
  { id: "wait", text: "Wait ra!", icon: "" },
  { id: "found_something", text: "I found something!", icon: "" },
  { id: "help_me", text: "Bro help me!", icon: "" },
  { id: "look_behind", text: "Em jaruguthundi ikkada?!", icon: "" },
  { id: "lets_go", text: "Goa plan on! Let's go!", icon: "" },
  { id: "not_correct", text: "Trust the process!", icon: "" },
  { id: "lol", text: "LOL dead!", icon: "" },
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
  tagline: "Six friends. One villa. Zero cancelled plans.",
  estimatedMinutes: 35,
  openingLetter: [
    "Hey gang — finally, nobody cancelled.",
    "You made it to the villa. Seven chairs are set for six of you.",
    "Your 'seventh guest' left three clues hidden around the house.",
    "Find them before midnight... and yes, camera roll chey!",
  ],
  cluesRequired: 3,
} as const;
