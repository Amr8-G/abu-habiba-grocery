import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import type { ToastMessage } from '../types/store';

interface ToastProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export function Toast({ toast, onDismiss }: ToastProps) {
  if (!toast) return null;

  const isError = toast.type === 'error';

  return (
    <div
      role={isError ? 'alert' : 'status'}
      aria-live="polite"
      className={`fixed bottom-5 left-1/2 z-[60] flex max-w-[92vw] -translate-x-1/2 items-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-semibold shadow-lg transition-all ${
        isError
          ? 'border-red-300 bg-red-50 text-red-900'
          : 'border-[#b7dbc7] bg-[#ecf6f0] text-[#0c442a]'
      }`}
    >
      {isError ? (
        <AlertCircle className="h-4 w-4 shrink-0 text-red-700" />
      ) : (
        <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--color-brand)]" />
      )}
      <span className="leading-snug">{toast.text}</span>
      <button
        type="button"
        onClick={onDismiss}
        className="ms-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg opacity-70 transition-opacity hover:opacity-100"
        aria-label="إغلاق الإشعار"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
