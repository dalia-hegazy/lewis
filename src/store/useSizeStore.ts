import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/** Screen calibration (CSS px per real millimetre), remembered per device. */
interface SizeState {
  pxPerMm: number;
  setPxPerMm: (v: number) => void;
}

export const useSizeStore = create<SizeState>()(
  persist((set) => ({ pxPerMm: 0, setPxPerMm: (pxPerMm) => set({ pxPerMm }) }), { name: 'lewis-px-mm' }),
);
