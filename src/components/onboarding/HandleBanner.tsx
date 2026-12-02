import React from 'react';
import { Link } from 'react-router-dom';
import AtSignIcon from 'lucide-react/dist/esm/icons/at-sign';
import { UserProfile, MAX_PERSONAL_HANDLE_CHANGES } from '../../types/profile';
import { hasValidHandle } from '../../lib/handle';

interface HandleBannerProps {
  profile: UserProfile;
}

export const HandleBanner: React.FC<HandleBannerProps> = ({ profile }) => {
  if (profile.isBanned === true || hasValidHandle(profile.handle)) {
    return null;
  }

  return (
    <div className="m-4 sm:m-6 p-4 sm:p-5 rounded-[12px] bg-[var(--bg-surface-elevated)] border border-[var(--border-default)] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
      <div className="flex items-start gap-3.5">
        <div className="p-2.5 rounded-lg bg-[color-mix(in_srgb,var(--brand-primary)_12%,transparent)] text-[var(--brand-primary)] shrink-0 mt-0.5 sm:mt-0">
          <AtSignIcon className="w-5 h-5" />
        </div>
        <p className="text-sm text-[var(--text-secondary)] leading-relaxed max-w-2xl">
          Escolha o seu @nick público com calma. Ele protege sua identidade pessoal e aparece
          no seu perfil, no diretório de membros e no fórum. Após a definição inicial, você
          poderá alterá-lo até {MAX_PERSONAL_HANDLE_CHANGES} vezes nas configurações da conta.
        </p>
      </div>

      <Link
        to="/configurar-perfil"
        className="shrink-0 px-4 py-2 rounded-lg bg-[var(--brand-primary)] hover:opacity-90 text-[var(--bg-default)] text-xs font-bold uppercase tracking-wider transition-opacity self-end sm:self-center"
      >
        Definir @nick
      </Link>
    </div>
  );
};
