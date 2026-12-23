import { create } from 'zustand';
import type { SizeKind } from '@/types';

export type Panel = 'bag' | 'wishlist' | 'account' | 'search' | 'sizeGuide' | null;

interface UiState {
  panel: Panel;
  sizeTab: SizeKind;
  mobileNavOpen: boolean;
  open: (panel: Exclude<Panel, null>) => void;
  openSizeGuide: (tab?: SizeKind) => void;
  close: () => void;
  setMobileNav: (open: boolean) => void;
  setSizeTab: (tab: SizeKind) => void;
}

export const useUiStore = create<UiState>()((set) => ({
  panel: null,
  sizeTab: 'ring',
  mobileNavOpen: false,
  open: (panel) => set({ panel, mobileNavOpen: false }),
  openSizeGuide: (tab = 'ring') => set({ panel: 'sizeGuide', sizeTab: tab, mobileNavOpen: false }),
  close: () => set({ panel: null }),
  setMobileNav: (mobileNavOpen) => set({ mobileNavOpen }),
  setSizeTab: (sizeTab) => set({ sizeTab }),
}));
