import React, { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';

interface ToastItem {
  id: number;
  tipo: 'sucesso' | 'erro';
  mensagem: string;
}

interface ToastContextValue {
  sucesso: (mensagem: string) => void;
  erro: (mensagem: string) => void;
}

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const remover = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const adicionar = useCallback(
    (tipo: 'sucesso' | 'erro', mensagem: string) => {
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setToasts((prev) => [...prev, { id, tipo, mensagem }]);
      setTimeout(() => remover(id), 4200);
    },
    [remover]
  );

  const sucesso = useCallback((msg: string) => adicionar('sucesso', msg), [adicionar]);
  const erro = useCallback((msg: string) => adicionar('erro', msg), [adicionar]);

  return (
    <ToastContext.Provider value={{ sucesso, erro }}>
      {children}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0">
        {toasts.map((t) => (
          <div
            key={t.id}
            role="alert"
            className={`pointer-events-auto flex items-start gap-3 rounded-lg border px-4 py-3 shadow-xl transition-all bg-[#18181B] ${
              t.tipo === 'sucesso'
                ? 'border-[#10B981]/50 text-[#FAFAFA]'
                : 'border-[#EF4444]/50 text-[#FAFAFA]'
            }`}
          >
            {t.tipo === 'sucesso' ? (
              <CheckCircle2 className="w-5 h-5 text-[#10B981] shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-5 h-5 text-[#EF4444] shrink-0 mt-0.5" />
            )}
            <span className="text-sm flex-1 leading-snug">{t.mensagem}</span>
            <button
              type="button"
              onClick={() => remover(t.id)}
              className="text-[#A1A1AA] hover:text-[#FAFAFA] transition-colors"
              aria-label="Fechar notificação"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
};

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast deve ser usado dentro de ToastProvider');
  }
  return ctx;
}
