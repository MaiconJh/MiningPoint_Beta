import React from 'react';
import AlertTriangleIcon from 'lucide-react/dist/esm/icons/alert-triangle';

interface ConfirmHandleModalProps {
  isOpen: boolean;
  currentHandle: string | null;
  newHandle: string;
  remainingChanges?: number;
  onConfirm: () => void;
  onCancel: () => void;
  saving?: boolean;
}

export const ConfirmHandleModal: React.FC<ConfirmHandleModalProps> = ({
  isOpen,
  currentHandle,
  newHandle,
  remainingChanges = 1,
  onConfirm,
  onCancel,
  saving = false,
}) => {
  if (!isOpen) return null;

  const afterChangeRemaining = Math.max(0, remainingChanges - 1);

  const handleBackdropClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget && !saving) {
      onCancel();
    }
  };

  return (
    <div
      onClick={handleBackdropClick}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[var(--bg-overlay)] backdrop-blur-xs animate-in fade-in duration-200"
    >
      <div className="w-full max-w-md rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-surface-elevated)] p-6 shadow-xl flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-[color-mix(in_srgb,var(--feedback-warning)_10%,transparent)] border border-[color-mix(in_srgb,var(--feedback-warning)_30%,transparent)] flex items-center justify-center shrink-0 text-[var(--feedback-warning)]">
            <AlertTriangleIcon className="w-5 h-5" />
          </div>
          <h3 className="text-lg font-bold text-[var(--text-primary)] m-0 leading-snug">
            Confirmar alteração de @nick
          </h3>
        </div>

        <p className="text-sm text-[var(--text-secondary)] leading-relaxed m-0">
          Você está prestes a trocar{' '}
          <strong className="text-[var(--text-primary)] font-mono">
            @{currentHandle || 'nenhum'}
          </strong>{' '}
          por{' '}
          <strong className="text-[var(--brand-primary)] font-mono">@{newHandle}</strong>.{' '}
          {afterChangeRemaining === 0 ? (
            <>
              Esta é a sua <strong>última alteração pessoal</strong> — depois disso, apenas um
              administrador poderá alterar seu @nick novamente.
            </>
          ) : (
            <>
              Após confirmar, você ainda terá{' '}
              <strong>
                {afterChangeRemaining}{' '}
                {afterChangeRemaining === 1 ? 'alteração pessoal restante' : 'alterações pessoais restantes'}
              </strong>
              .
            </>
          )}
        </p>

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={saving}
            className="px-4 py-2 rounded-lg text-xs font-semibold border border-[var(--border-default)] bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={saving}
            className="px-4 py-2 rounded-lg text-xs font-bold bg-[var(--brand-primary)] text-[var(--text-on-primary)] hover:opacity-90 transition-all cursor-pointer disabled:opacity-50"
          >
            {saving ? 'Aplicando...' : 'Confirmar alteração'}
          </button>
        </div>
      </div>
    </div>
  );
};
