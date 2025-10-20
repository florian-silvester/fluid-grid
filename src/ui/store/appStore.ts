import { create } from 'zustand';

type FeatureFlags = {
  useZustandResets: boolean;
};

type UIPanelsState = {
  openSections: { [key: string]: boolean };
  toggleOne: (name: string) => void;
  collapseAll: () => void;
};

type AppStoreState = {
  featureFlags: FeatureFlags;
  setFeatureFlag: (key: keyof FeatureFlags, value: boolean) => void;
  resetLog: string[];
  addResetLog: (message: string) => void;
  resetOnEnterScan: () => void; // For tracing when we trigger resets
  uiPanels: UIPanelsState;
  // Simple view history for back navigation
  viewHistory: string[];
  pushView: (view: string) => void;
  popView: () => string | undefined;
  popPrevious: () => string | undefined;
};

export const useAppStore = create<AppStoreState>((set, get) => ({
  featureFlags: {
    useZustandResets: false,
  },
  setFeatureFlag: (key, value) =>
    set((state) => ({ featureFlags: { ...state.featureFlags, [key]: value } })),
  resetLog: [],
  addResetLog: (message: string) =>
    set((state) => ({ resetLog: [...state.resetLog, message] })),
  resetOnEnterScan: () => {
    const ts = new Date().toISOString();
    // Collapse UI panels and log
    set((state) => {
      const collapsed: { [key: string]: boolean } = {};
      Object.keys(state.uiPanels.openSections).forEach((k) => (collapsed[k] = false));
      return {
        resetLog: [...state.resetLog, `[${ts}] enter-scan reset triggered`],
        uiPanels: { ...state.uiPanels, openSections: collapsed },
      } as AppStoreState;
    });
  },
  uiPanels: {
    openSections: {
      font: false,
      secondaryFont: false,
      baseSize: false,
      scaleRatio: false,
      lineHeight: false,
      letterSpacing: false,
      rounding: false,
      styles: false,
    },
    toggleOne: (name: string) => {
      const { openSections } = get().uiPanels;
      const isOpen = !!openSections[name];
      const next: { [key: string]: boolean } = {};
      Object.keys(openSections).forEach((k) => (next[k] = false));
      if (!isOpen) next[name] = true;
      set((state) => ({ uiPanels: { ...state.uiPanels, openSections: next } }));
    },
    collapseAll: () => {
      const { openSections } = get().uiPanels;
      const next: { [key: string]: boolean } = {};
      Object.keys(openSections).forEach((k) => (next[k] = false));
      set((state) => ({ uiPanels: { ...state.uiPanels, openSections: next } }));
    },
  },
  viewHistory: [],
  pushView: (view: string) => set((state) => ({ viewHistory: [...state.viewHistory, view] })),
  popView: () => {
    const history = get().viewHistory;
    if (history.length === 0) return undefined;
    const next = history[history.length - 1];
    set({ viewHistory: history.slice(0, -1) });
    return next;
  },
  popPrevious: () => {
    const history = get().viewHistory;
    if (history.length === 0) return undefined;
    // Remove current view (top of stack) and return the new top as previous
    const withoutCurrent = history.slice(0, -1);
    const prev = withoutCurrent[withoutCurrent.length - 1];
    set({ viewHistory: withoutCurrent });
    return prev;
  },
}));

// Debug helper for quick inspection from the console
// window.__sg.dumpState()
declare global {
  interface Window {
    __sg?: any;
  }
}

if (typeof window !== 'undefined') {
  window.__sg = window.__sg || {};
  window.__sg.dumpState = () => {
    const state = useAppStore.getState();
    // eslint-disable-next-line no-console
    console.log('[appStore] dump', {
      featureFlags: state.featureFlags,
      resetLog: state.resetLog,
    });
    return state;
  };
}


