import { createContext, useContext, useState, useCallback, ReactNode } from 'react';
import { AppModal } from '../components/AppModal';

interface ModalOptions {
  title: string;
  message: string;
  onOk?: () => void;
  onConfirm?: () => void;
  confirmText?: string;
  cancelText?: string;
  destructive?: boolean;
}

interface ModalContextType {
  showAlert: (title: string, message: string, onOk?: () => void) => void;
  showConfirm: (title: string, message: string, onConfirm: () => void, confirmText?: string, destructive?: boolean) => void;
}

const ModalContext = createContext<ModalContextType | null>(null);

export function useModal() {
  const ctx = useContext(ModalContext);
  if (!ctx) throw new Error('useModal must be inside ModalProvider');
  return ctx;
}

export function ModalProvider({ children }: { children: ReactNode }) {
  const [modal, setModal] = useState<ModalOptions | null>(null);

  const showAlert = useCallback((title: string, message: string, onOk?: () => void) => {
    setModal({ title, message, onOk });
  }, []);

  const showConfirm = useCallback((title: string, message: string, onConfirm: () => void, confirmText?: string, destructive?: boolean) => {
    setModal({ title, message, onConfirm, confirmText, destructive });
  }, []);

  function handleClose() {
    const cb = modal?.onOk;
    setModal(null);
    cb?.();
  }

  function handleConfirm() {
    const cb = modal?.onConfirm;
    setModal(null);
    cb?.();
  }

  return (
    <ModalContext.Provider value={{ showAlert, showConfirm }}>
      {children}
      {modal && (
        <AppModal
          visible
          title={modal.title}
          message={modal.message}
          onClose={handleClose}
          onConfirm={modal.onConfirm ? handleConfirm : undefined}
          confirmText={modal.confirmText}
          cancelText={modal.cancelText}
          destructive={modal.destructive}
        />
      )}
    </ModalContext.Provider>
  );
}
