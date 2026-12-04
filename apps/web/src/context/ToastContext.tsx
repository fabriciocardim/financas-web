import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";

interface ToastState {
  id: number;
  mensagem: string;
  acaoLabel?: string;
  onAcao?: () => void;
}

interface ToastContextValue {
  mostrar: (mensagem: string, opts?: { acaoLabel?: string; onAcao?: () => void; duracaoMs?: number }) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastState | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const idRef = useRef(0);

  const mostrar = useCallback(
    (mensagem: string, opts?: { acaoLabel?: string; onAcao?: () => void; duracaoMs?: number }) => {
      if (timerRef.current) clearTimeout(timerRef.current);
      const id = ++idRef.current;
      setToast({ id, mensagem, acaoLabel: opts?.acaoLabel, onAcao: opts?.onAcao });
      timerRef.current = setTimeout(() => {
        setToast((atual) => (atual?.id === id ? null : atual));
      }, opts?.duracaoMs ?? 5000);
    },
    [],
  );

  return (
    <ToastContext.Provider value={{ mostrar }}>
      {children}
      {toast && (
        <div className="fixed bottom-20 left-1/2 z-50 flex -translate-x-1/2 items-center gap-4 border border-tinta bg-tinta px-4 py-3 text-[13px] text-papel-alto sm:bottom-6">
          <span>{toast.mensagem}</span>
          {toast.acaoLabel && (
            <button
              onClick={() => {
                toast.onAcao?.();
                setToast(null);
              }}
              className="font-medium text-ledger-100 underline underline-offset-2 hover:text-papel-alto"
            >
              {toast.acaoLabel}
            </button>
          )}
        </div>
      )}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast deve ser usado dentro de ToastProvider");
  return ctx;
}
