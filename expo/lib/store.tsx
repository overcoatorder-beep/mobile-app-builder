import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";

import { type Clip, newId, type Project } from "./editor";
import { sourceById } from "./library";

const KEY = "reelcut.projects.v1";
const DAY = 86_400_000;

function clip(sourceId: string, start: number, duration: number, extra: Partial<Clip> = {}): Clip {
  return { id: newId(), sourceId, start, duration, filter: "none", transition: "none", ...extra };
}

function examples(): Project[] {
  const now = Date.now();
  return [
    {
      id: "ex-coast",
      name: "Coast weekend",
      clips: [
        clip("surf", 1, 5.5, { transition: "fade" }),
        clip("dog", 0, 4, { filter: "warm" }),
        clip("skate", 2, 6.5, { transition: "zoom" }),
        clip("hike", 3, 5),
      ],
      texts: [{ id: newId(), text: "48 hours by the sea", at: 0.5, duration: 3 }],
      musicId: "low-tide",
      playhead: 7.4,
      updatedAt: now - 3 * 3_600_000,
      example: true,
    },
    {
      id: "ex-ramen",
      name: "Ramen night",
      clips: [clip("neon", 4, 6, { filter: "cool", transition: "slide" }), clip("ramen", 0, 9)],
      texts: [],
      musicId: "side-street",
      playhead: 0,
      updatedAt: now - 2 * DAY,
      example: true,
    },
    {
      id: "ex-studio",
      name: "Studio spin, take 3",
      clips: [clip("dance", 0, 11, { filter: "fade" })],
      texts: [{ id: newId(), text: "one more time", at: 6, duration: 2.5 }],
      musicId: null,
      playhead: 3,
      updatedAt: now - 9 * DAY,
      example: true,
    },
  ];
}

interface Store {
  projects: Project[];
  create: (sourceId: string) => string;
  addClip: (projectId: string, sourceId: string) => void;
  update: (projectId: string, change: (project: Project) => Project) => void;
  /** Removes a project and returns the way to put it back. */
  remove: (projectId: string) => () => void;
  /** Removes the example projects and returns the way to put them back. */
  clearExamples: () => () => void;
}

const Context = createContext<Store | null>(null);

function sourceClip(sourceId: string): Clip {
  return clip(sourceId, 0, sourceById(sourceId)?.duration ?? 5);
}

export function ProjectsProvider({ children }: { children: ReactNode }) {
  // The examples draw at once; what was saved on this phone replaces them as soon as it is read.
  const [projects, setProjects] = useState<Project[]>(examples);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((saved) => {
        if (saved) setProjects(JSON.parse(saved) as Project[]);
      })
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, []);

  useEffect(() => {
    if (!loaded) return;
    const timer = setTimeout(() => {
      AsyncStorage.setItem(KEY, JSON.stringify(projects)).catch(() => {});
    }, 300);
    return () => clearTimeout(timer);
  }, [projects, loaded]);

  const create = useCallback((sourceId: string) => {
    const id = newId();
    const project: Project = {
      id,
      name: sourceById(sourceId)?.title ?? "New video",
      clips: [sourceClip(sourceId)],
      texts: [],
      musicId: null,
      playhead: 0,
      updatedAt: Date.now(),
    };
    setProjects((all) => [project, ...all]);
    return id;
  }, []);

  const update = useCallback((projectId: string, change: (project: Project) => Project) => {
    setProjects((all) => all.map((p) => (p.id === projectId ? change(p) : p)));
  }, []);

  const addClip = useCallback(
    (projectId: string, sourceId: string) =>
      update(projectId, (p) => ({ ...p, clips: [...p.clips, sourceClip(sourceId)], updatedAt: Date.now() })),
    [update],
  );

  const remove = useCallback((projectId: string) => {
    let before: Project[] = [];
    setProjects((all) => {
      before = all;
      return all.filter((p) => p.id !== projectId);
    });
    return () => setProjects(before);
  }, []);

  const clearExamples = useCallback(() => {
    let gone: Project[] = [];
    setProjects((all) => {
      gone = all.filter((p) => p.example);
      return all.filter((p) => !p.example);
    });
    return () => setProjects((all) => [...all, ...gone]);
  }, []);

  const value = useMemo(
    () => ({ projects, create, addClip, update, remove, clearExamples }),
    [projects, create, addClip, update, remove, clearExamples],
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useProjects(): Store {
  const store = useContext(Context);
  if (!store) throw new Error("useProjects needs ProjectsProvider");
  return store;
}

/** "3 hours ago", "2 days ago": when a project was last touched. */
export function edited(at: number, now: number = Date.now()): string {
  const minutes = Math.max(0, Math.round((now - at) / 60_000));
  if (minutes < 1) return "Edited just now";
  if (minutes < 60) return `Edited ${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `Edited ${hours} ${hours === 1 ? "hour" : "hours"} ago`;
  const days = Math.round(hours / 24);
  return `Edited ${days} ${days === 1 ? "day" : "days"} ago`;
}
