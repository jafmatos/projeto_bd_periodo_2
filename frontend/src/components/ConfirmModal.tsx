import React from 'react';
import { AlertTriangle, Loader2 } from 'lucide-react';

interface ConfirmModalProps {
  aberto: boolean;
  titulo: string;
  descricao: string;
  textoConfirmar?: string;
  carregando?: boolean;
  onConfirmar: () => void;
  onCancelar: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  aberto,
  titulo,
  descricao,
  textoConfirmar = 'Confirmar exclusão',
  carregando = false,
  onConfirmar,
  onCancelar,
}) => {
  if (!aberto) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-md rounded-xl border border-[#27272A] bg-[#18181B] p-6 shadow-2xl">
        <div className="flex items-start gap-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#EF4444]/15 text-[#EF4444]">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div className="flex-1">
            <h3 className="text-lg font-semibold text-[#FAFAFA]">{titulo}</h3>
            <p className="mt-1.5 text-sm text-[#A1A1AA] leading-relaxed">{descricao}</p>
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            disabled={carregando}
            onClick={onCancelar}
            className="rounded-lg border border-[#27272A] bg-[#121214] px-4 py-2 text-sm font-medium text-[#FAFAFA] hover:bg-[#1E1E22] transition-colors disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={carregando}
            onClick={onConfirmar}
            className="inline-flex items-center gap-2 rounded-lg bg-[#EF4444] px-4 py-2 text-sm font-medium text-white hover:bg-red-600 transition-colors disabled:opacity-50"
          >
            {carregando && <Loader2 className="h-4 w-4 animate-spin" />}
            {textoConfirmar}
          </button>
        </div>
      </div>
    </div>
  );
};
