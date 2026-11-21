import { useState, useEffect, useRef } from 'react';
import { Button } from './Button';

interface PauseReasonModalProps {
  open: boolean;
  loading?: boolean;
  onConfirm: (reason: string) => void;
  onCancel: () => void;
}

export function PauseReasonModal({ open, loading = false, onConfirm, onCancel }: PauseReasonModalProps) {
  const [reason, setReason] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (open) {
      setReason('');
      setTimeout(() => textareaRef.current?.focus(), 50);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onCancel();
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open, onCancel]);

  if (!open) return null;

  const trimmed = reason.trim();
  const canConfirm = trimmed.length > 0 && !loading;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-modal-title"
    >
      {/* Overlay */}
      <div
        className="absolute inset-0 bg-brand-navy/40 backdrop-blur-[2px]"
        onClick={onCancel}
      />

      {/* Card */}
      <div className="relative w-full max-w-md bg-white rounded-card shadow-xl border border-surface-border animate-in fade-in zoom-in-95 duration-200">
        <div className="p-6">
          <h2
            id="pause-modal-title"
            className="text-lg font-bold text-text-primary mb-1"
          >
            Pausar orden de trabajo
          </h2>
          <p className="text-sm text-text-secondary mb-4">
            Indica el motivo por el cual se pausa esta orden.
          </p>

          <textarea
            ref={textareaRef}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Describe el motivo de la pausa..."
            maxLength={500}
            rows={4}
            className="w-full px-3 py-2.5 rounded-btn border border-surface-border text-text-primary text-sm placeholder:text-text-secondary/50 focus:border-brand-navy focus:ring-[3px] focus:ring-brand-navy/[0.12] focus:outline-none transition-all duration-200 resize-none"
          />

          <div className="flex items-center justify-between mt-1 mb-5">
            <span className="text-[11px] text-text-secondary">
              {trimmed.length === 0 ? 'Requerido' : `${trimmed.length}/500`}
            </span>
          </div>

          <div className="flex justify-end gap-3">
            <Button
              variant="ghost"
              size="sm"
              onClick={onCancel}
              disabled={loading}
            >
              Cancelar
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => onConfirm(trimmed)}
              disabled={!canConfirm}
              loading={loading}
            >
              Confirmar pausa
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
