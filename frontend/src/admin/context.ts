import { createContext, useContext } from 'react';
import type { AdminProfile } from './adminApi';

export type AdminToastTone = 'success' | 'error';

export type AdminContextValue = {
  admin: AdminProfile;
  toast: (message: string, tone?: AdminToastTone) => void;
  refreshKey: number;
  refresh: () => void;
};

export const AdminContext = createContext<AdminContextValue | null>(null);

export function useAdmin() {
  const context = useContext(AdminContext);
  if (!context) throw new Error('useAdmin must be used inside the admin dashboard');
  return context;
}
