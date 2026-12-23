import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { BagLine } from '@/types';

interface Profile {
  name: string;
  email: string;
  phone?: string | undefined;
}

interface ShopState {
  bag: BagLine[];
  wishlist: string[];
  profile: Profile | null;
  addToBag: (productId: string) => void;
  setQty: (productId: string, qty: number) => void;
  removeFromBag: (productId: string) => void;
  clearBag: () => void;
  toggleWish: (productId: string) => void;
  setProfile: (p: Profile | null) => void;
}

export const useShopStore = create<ShopState>()(
  persist(
    (set) => ({
      bag: [],
      wishlist: [],
      profile: null,
      addToBag: (productId) =>
        set((s) => {
          const line = s.bag.find((l) => l.productId === productId);
          return {
            bag: line
              ? s.bag.map((l) => (l.productId === productId ? { ...l, qty: l.qty + 1 } : l))
              : [...s.bag, { productId, qty: 1 }],
          };
        }),
      setQty: (productId, qty) =>
        set((s) => ({
          bag: qty <= 0 ? s.bag.filter((l) => l.productId !== productId) : s.bag.map((l) => (l.productId === productId ? { ...l, qty } : l)),
        })),
      removeFromBag: (productId) => set((s) => ({ bag: s.bag.filter((l) => l.productId !== productId) })),
      clearBag: () => set({ bag: [] }),
      toggleWish: (productId) =>
        set((s) => ({
          wishlist: s.wishlist.includes(productId) ? s.wishlist.filter((id) => id !== productId) : [...s.wishlist, productId],
        })),
      setProfile: (profile) => set({ profile }),
    }),
    { name: 'lewis-shop', version: 1, storage: createJSONStorage(() => localStorage) },
  ),
);

/** Narrow selectors so components only re-render on what they read. */
export const selectBagCount = (s: ShopState) => s.bag.reduce((n, l) => n + l.qty, 0);
export const selectWishCount = (s: ShopState) => s.wishlist.length;
