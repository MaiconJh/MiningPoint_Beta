import React from 'react';
import { Link, Navigate } from 'react-router-dom';
import { AlertTriangle, AtSign, LogOut, RefreshCw } from 'lucide-react';
import { useAuth, isVerifiedOwnerUser } from '../../context/AuthContext';
import { NotFound } from '../../pages/NotFound';

interface RequireAdminProps {
  children: React.ReactElement;
}

export const RequireAdmin: React.FC<RequireAdminProps> = ({ children }) => {
  const { user, profile, initStatus, initError, retryInitialization, signOutUser } = useAuth();

  if (initStatus === 'loading') {
    return (
      <div
        role="status"
        aria-label="Carregando painel administrativo"
        className="flex min-h-screen items-center justify-center bg-[var(--bg-default)] px-4"
      >
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-[var(--border-default)] border-t-[var(--brand-primary)]" />
          <p className="text-sm text-[var(--text-secondary)]">Verificando permissões...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/entrar" replace />;
  }

  if (initStatus === 'error') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg-default)] px-4">
        <div
          role="alert"
          className="w-full max-w-md rounded-2xl border border-[var(--feedback-error)] bg-[var(--bg-surface)] p-6 text-center shadow-[var(--shadow-1)]"
        >
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--feedback-error)_14%,transparent)] text-[var(--feedback-error)]">
            <AlertTriangle size={24} />
          </div>
          <h1 className="text-lg font-bold text-[var(--text-primary)]">
            Inicialização não concluída
          </h1>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            {initError ||
              'Não foi possível carregar suas permissões administrativas no momento. Tente novamente ou saia da conta.'}
          </p>
          <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
            <button
              type="button"
              onClick={() => void retryInitialization()}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[var(--brand-primary)] px-4 py-2 text-sm font-semibold text-[var(--text-on-primary)] transition-opacity hover:opacity-90"
            >
              <RefreshCw size={15} />
              Tentar novamente
            </button>
            <button
              type="button"
              onClick={() => void signOutUser()}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-[var(--border-default)] px-4 py-2 text-sm font-medium text-[var(--feedback-error)] transition-colors hover:bg-[color-mix(in_srgb,var(--feedback-error)_10%,transparent)]"
            >
              <LogOut size={15} />
              Sair da conta
            </button>
          </div>
        </div>
      </div>
    );
  }

  const isVerifiedOwner = isVerifiedOwnerUser(user);
  const hasAccessPanel =
    !profile?.isBanned &&
    (isVerifiedOwner ||
      profile?.primaryGroupId === 'admin' ||
      profile?.isStaff === true ||
      !!profile?.effectivePermissions?.accessPanel);

  if (!hasAccessPanel) {
    return <NotFound />;
  }

  if (initStatus === 'needsHandle') {
    return (
      <div className="min-h-screen bg-[var(--bg-default)]">
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 border-b border-[color-mix(in_srgb,var(--feedback-warning)_40%,transparent)] bg-[color-mix(in_srgb,var(--feedback-warning)_12%,transparent)] px-4 py-2.5 text-xs text-[var(--text-primary)]"
        >
          <div className="flex items-center gap-2">
            <AtSign size={15} className="shrink-0 text-[var(--feedback-warning)]" />
            <span>
              Seu perfil ainda não possui um <strong>@nick</strong> público definido. Defina-o para
              participar do fórum e manter sua identidade pública ativa.
            </span>
          </div>
          <Link
            to="/configurar-perfil"
            className="inline-flex items-center gap-1.5 rounded-md bg-[var(--brand-primary)] px-3 py-1 font-semibold text-[var(--text-on-primary)] transition-opacity hover:opacity-90"
          >
            Definir @nick
          </Link>
        </div>
        {children}
      </div>
    );
  }

  return children;
};
