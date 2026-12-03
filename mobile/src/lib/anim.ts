import { useState } from "react";
import { Animated } from "react-native";

/** Stable Animated.Value (like RN's useAnimatedValue, which react-native-web doesn't ship). */
export function useAnimValue(initial: number) {
  const [value] = useState(() => new Animated.Value(initial));
  return value;
}
