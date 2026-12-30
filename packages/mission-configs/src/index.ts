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
    name: "Vivek",
    tagline: "The Director — 'Idhi cinema level ra!'",
    primaryColor: "#5C636E",
    secondaryColor: "#24272D",
    bellyColor: "#D6D9DF",
    accentColor: "#E06D3B",
  },
  {
    id: "kaushik",
    name: "Kaushik",
    tagline: "The Actor — Hero entry ready anytime",
    primaryColor: "#2F3542",
    secondaryColor: "#171A21",
    bellyColor: "#EAE6DF",
    accentColor: "#F6C15B",
  },
  {
    id: "karthik",
    name: "Karthik",
    tagline: "The Planner — Goa trip organizer (almost)",
    primaryColor: "#C84B3F",
    secondaryColor: "#6B241E",
    bellyColor: "#FCE8E2",
    accentColor: "#F4B95A",
  },
  {
    id: "uppi",
    name: "Uppi",
    tagline: "The Sound Guy — 'Audio clear unda bro?'",
    primaryColor: "#2A4B7C",
    secondaryColor: "#182B4A",
    bellyColor: "#DCE7F5",
    accentColor: "#5BB8A8",
  },
  {
    id: "shirley",
    name: "Shirley",
    tagline: "The Spark — Chaos + main-character energy",
    primaryColor: "#DFCAA8",
    secondaryColor: "#8A6D47",
    bellyColor: "#FFF8EC",
    accentColor: "#D96A52",
  },
  {
    id: "rishi",
    name: "Rishi",
    tagline: "Goa Driver — Aux cable & road-trip boss",
    primaryColor: "#6E7F47",
    secondaryColor: "#3D4726",
    bellyColor: "#E8E3C5",
    accentColor: "#E9A949",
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
