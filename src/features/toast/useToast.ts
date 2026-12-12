import { createContext, useContext } from 'react';
import type { StatusTone } from '@/components/ui/StatusMessage';

export interface ToastContextValue {
  readonly showToast: (message: string, tone?: StatusTone) => void;
}

export const ToastContext = createContext<ToastContextValue | null>(null);

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return ctx;
}
