import { create } from 'zustand';

import type { ToastMessage } from '@/components/toast';

interface ToastState {
  toast: ToastMessage | null;
  show: (toast: Omit<ToastMessage, 'id'>) => void;
  dismiss: () => void;
}

let seq = 0;

/** One app-wide toast, so screens that close right after an action can still offer Undo. */
export const useToastStore = create<ToastState>((set) => ({
  toast: null,
  // A fresh id per toast so a repeated message still re-animates.
  show: (toast) => set({ toast: { ...toast, id: ++seq } }),
  dismiss: () => set({ toast: null }),
}));

export const showToast = (toast: Omit<ToastMessage, 'id'>) => useToastStore.getState().show(toast);
