import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AtSign, CheckCircle2, AlertCircle, LogOut, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { validateHandle } from '../lib/handle';
import { setInitialHandle } from '../lib/users';
import { MAX_PERSONAL_HANDLE_CHANGES } from '../types/profile';

export const ProfileSetup: React.FC = () => {
  const { user, refreshProfile, signOutUser } = useAuth();
  const navigate = useNavigate();

  const [rawHandle, setRawHandle] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const trimmed = rawHandle.trim();
  const validation = trimmed ? validateHandle(trimmed) : null;
  const canSubmit = Boolean(user && validation?.valid && !submitting);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    const check = validateHandle(rawHandle);
    if (!check.valid) {
      setSubmitError(check.reason);
      return;
    }

    setSubmitting(true);
    setSubmitError(null);
    try {
      await setInitialHandle(user.uid, check.handle);
      await refreshProfile();
      navigate('/perfil', { replace: true });
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'Não foi possível salvar seu @nick. Tente novamente.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    navigate('/', { replace: true });
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-140px)] max-w-lg items-center justify-center px-4 py-12">
      <div className="w-full rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 sm:p-8 shadow-[var(--shadow-1)]">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[color-mix(in_srgb,var(--brand-primary)_35%,transparent)] bg-[color-mix(in_srgb,var(--brand-primary)_14%,transparent)] text-[var(--brand-primary)]">
            <AtSign size={22} />
          </div>
          <div>
            <h1 className="text-xl font-bold text-[var(--text-primary)]">
              Escolha seu @nick público
            </h1>
            <p className="text-xs text-[var(--text-muted)]">
              Etapa obrigatória para proteger sua identidade pessoal no MiningPoint
            </p>
          </div>
        </div>

        <div className="mb-6 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] p-4 text-xs leading-relaxed text-[var(--text-secondary)]">
          <div className="mb-2 flex items-center gap-2 font-semibold text-[var(--text-primary)]">
            <ShieldCheck size={15} className="text-[var(--brand-primary)] shrink-0" />
            <span>Sua privacidade em primeiro lugar</span>
          </div>
          <p>
            Seu nome e e-mail da conta Google não são exibidos publicamente. O{' '}
            <strong className="text-[var(--text-primary)]">@nick</strong> será sua identidade
            pública exclusiva em perfis, diretório de membros e fórum.
          </p>
          <p className="mt-2">
            Após esta definição inicial, você poderá alterar seu @nick até{' '}
            <strong className="text-[var(--text-primary)]">
              {MAX_PERSONAL_HANDLE_CHANGES} vezes
            </strong>{' '}
            nas configurações da conta.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="profile-setup-handle"
              className="mb-1.5 block text-xs font-semibold text-[var(--text-primary)]"
            >
              Seu identificador público (@nick)
            </label>
            <div className="relative flex items-center">
              <span className="pointer-events-none absolute left-3.5 text-sm font-semibold text-[var(--text-muted)]">
                @
              </span>
              <input
                id="profile-setup-handle"
                type="text"
                value={rawHandle}
                onChange={(e) => {
                  setRawHandle(e.target.value);
                  if (submitError) setSubmitError(null);
                }}
                placeholder="ex: explorador_mp"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                maxLength={20}
                disabled={submitting}
                aria-describedby="profile-setup-handle-hint"
                className="w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-default)] py-2.5 pl-8 pr-3 text-sm text-[var(--text-primary)] focus:border-[var(--border-focus)] focus:outline-none disabled:opacity-60"
              />
            </div>

            <p
              id="profile-setup-handle-hint"
              className="mt-1.5 text-[11px] text-[var(--text-muted)]"
            >
              Use de 3 a 20 caracteres: letras minúsculas, números e sublinhado (_), começando por
              uma letra.
            </p>

            {validation && !validation.valid && (
              <p
                role="alert"
                className="mt-2 flex items-center gap-1.5 text-xs text-[var(--feedback-error)]"
              >
                <AlertCircle size={14} className="shrink-0" />
                <span>{validation.reason}</span>
              </p>
            )}

            {validation && validation.valid && !submitError && (
              <p className="mt-2 flex items-center gap-1.5 text-xs text-[var(--feedback-success)]">
                <CheckCircle2 size={14} className="shrink-0" />
                <span>
                  Formato válido: <strong>@{validation.handle}</strong>
                </span>
              </p>
            )}
          </div>

          {submitError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-[var(--feedback-error)] bg-[color-mix(in_srgb,var(--feedback-error)_10%,transparent)] p-3 text-xs text-[var(--feedback-error)]"
            >
              <AlertCircle size={15} className="mt-0.5 shrink-0" />
              <span>{submitError}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={!canSubmit}
            className="w-full rounded-lg bg-[var(--brand-primary)] px-4 py-2.5 text-sm font-semibold text-[var(--text-on-primary)] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? 'Salvando @nick...' : 'Confirmar @nick e continuar'}
          </button>
        </form>

        <div className="mt-6 flex items-center justify-between border-t border-[var(--border-subtle)] pt-4">
          <span className="text-xs text-[var(--text-muted)]">
            Deseja usar outra conta Google?
          </span>
          <button
            type="button"
            onClick={handleSignOut}
            disabled={submitting}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-default)] px-3 py-1.5 text-xs font-medium text-[var(--feedback-error)] transition-colors hover:bg-[color-mix(in_srgb,var(--feedback-error)_10%,transparent)] disabled:opacity-50"
          >
            <LogOut size={14} />
            Sair da conta
          </button>
        </div>
      </div>
    </div>
  );
};
