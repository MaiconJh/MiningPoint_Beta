import React, { useState, useEffect } from 'react';
import { UserProfile } from '../../types/profile';
import { Title } from '../../types/title';
import { getTitle } from '../../lib/titles';
import { getAvatarColor } from '../../lib/avatar';
import { Shield } from '../admin/Shield';
import { Chip } from '../chip/Chip';
import {
  profileUrl,
  getPublicIdentityLabel,
  getPublicAvatarInitial,
  getPublicAvatarAlt,
  getPublicAvatarSeed,
} from '../../lib/handle';
import Share2Icon from 'lucide-react/dist/esm/icons/share-2';
import CheckIcon from 'lucide-react/dist/esm/icons/check';
import PencilIcon from 'lucide-react/dist/esm/icons/pencil';

interface ProfileHeaderProps {
  profile: UserProfile;
  onEditAvatar?: () => void;
}

export const ProfileHeader: React.FC<ProfileHeaderProps> = ({ profile, onEditAvatar }) => {
  const [imgError, setImgError] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [resolvedTitle, setResolvedTitle] = useState<Title | null>(
    profile.featuredTitle || null
  );

  const handleShareProfile = () => {
    const url = `${window.location.origin}${profileUrl(profile)}`;
    navigator.clipboard.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  useEffect(() => {
    if (profile.featuredTitle) {
      setResolvedTitle(profile.featuredTitle);
    } else if (profile.featuredTitleId) {
      let isMounted = true;
      getTitle(profile.featuredTitleId)
        .then((t) => {
          if (isMounted) setResolvedTitle(t);
        })
        .catch(() => {
          if (isMounted) setResolvedTitle(null);
        });
      return () => {
        isMounted = false;
      };
    } else {
      setResolvedTitle(null);
    }
  }, [profile.featuredTitle, profile.featuredTitleId]);

  const publicIdentity = getPublicIdentityLabel(profile.handle, profile.uid);
  const avatarInitial = getPublicAvatarInitial(profile.handle);
  const avatarAlt = getPublicAvatarAlt(profile.handle);
  const avatarSeed = getPublicAvatarSeed(profile.handle, profile.uid);

  const primaryGroup = profile.primaryGroup || profile.group || {
    id: 'visitante',
    name: 'Visitante',
    color: '#C2C6CC',
    priority: 10,
    isStaff: false,
    isDefault: true,
    chipStyle: undefined,
  };
  const hasBadge = primaryGroup && primaryGroup.color;

  return (
    <div className="relative z-20 px-6 pt-0 pb-0">
      <div className="flex items-start gap-5">
        {/* Avatar: 80px de diâmetro, -40px de margem superior sobrepondo o banner */}
        <div className="relative shrink-0 w-[80px] h-[80px] -mt-[40px] z-30 group">
          <div className="w-full h-full rounded-full overflow-hidden border-4 border-[var(--bg-surface)] shadow-[0_0_0_1px_var(--border-default)] bg-[var(--bg-surface-elevated)] flex items-center justify-center relative">
            {profile.photoURL && !imgError ? (
              <img
                src={profile.photoURL}
                alt={avatarAlt}
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="w-full h-full object-cover img-thumb-transition"
              />
            ) : (
              <div
                style={{ backgroundColor: getAvatarColor(avatarSeed) }}
                /* Texto fixo de alto contraste sobre o avatar colorido gerado dinamicamente */
                /* eslint-disable-next-line design-tokens/no-raw-color-literals */
                className="w-full h-full flex items-center justify-center text-xl font-bold text-[#F7F7F8]"
              >
                {avatarInitial}
              </div>
            )}
            {onEditAvatar && (
              <div
                onClick={onEditAvatar}
                className="absolute inset-0 bg-[var(--bg-overlay)] opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity duration-200 cursor-pointer pointer-events-auto"
                aria-hidden="true"
              >
                <PencilIcon className="w-4 h-4 text-[var(--text-primary)]" />
              </div>
            )}
          </div>

          {onEditAvatar && (
            <button
              type="button"
              onClick={onEditAvatar}
              aria-label="Editar imagem de perfil"
              className="absolute bottom-0 right-0 w-6 h-6 rounded-full bg-[var(--bg-surface-elevated)] border border-[var(--border-default)] shadow-xs flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--brand-primary)] cursor-pointer transition-colors z-40"
            >
              <PencilIcon className="w-3 h-3" />
            </button>
          )}
        </div>

        {/* Identidade pública exclusiva via @handle (ou fallback neutro padronizado) */}
        <div className="flex-1 min-w-0 pt-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-bold text-[var(--text-primary)] m-0 leading-tight truncate">
              {publicIdentity}
            </h1>
            {hasBadge && (
              <div className="inline-flex items-center gap-1">
                <Chip
                  label={primaryGroup.name}
                  color={primaryGroup.color}
                  style={primaryGroup.chipStyle}
                />
                {profile.isStaff && (
                  <Shield color={primaryGroup.color} />
                )}
              </div>
            )}
            {resolvedTitle && (
              <Chip
                label={resolvedTitle.name}
                color={resolvedTitle.color}
                style={resolvedTitle.chipStyle}
                className="text-sm"
              />
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 mt-1.5">
            <button
              type="button"
              onClick={handleShareProfile}
              title="Copiar link do perfil"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface-elevated)] hover:border-[var(--brand-primary)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
            >
              {copiedLink ? (
                <>
                  <CheckIcon className="w-3.5 h-3.5 text-[var(--feedback-success)]" />
                  <span>Link copiado!</span>
                </>
              ) : (
                <>
                  <Share2Icon className="w-3.5 h-3.5" />
                  <span>Compartilhar perfil</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
