import { createContext, useContext } from 'react';
import type { Overview } from './api';

export type ComposerPrefill = { question?: string; title?: string; body?: string };

export type DashboardContextValue = {
  overview: Overview | null;
  loading: boolean;
  error: string;
  refresh: () => Promise<void>;
  dataVersion: number;
  openComposer: (prefill?: ComposerPrefill) => void;
  toast: (message: string) => void;
  signOut: () => Promise<void>;
};

export const DashboardContext = createContext<DashboardContextValue | null>(null);

export function useDashboard() {
  const value = useContext(DashboardContext);
  if (!value) throw new Error('useDashboard must be used inside DashboardLayout');
  return value;
}
