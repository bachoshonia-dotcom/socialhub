export const REACTIONS = [
  { type: "LIKE", emoji: "👍", label: "Like", color: "text-brand" },
  { type: "LOVE", emoji: "❤️", label: "Love", color: "text-red-500" },
  { type: "HAHA", emoji: "😆", label: "Haha", color: "text-amber-500" },
  { type: "WOW", emoji: "😮", label: "Wow", color: "text-amber-500" },
  { type: "SAD", emoji: "😢", label: "Sad", color: "text-amber-500" },
  { type: "ANGRY", emoji: "😡", label: "Angry", color: "text-orange-600" },
] as const;
export type ReactionType = (typeof REACTIONS)[number]["type"];
export const reactionMeta = (t?: string | null) => REACTIONS.find((r) => r.type === t);

export const FEELINGS = [
  "😊 happy", "😍 loved", "😎 cool", "🥳 excited", "😴 tired", "🤒 sick",
  "😢 sad", "🙏 thankful", "💪 motivated", "🤔 thoughtful", "😋 hungry", "✈️ traveling",
];

export const STORY_FILTERS = [
  { id: "none", label: "Normal", css: "none" },
  { id: "grayscale", label: "B&W", css: "grayscale(1)" },
  { id: "sepia", label: "Sepia", css: "sepia(0.8)" },
  { id: "warm", label: "Warm", css: "saturate(1.4) hue-rotate(-10deg)" },
  { id: "cool", label: "Cool", css: "saturate(1.2) hue-rotate(20deg)" },
  { id: "vivid", label: "Vivid", css: "saturate(1.8) contrast(1.1)" },
  { id: "fade", label: "Fade", css: "contrast(0.8) brightness(1.15)" },
];
export const filterCss = (id?: string | null) => STORY_FILTERS.find((f) => f.id === id)?.css ?? "none";

export const STORY_BACKGROUNDS = ["#1877F2", "#E4405F", "#10B981", "#F59E0B", "#8B5CF6", "#111827", "linear-gradient(135deg,#667eea,#764ba2)", "linear-gradient(135deg,#f093fb,#f5576c)"];

export const MARKET_CATEGORIES = ["Vehicles", "Property", "Electronics", "Home & Garden", "Clothing", "Hobbies", "Sports", "Toys & Games", "Other"];
export const PAGE_CATEGORIES = ["Business", "Brand", "Community", "Artist", "Public Figure", "Entertainment", "Restaurant", "Education"];
export const EMOJIS = ["😀","😂","🥰","😍","😎","🤩","😉","😊","🙂","🤔","😮","😢","😭","😡","👍","👎","👏","🙏","💪","🔥","❤️","💙","🎉","✨","🌟","☕","🍕","⚽","🎵","📸"];

/** A user counts as online if their last heartbeat is newer than this (client heartbeats every 25s). */
export const ONLINE_WINDOW_MS = 90_000;
export const HEARTBEAT_MS = 25_000;
