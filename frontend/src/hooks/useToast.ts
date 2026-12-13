import { useContext } from 'react';
import { ToastContext, type ToastContextValue } from '../components/ui/toastContextStore';

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used inside ToastProvider');
  }
  return ctx;
}
