import type {
  CookingVariant,
  DrawingVariant,
  MemoryVariant,
  MissionDefinition,
  MissionId,
} from "@ene/shared-types";

export const MISSION_DEFINITIONS: Record<MissionId, MissionDefinition> = {
  kitchen_impossible_dinner: {
    id: "kitchen_impossible_dinner",
    roomId: "kitchen",
    title: "The Impossible Dinner",
    subtitle: "Cooperative Kitchen Challenge",
    description:
      "The Recipe Reader holds cryptic ingredient riddles while the Ingredient Collector grabs items from the pantry before the soup explodes into colorful smoke!",
    instructions: [
      "Recipe Reader reads each riddle aloud (or via Chat).",
      "Ingredient Collector picks the matching ingredient.",
      "Watch out for the Chef's mid-game surprise twist!",
    ],
    durationSeconds: 120,
    clueRewardId: "clue_kitchen_recipe",
    clueRewardTitle: "Charred Recipe Note",
    clueRewardDescription: "A scribbled hint pointing toward the Bedroom photo wall!",
    roleLabels: {
      recipe_reader: "Recipe Reader",
      ingredient_collector: "Ingredient Collector",
      solo_all: "Chef (Solo Test)",
    },
  },
  bedroom_phantom_photo: {
    id: "bedroom_phantom_photo",
    roomId: "bedroom",
    title: "The Photograph That Never Happened",
    subtitle: "Observation & Memory Challenge",
    description:
      "Study the original bedroom photograph before it shifts. Spot every missing or swapped object to unlock the secret crescent drawer!",
    instructions: [
      "Memorize the original bedroom photo for 10 seconds.",
      "Tap 'Ready Early' when your team feels confident.",
      "Find all 4 differences together in the altered photo.",
    ],
    durationSeconds: 95,
    clueRewardId: "clue_bedroom_silver_key",
    clueRewardTitle: "Silver Crescent Key",
    clueRewardDescription: "Unlocks the secret drawer and reveals a clue for the Garden!",
    roleLabels: {
      detective: "Photo Detective",
      solo_all: "Detective (Solo Test)",
    },
  },
  garden_living_drawings: {
    id: "garden_living_drawings",
    roomId: "garden",
    title: "The Garden of Living Drawings",
    subtitle: "Creative Drawing & Guessing",
    description:
      "Sketch hilarious prompts so your friends can guess them — or toggle Shadow Matching if you'd rather not draw. Every right answer brings a prop to life in the Garden!",
    instructions: [
      "Artist draws the secret prompt (or everyone plays Shadow Match).",
      "Guessers type answers — case & tiny typos are forgiven!",
      "Complete 2 rounds to awaken living garden visitors.",
    ],
    durationSeconds: 150,
    clueRewardId: "clue_garden_sketch",
    clueRewardTitle: "Living Ink Leaf",
    clueRewardDescription: "A shimmering leaf clue leading back to the Mystery Room chest!",
    roleLabels: {
      artist: "Garden Artist",
      guesser: "Guesser",
      solo_all: "Artist & Guesser (Solo Test)",
    },
  },
};

export const COOKING_VARIANTS: CookingVariant[] = [
  {
    id: "midnight_biryani_broth",
    title: "Midnight Biryani Broth",
    twistAtStep: 2,
    twistMessage: "ACHOO! Chef sneezes — a cloud of turmeric swaps the next two steps!",
    ingredients: [
      { id: "onion", label: "Onion", symbol: "🧅", color: "#E8B7A6" },
      { id: "salt", label: "Salt", symbol: "🧂", color: "#EEF3F7" },
      { id: "honey", label: "Honey", symbol: "🍯", color: "#F6C15B" },
      { id: "chilli", label: "Chilli", symbol: "🌶️", color: "#DF5542" },
      { id: "lemon", label: "Lemon", symbol: "🍋", color: "#F7DC6F" },
      { id: "garlic", label: "Garlic", symbol: "🧄", color: "#F4EDE1" },
      { id: "mint", label: "Mint", symbol: "🌿", color: "#67B99A" },
      { id: "tomato", label: "Tomato", symbol: "🍅", color: "#E76F51" },
    ],
    steps: [
      { id: "s1", clue: "Tears of the chef (makes everyone cry!)", ingredientId: "onion" },
      { id: "s2", clue: "Snow from the highest mountain", ingredientId: "salt" },
      { id: "s3", clue: "Golden river guarded by bees", ingredientId: "honey" },
      { id: "s4", clue: "The angry red vegetable", ingredientId: "chilli" },
    ],
  },
  {
    id: "mystery_curry",
    title: "Grandma's Mystery Curry",
    twistAtStep: 2,
    twistMessage: "A cheeky tomato rolled off the counter! Double-check the updated recipe!",
    ingredients: [
      { id: "garlic", label: "Garlic", symbol: "🧄", color: "#F4EDE1" },
      { id: "lemon", label: "Lemon", symbol: "🍋", color: "#F7DC6F" },
      { id: "mint", label: "Mint", symbol: "🌿", color: "#67B99A" },
      { id: "tomato", label: "Tomato", symbol: "🍅", color: "#E76F51" },
      { id: "onion", label: "Onion", symbol: "🧅", color: "#E8B7A6" },
      { id: "salt", label: "Salt", symbol: "🧂", color: "#EEF3F7" },
      { id: "honey", label: "Honey", symbol: "🍯", color: "#F6C15B" },
      { id: "chilli", label: "Chilli", symbol: "🌶️", color: "#DF5542" },
    ],
    steps: [
      { id: "c1", clue: "Tiny white vampire repellent", ingredientId: "garlic" },
      { id: "c2", clue: "A sour yellow sun", ingredientId: "lemon" },
      { id: "c3", clue: "Leaves that make breath feel breezy", ingredientId: "mint" },
      { id: "c4", clue: "Blushing red berry pretending to be a veggie", ingredientId: "tomato" },
    ],
  },
];

export const MEMORY_VARIANTS: MemoryVariant[] = [
  {
    id: "midnight_tea_party",
    title: "The Midnight Tea Party",
    observeSeconds: 10,
    hotspots: [
      {
        id: "spot_lamp",
        label: "Bedside Lamp",
        x: 18,
        y: 34,
        radius: 12,
        changeKind: "color",
        hint: "Look at the lampshade glow!",
      },
      {
        id: "spot_clock",
        label: "Wall Clock",
        x: 50,
        y: 22,
        radius: 11,
        changeKind: "missing",
        hint: "Check the wall above the bed!",
      },
      {
        id: "spot_teddy",
        label: "Teddy Bear",
        x: 42,
        y: 56,
        radius: 12,
        changeKind: "moved",
        hint: "Who moved on the blanket?",
      },
      {
        id: "spot_teacup",
        label: "Teacup on Dresser",
        x: 82,
        y: 66,
        radius: 11,
        changeKind: "missing",
        hint: "Check the dresser on the right!",
      },
    ],
  },
  {
    id: "shifted_suitcases",
    title: "The Shifted Keepsakes",
    observeSeconds: 10,
    hotspots: [
      {
        id: "spot_hat",
        label: "Explorer Hat",
        x: 24,
        y: 72,
        radius: 12,
        changeKind: "missing",
        hint: "Check the chair on the bottom-left!",
      },
      {
        id: "spot_frame",
        label: "Photo Frame",
        x: 78,
        y: 24,
        radius: 12,
        changeKind: "color",
        hint: "Look closely at the gallery frame!",
      },
      {
        id: "spot_book",
        label: "Mystery Book",
        x: 62,
        y: 58,
        radius: 12,
        changeKind: "swapped",
        hint: "What rests on the right pillow/bed?",
      },
      {
        id: "spot_slippers",
        label: "Cozy Slippers",
        x: 52,
        y: 84,
        radius: 12,
        changeKind: "missing",
        hint: "Check the rug near the foot of the bed!",
      },
    ],
  },
];

export const DRAWING_VARIANTS: DrawingVariant[] = [
  {
    id: "silly_safari",
    title: "Silly Villa Visitors",
    rounds: [
      {
        id: "cat_chef",
        prompt: "Cat cooking biryani",
        aliases: ["cat cooking", "cat chef", "biryani cat", "chef cat", "cat"],
        hint: "A furry whisker chef stirring a big pot!",
        propType: "cat_chef",
      },
      {
        id: "elephant_umbrella",
        prompt: "Elephant with umbrella",
        aliases: ["elephant umbrella", "elephant", "umbrella elephant"],
        hint: "Big ears, long trunk, staying dry!",
        propType: "elephant_umbrella",
      },
    ],
    shadowRounds: [
      {
        id: "sh_elephant",
        silhouette: "elephant_umbrella",
        options: ["Elephant with umbrella", "Giraffe eating pizza", "Frog on a sofa", "Sleeping bear"],
        correctAnswer: "Elephant with umbrella",
        propType: "elephant_umbrella",
      },
      {
        id: "sh_cat",
        silhouette: "cat_chef",
        options: ["Dog driving a bus", "Cat cooking biryani", "Owl reading maps", "Penguin swimming"],
        correctAnswer: "Cat cooking biryani",
        propType: "cat_chef",
      },
    ],
  },
  {
    id: "party_parade",
    title: "Midnight Party Parade",
    rounds: [
      {
        id: "monkey_bike",
        prompt: "Monkey riding a bicycle",
        aliases: ["monkey bicycle", "monkey bike", "monkey", "cycling monkey"],
        hint: "Curly tail pedaling two wheels!",
        propType: "monkey_bike",
      },
      {
        id: "dino_tea",
        prompt: "Dinosaur drinking tea",
        aliases: ["dinosaur tea", "dino tea", "dinosaur", "dino"],
        hint: "Tiny arms holding a classy teacup!",
        propType: "dino_tea",
      },
    ],
    shadowRounds: [
      {
        id: "sh_monkey",
        silhouette: "monkey_bike",
        options: ["Monkey riding a bicycle", "Robot baking cake", "Duck with sunglasses", "Fox playing drums"],
        correctAnswer: "Monkey riding a bicycle",
        propType: "monkey_bike",
      },
      {
        id: "sh_dino",
        silhouette: "dino_tea",
        options: ["Whale in a bathtub", "Horse wearing boots", "Dinosaur drinking tea", "Rabbit juggling"],
        correctAnswer: "Dinosaur drinking tea",
        propType: "dino_tea",
      },
    ],
  },
];

export const FUNNY_MISTAKE_LINES = {
  kitchen: [
    "POOF! Purple glitter smoke fills the kitchen — someone sneezed!",
    "WHOA! That pot just burped a tiny rainbow bubble!",
    "Oops! Even the wooden spoon looks disappointed.",
    "Wrong ingredient! The soup briefly sang opera and settled down.",
  ],
  bedroom: [
    "Click! That spot didn't change — the furniture giggles softly.",
    "Nope! Wait... did that pillow just blink?",
    "Close guess! Check the edges of the photograph again.",
  ],
  garden: [
    "A bush rustles playfully — not quite that!",
    "Haha, nice guess! Squint sideways at the masterpiece!",
    "The fountain splashes a gentle hint: try another guess!",
  ],
} as const;

export const MISSION_LIST: MissionDefinition[] = [
  MISSION_DEFINITIONS.kitchen_impossible_dinner,
  MISSION_DEFINITIONS.bedroom_phantom_photo,
  MISSION_DEFINITIONS.garden_living_drawings,
];

export const GARDEN_PROP_SPOTS: Array<{ x: number; y: number }> = [
  { x: 350, y: 310 },
  { x: 890, y: 300 },
  { x: 465, y: 580 },
  { x: 815, y: 580 },
];

/** Fuzzy case-insensitive guess matcher forgiving small typos and partial key words. */
export function isGuessMatch(guess: string, prompt: string, aliases: string[] = []): boolean {
  const clean = (s: string) =>
    s
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, "")
      .replace(/\s+/g, " ")
      .trim();

  const g = clean(guess);
  if (g.length < 2) return false;

  const candidates = [prompt, ...aliases].map(clean);
  for (const cand of candidates) {
    if (g === cand) return true;
    if (cand.length >= 4 && g.includes(cand)) return true;
    // Word overlap: match if at least 2 meaningful words match (or 1 exact full alias)
    const candWords = cand.split(" ").filter((w) => w.length > 2);
    const guessWords = g.split(" ").filter((w) => w.length > 2);
    if (candWords.length >= 2) {
      const hits = candWords.filter((w) => guessWords.includes(w)).length;
      if (hits >= 2) return true;
    }
    if (levenshtein(g, cand) <= Math.max(1, Math.floor(cand.length * 0.2))) {
      return true;
    }
  }
  return false;
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const dp = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = 0; i <= a.length; i++) dp[i][0] = i;
  for (let j = 0; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[a.length][b.length];
}
