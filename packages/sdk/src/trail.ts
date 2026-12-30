import { create } from 'zustand';
import type { EntityId, ModalityId } from './types.js';

export interface TrailEntry {
  key: string;
  label: string;
  href: string;
  entityId?: EntityId;
  modality?: ModalityId;
  scrollY?: number;
  snapshot?: Record<string, unknown>;
}

interface TrailState {
  entries: TrailEntry[];
  drafts: Record<string, Record<string, unknown>>;
  push: (entry: TrailEntry) => void;
  updateCurrent: (patch: Partial<TrailEntry>) => void;
  truncateTo: (index: number) => void;
  clear: () => void;
  saveDraft: (scopeKey: string, draft: Record<string, unknown>) => void;
  getDraft: (scopeKey: string) => Record<string, unknown> | undefined;
  clearDraft: (scopeKey: string) => void;
}

const MAX_TRAIL = 24;

export const useTrailStore = create<TrailState>((set, get) => ({
  entries: [],
  drafts: {},
  push: (entry) =>
    set((state) => {
      const existingIdx = state.entries.findIndex((e) => e.key === entry.key);
      if (existingIdx >= 0) {
        const next = state.entries.slice(0, existingIdx + 1);
        next[existingIdx] = { ...next[existingIdx]!, ...entry };
        return { entries: next };
      }
      const next = [...state.entries, entry];
      return { entries: next.length > MAX_TRAIL ? next.slice(next.length - MAX_TRAIL) : next };
    }),
  updateCurrent: (patch) =>
    set((state) => {
      if (state.entries.length === 0) return state;
      const next = state.entries.slice();
      const last = next.length - 1;
      next[last] = { ...next[last]!, ...patch };
      return { entries: next };
    }),
  truncateTo: (index) =>
    set((state) => ({
      entries: index < 0 ? [] : state.entries.slice(0, index + 1),
    })),
  clear: () => set({ entries: [] }),
  saveDraft: (scopeKey, draft) =>
    set((state) => ({
      drafts: { ...state.drafts, [scopeKey]: draft },
    })),
  getDraft: (scopeKey) => get().drafts[scopeKey],
  clearDraft: (scopeKey) =>
    set((state) => {
      const next = { ...state.drafts };
      delete next[scopeKey];
      return { drafts: next };
    }),
}));
