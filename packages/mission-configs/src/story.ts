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
    title: "Current Poindi!",
    symbol: "",
    durationMs: 9000,
    message: "Power cut! Keep calm — phone flashlights on, villa lanterns still glowing.",
  },
  {
    id: "mystery_phone",
    title: "Incoming Call: 'Bro 5 Mins'",
    symbol: "",
    durationMs: 6500,
    message: "It's that one friend who always cancels: 'Plan cancel aa? No wait, check the kitchen chairs!'",
  },
  {
    id: "robot_visitor",
    title: "Uninvited Chai Bot",
    symbol: "",
    durationMs: 9500,
    message: "A tiny brass robot rolled in looking for late-night samosas. Let him vibe.",
  },
  {
    id: "random_dance",
    title: "Aux Cable Takeover!",
    symbol: "",
    durationMs: 5000,
    message: "Somebody dropped a banger playlist — instant living room dance break!",
  },
  {
    id: "silly_transform",
    title: "Camera Filter Glitched!",
    symbol: "",
    durationMs: 8000,
    message: "Who turned on the bouncy filter? Everyone looks like a festival mascot now.",
  },
];

export const EPISODE_INTRO_SLIDES = [
  {
    id: "arrive",
    icon: "camera",
    title: "Finally, Nobody Cancelled.",
    text: "Six friends, one weekend villa, zero excuses. The porch lights flicker on as the whole gang drops their duffel bags inside.",
  },
  {
    id: "chairs",
    icon: "chair",
    title: "Seven Chairs for Six Friends",
    text: "In the Kitchen sits the dinner table — carefully set for six... plus one golden extra chair at the head. Who's the seventh guest?",
  },
  {
    id: "letter",
    icon: "mail",
    title: "The Envelope on the Table",
    text: `"Welcome, gang. Before the biryani cools down, find the three clues hidden in the Kitchen, Bedroom, and Garden. Camera roll chey — night just started."`,
  },
] as const;

export const FINALE_EMPTY_CHEST_MESSAGE =
  "You found every clue. Honestly? There's no treasure inside yet — you six are the whole story.";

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
    label: "Open the Box",
    buttonHint: "Keep tonight's chaotic film roll forever",
    icon: "camera",
    headline: "One Box Full of Madness",
    story:
      "Inside aren't gold coins — it's a warm polaroid strip of the six of you laughing right now, slightly blurry, smelling vaguely of burnt biryani.",
    reveal:
      "A note slips out: 'We mailed this from our future selves so you'd stop cancelling plans. There was never a seventh guest — that extra chair is for the next trip!'",
  },
  open_tomorrow: {
    id: "open_tomorrow",
    label: "Open Tomorrow's Door",
    buttonHint: "Save the best part for the next gang trip",
    icon: "door",
    headline: "Next Trip Confirmed",
    story:
      "The Mystery Room wall opens onto a breezy starlight balcony — and a folded postcard already dated for your next weekend getaway.",
    reveal:
      "The postcard reads: 'You picked the gang over the prize. This whole evening was sent by your own future selves. Goa plan? Officially back on!'",
  },
};

export const ACHIEVEMENT_DEFS: Record<
  AchievementId,
  { id: AchievementId; title: string; symbol: string; description: string }
> = {
  master_chef: {
    id: "master_chef",
    title: "Biryani Boss",
    symbol: "",
    description: "Survived The Impossible Dinner without setting off the smoke alarm.",
  },
  detective: {
    id: "detective",
    title: "Sharp Eye",
    symbol: "",
    description: "Caught every sneaky change in the Bedroom photo.",
  },
  artist: {
    id: "artist",
    title: "Short Film Director",
    symbol: "",
    description: "Turned wild doodles into living Garden legends.",
  },
  team_hero: {
    id: "team_hero",
    title: "Clutch Player",
    symbol: "",
    description: "Came through big during The Six Keys of Time finale.",
  },
  laughing_legend: {
    id: "laughing_legend",
    title: "Vibe Manager",
    symbol: "",
    description: "Kept the whole room laughing all night long.",
  },
  explorer: {
    id: "explorer",
    title: "Villa Roamer",
    symbol: "",
    description: "Checked every single room before anyone else.",
  },
  best_communicator: {
    id: "best_communicator",
    title: "Group Chat Admin",
    symbol: "",
    description: "Actually replied fast and kept the crew synced.",
  },
};
