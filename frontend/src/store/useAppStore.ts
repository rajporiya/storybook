import { create } from 'zustand';

interface User {
  id: string | null;
  name: string | null;
  email: string | null;
}

interface AppState {
  user: User;
  setUser: (u: Partial<User>) => void;
  logout: () => void;
  sidebarOpen: boolean;
  toggleSidebar: () => void;
}

export const useAppStore = create<AppState>((set) => ({
  user: { id: null, name: null, email: null },
  setUser: (u) => set((s) => ({ user: { ...s.user, ...u } })),
  logout: () => set({ user: { id: null, name: null, email: null } }),
  sidebarOpen: false,
  toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
}));
