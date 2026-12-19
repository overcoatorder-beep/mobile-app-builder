import { DarkTheme, DefaultTheme, type Theme } from "expo-router";
import { colorScheme, useColorScheme } from "nativewind";
import { type ColorValue, DynamicColorIOS, Platform, StyleSheet } from "react-native";

export { innerRadius, radius } from "./radius";

// Spacing steps in pt; the same names as the Tailwind spacing tokens.
export const space = { inline: 4, stack: 8, item: 12, inset: 16, margin: 20, group: 32, pause: 48, hero: 96 } as const;

// One device pixel: the width of every separator line (`border-hairline`, `h-hairline` in classes).
export const hairline = StyleSheet.hairlineWidth;

// Hex mirror of the RGB channels in global.css — change a token in both places.
export const palette = {
  light: {
    background: "#0b0c0e",
    foreground: "#f4f5f7",
    card: "#17191d",
    cardForeground: "#f4f5f7",
    primary: "#ede21a",
    primaryForeground: "#14150a",
    secondary: "#1f2227",
    secondaryForeground: "#f4f5f7",
    muted: "#1f2227",
    mutedForeground: "#a3a8b2",
    destructive: "#ff5a4f",
    destructiveForeground: "#1a0503",
    border: "#2a2d33",
    input: "#1f2227",
  },
  dark: {
    background: "#0b0c0e",
    foreground: "#f4f5f7",
    card: "#17191d",
    cardForeground: "#f4f5f7",
    primary: "#ede21a",
    primaryForeground: "#14150a",
    secondary: "#1f2227",
    secondaryForeground: "#f4f5f7",
    muted: "#1f2227",
    mutedForeground: "#a3a8b2",
    destructive: "#ff5a4f",
    destructiveForeground: "#1a0503",
    border: "#2a2d33",
    input: "#1f2227",
  },
} as const;

// Idea: the cutting room on a test card — near-black ground, the colour bars' yellow for the one thing you act on,
// footage carries every other colour, and a clip is always drawn as a strip of its own frames. Motion verb: cut.
// Track marks take the bars' cyan and magenta at one lightness.
export const track = { text: "#3cc6d4", audio: "#d777cf", voice: "#7fd48f", ink: "#0b0c0e" } as const;

// Timecode is a machine reading, so it alone is set in the system's mono design.
export const mono = Platform.select({ ios: "Menlo", android: "monospace", default: "ui-monospace, Menlo, monospace" });

export type ColorScheme = keyof typeof palette;
export type ThemeColors = (typeof palette)[ColorScheme];

// NativeWind's store is what `dark:` utilities read, so hook colors and utilities cannot disagree.
export function useAppColorScheme(): ColorScheme {
  return useColorScheme().colorScheme === "dark" ? "dark" : "light";
}

export function useThemeColors(): ThemeColors {
  return palette[useAppColorScheme()];
}

/**
 * A color with a light and a dark value, for style props on every platform (`DynamicColorIOS` throws on Android).
 *
 * iOS swaps it natively when the appearance changes. Android and web return the value for the scheme at the time
 * of the call, so call it while rendering a component that re-renders on a scheme change (one using `useThemeColors`).
 */
export function dynamicColor(light: string, dark: string): ColorValue {
  if (Platform.OS === "ios") return DynamicColorIOS({ light, dark });
  return colorScheme.get() === "dark" ? dark : light;
}

function navigationTheme(scheme: ColorScheme, base: Theme): Theme {
  const colors = palette[scheme];
  return {
    ...base,
    colors: {
      primary: colors.primary,
      background: colors.background,
      card: colors.card,
      text: colors.foreground,
      border: colors.border,
      notification: colors.destructive,
    },
  };
}

export const navigationThemes: Record<ColorScheme, Theme> = {
  light: navigationTheme("light", DefaultTheme),
  dark: navigationTheme("dark", DarkTheme),
};
