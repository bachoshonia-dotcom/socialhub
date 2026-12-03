import { useColorScheme } from "react-native";

/** Same design tokens as the web app (tailwind.config.ts / globals.css). */
const light = {
  brand: "#1877F2",
  brandSoft: "#E7F3FF",
  bg: "#F0F2F5",
  card: "#FFFFFF",
  text: "#18191A",
  muted: "#65676B",
  border: "#E4E6EB",
  secondary: "#F0F2F5",
  danger: "#E11D48",
  success: "#10B981",
  online: "#31A24C",
};
const dark: typeof light = {
  brand: "#2D88FF",
  brandSoft: "#263951",
  bg: "#18191A",
  card: "#242526",
  text: "#E4E6EB",
  muted: "#B0B3B8",
  border: "#3A3B3C",
  secondary: "#3A3B3C",
  danger: "#FB7185",
  success: "#34D399",
  online: "#31A24C",
};
export type Colors = typeof light;
export const STORY_RING = ["#F59E0B", "#EC4899", "#8B5CF6", "#1877F2"] as const;
export const BRAND_GRADIENT = ["#1877F2", "#4F6BFF", "#8B5CF6"] as const;

export function useColors(): Colors {
  return useColorScheme() === "dark" ? dark : light;
}

export const radius = { card: 16, pill: 999 };
