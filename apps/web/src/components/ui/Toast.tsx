import { useState, useCallback, useEffect, forwardRef, type ReactNode } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ToastContext,
  createToastId,
  type ToastMessage,
  type ToastType,
} from '@/hooks/useToast';

interface ToastProviderProps {
  children: ReactNode;
}

const typeStyles: Record<ToastType, { bg: string; icon: JSX.Element }> = {
  success: {
    bg: 'bg-green-600',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="20 6 9 17 4 12" />
      </svg>
    ),
  },
  error: {
    bg: 'bg-red-600',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="10" />
        <line x1="15" y1="9" x2="9" y2="15" />
        <line x1="9" y1="9" x2="15" y2="15" />
      </svg>
    ),
  },
  warning: {
    bg: 'bg-brand-amber',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
        <line x1="12" y1="9" x2="12" y2="13" />
        <line x1="12" y1="17" x2="12.01" y2="17" />
      </svg>
    ),
  },
  info: {
    bg: 'bg-blue-600',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="10" />
        <line x1="12" y1="16" x2="12" y2="12" />
        <line x1="12" y1="8" x2="12.01" y2="8" />
      </svg>
    ),
  },
};

export function ToastProvider({ children }: ToastProviderProps) {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast = useCallback(
    (opts: { type: ToastType; message: string; duration?: number }) => {
      const id = createToastId();
      const duration = opts.duration ?? 4000;
      setToasts((prev) => [...prev, { id, type: opts.type, message: opts.message, duration }]);
    },
    [],
  );

  return (
    <ToastContext.Provider value={{ toasts, toast, dismiss }}>
      {children}
      <div className="fixed top-4 right-4 z-50 flex flex-col gap-2 pointer-events-none">
        <AnimatePresence mode="popLayout">
          {toasts.map((t) => (
            <ToastItem key={t.id} toast={t} onDismiss={dismiss} />
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

interface ToastItemProps {
  toast: ToastMessage;
  onDismiss: (id: string) => void;
}

const ToastItem = forwardRef<HTMLButtonElement, ToastItemProps>(function ToastItem(
  { toast: t, onDismiss },
  ref,
) {
  useEffect(() => {
    const timer = setTimeout(() => onDismiss(t.id), t.duration);
    return () => clearTimeout(timer);
  }, [t.id, t.duration, onDismiss]);

  const { bg, icon } = typeStyles[t.type];

  return (
    <motion.button
      ref={ref}
      layout
      initial={{ opacity: 0, y: -24, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -12, scale: 0.95 }}
      transition={{ duration: 0.2, ease: 'easeOut' }}
      onClick={() => onDismiss(t.id)}
      className={`
        pointer-events-auto flex items-center gap-2.5
        ${bg} text-white
        pl-3.5 pr-4 py-2.5 rounded-btn
        shadow-lg text-sm font-medium
        cursor-pointer hover:brightness-110
        min-w-[240px] max-w-[380px]
      `}
    >
      <span className="shrink-0">{icon}</span>
      <span className="text-left">{t.message}</span>
    </motion.button>
  );
});
