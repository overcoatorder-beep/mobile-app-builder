
import type { FilterId, TransitionId } from "./editor";
import type { Source } from "./sources";

export { cloudSource, type CloudVideoLike, originLabel, type Source, sourceByline } from "./sources";

// Example footage stands in for searching platforms and picking from the phone; videos fetched from a link are real.
export const sources: Source[] = [
  { id: "skate", title: "Golden hour ollie", creator: "@rollwithmika", origin: "tiktok", duration: 12, frame: require("../assets/clips/skate.jpg") },
  { id: "ramen", title: "Midnight ramen pull", creator: "Tokyo Bites", origin: "youtube", duration: 18, frame: require("../assets/clips/ramen.jpg") },
  { id: "neon", title: "Rain walk, Shibuya", creator: "Night Walks", origin: "youtube", duration: 24, frame: require("../assets/clips/neon.jpg") },
  { id: "surf", title: "Glass wave at dawn", creator: "@saltlines", origin: "tiktok", duration: 9, frame: require("../assets/clips/surf.jpg") },
  { id: "hike", title: "Above the clouds", creator: "Ridge Diaries", origin: "youtube", duration: 15, frame: require("../assets/clips/hike.jpg") },
  { id: "dance", title: "Studio spin", creator: "@amara.moves", origin: "tiktok", duration: 11, frame: require("../assets/clips/dance.jpg") },
  { id: "dog", title: "Biscuit at the beach", creator: "Your phone", origin: "device", duration: 8, frame: require("../assets/clips/dog.jpg") },
  { id: "latte", title: "Morning pour", creator: "Your phone", origin: "device", duration: 14, frame: require("../assets/clips/latte.jpg") },
];

// Clips made from cloud videos, remembered on this phone beside the projects that use them.
const kept = new Map<string, Source>();

export function sourceById(id: string): Source | undefined {
  return sources.find((s) => s.id === id) ?? kept.get(id);
}

export function rememberSource(source: Source): void {
  kept.set(source.id, source);
}

export function rememberedSources(): Source[] {
  return [...kept.values()];
}

export const music: { id: string; title: string; mood: string }[] = [
  { id: "low-tide", title: "Low Tide", mood: "Mellow" },
  { id: "side-street", title: "Side Street", mood: "Upbeat" },
  { id: "paper-planes", title: "Paper Planes", mood: "Playful" },
  { id: "afterglow", title: "Afterglow", mood: "Dreamy" },
];

// A filter is a wash of light over the frame.
export const filters: { id: FilterId; label: string; wash: string }[] = [
  { id: "none", label: "None", wash: "transparent" },
  { id: "warm", label: "Warm", wash: "rgba(255, 150, 40, 0.22)" },
  { id: "cool", label: "Cool", wash: "rgba(40, 130, 255, 0.22)" },
  { id: "dusk", label: "Dusk", wash: "rgba(150, 60, 220, 0.24)" },
  { id: "fade", label: "Fade", wash: "rgba(255, 255, 255, 0.18)" },
  { id: "noir", label: "Noir", wash: "rgba(0, 0, 0, 0.42)" },
];

export const transitions: { id: TransitionId; label: string }[] = [
  { id: "none", label: "Cut" },
  { id: "fade", label: "Fade" },
  { id: "slide", label: "Slide" },
  { id: "zoom", label: "Zoom" },
];
