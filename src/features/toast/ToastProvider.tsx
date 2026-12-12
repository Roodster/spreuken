import { useCallback, useState, type ReactElement, type ReactNode } from 'react';
import type { StatusTone } from '@/components/ui/StatusMessage';
import { Toast } from '@/components/ui/Toast';
import { ToastContext } from './useToast';

interface ActiveToast {
  readonly id: number;
  readonly message: string;
  readonly tone: StatusTone;
}

export interface ToastProviderProps {
  readonly children: ReactNode;
}

export function ToastProvider({ children }: ToastProviderProps): ReactElement {
  const [toast, setToast] = useState<ActiveToast | null>(null);

  const showToast = useCallback((message: string, tone: StatusTone = 'info'): void => {
    setToast((prev) => ({
      id: (prev?.id ?? 0) + 1,
      message,
      tone,
    }));
  }, []);

  const dismiss = useCallback((): void => {
    setToast(null);
  }, []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <Toast
        key={toast?.id ?? 0}
        open={toast !== null}
        message={toast?.message ?? ''}
        tone={toast?.tone ?? 'info'}
        onDismiss={dismiss}
      />
    </ToastContext.Provider>
  );
}
