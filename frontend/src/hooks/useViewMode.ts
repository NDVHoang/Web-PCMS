import { useState, useEffect } from "react";

export type ViewMode = "GRID" | "LIST";

export function useViewMode(storageKey: string, defaultMode: ViewMode = "GRID") {
  const [viewMode, setViewMode] = useState<ViewMode>(defaultMode);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const savedMode = localStorage.getItem(storageKey) as ViewMode;
      if (savedMode === "GRID" || savedMode === "LIST") {
        setViewMode(savedMode);
      }
    }
  }, [storageKey]);

  const toggleViewMode = (mode: ViewMode) => {
    setViewMode(mode);
    if (typeof window !== "undefined") {
      localStorage.setItem(storageKey, mode);
    }
  };

  return { viewMode, setViewMode: toggleViewMode };
}
