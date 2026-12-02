import React, { useState, useEffect } from 'react';
import { searchUsers, SearchUserResult } from '../../lib/badges';
import { getAvatarColor, getInitials } from '../../lib/avatar';
import {
  getPublicIdentityLabel,
  getPublicAvatarInitial,
  getPublicAvatarAlt,
  getPublicAvatarSeed,
} from '../../lib/handle';
import { useAuth, isVerifiedOwnerUser } from '../../context/AuthContext';

interface UserSearchProps {
  existingUserIds: Set<string>;
  onSelectUser: (user: SearchUserResult) => Promise<void>;
  granting?: boolean;
}

export const UserSearch: React.FC<UserSearchProps> = ({
  existingUserIds,
  onSelectUser,
  granting = false,
}) => {
  const { user, profile } = useAuth();
  const canManageUsers =
    !profile?.isBanned &&
    (isVerifiedOwnerUser(user) || !!profile?.effectivePermissions?.manageUsers);

  const [searchTerm, setSearchTerm] = useState('');
  const [results, setResults] = useState<SearchUserResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);

  useEffect(() => {
    const term = searchTerm.trim();
    if (!term) {
      setResults([]);
      setSearching(false);
      setHasSearched(false);
      return;
    }

    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const found = await searchUsers(term, {
          includePrivate: canManageUsers,
        });
        setResults(found);
        setHasSearched(true);
      } catch (err) {
        console.error('Error during user search:', err);
        setResults([]);
        setHasSearched(true);
      } finally {
        setSearching(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [searchTerm, canManageUsers]);

  return (
    <div className="space-y-4">
      <div className="relative">
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder={
            canManageUsers
              ? 'Buscar por @nick, nome ou e-mail...'
              : 'Buscar por @nick ou ID...'
          }
          className="w-full px-3.5 py-2.5 rounded-lg border border-[var(--border-default)] bg-[var(--bg-default)] text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--brand-primary)] text-sm"
        />
        {searching && (
          <span className="absolute right-3 top-2.5 text-xs text-[var(--text-muted)]">
            Buscando...
          </span>
        )}
      </div>

      {hasSearched && !searching && searchTerm.trim() && results.length === 0 && (
        <p className="text-xs text-[var(--text-secondary)] m-0">
          Nenhum usuário encontrado para a busca informada.
        </p>
      )}

      {results.length > 0 && (
        <div className="divide-y divide-[var(--border-subtle)] border border-[var(--border-default)] rounded-lg bg-[var(--bg-surface-elevated)] max-h-60 overflow-y-auto">
          {results.map((u) => {
            const alreadyHas = existingUserIds.has(u.uid);
            const publicLabel = getPublicIdentityLabel(u.handle, u.uid);
            const hasPrivateName = canManageUsers && Boolean(u.displayName?.trim());
            const primaryLabel = hasPrivateName ? u.displayName!.trim() : publicLabel;
            const avatarSeed = hasPrivateName
              ? primaryLabel
              : getPublicAvatarSeed(u.handle, u.uid);
            const avatarInitials = hasPrivateName
              ? getInitials(primaryLabel)
              : getPublicAvatarInitial(u.handle);
            const avatarAlt = hasPrivateName
              ? primaryLabel
              : getPublicAvatarAlt(u.handle);

            const secondaryParts: string[] = [];
            if (hasPrivateName && u.handle) {
              secondaryParts.push(`@${u.handle}`);
            }
            if (canManageUsers && u.email) {
              secondaryParts.push(u.email);
            }
            const secondaryLine = secondaryParts.join(' · ');

            return (
              <div
                key={u.uid}
                className="flex items-center justify-between p-3 gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    style={{ backgroundColor: getAvatarColor(avatarSeed) }}
                    className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-[var(--text-on-primary)] shrink-0 overflow-hidden"
                  >
                    {u.photoURL ? (
                      <img
                        src={u.photoURL}
                        alt={avatarAlt}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      avatarInitials
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[var(--text-primary)] truncate m-0">
                      {primaryLabel}
                    </p>
                    {secondaryLine && (
                      <p className="text-xs text-[var(--text-secondary)] truncate m-0">
                        {secondaryLine}
                      </p>
                    )}
                  </div>
                </div>

                {alreadyHas ? (
                  <span className="text-xs font-semibold px-2.5 py-1 rounded bg-[var(--bg-default)] text-[var(--text-muted)] shrink-0">
                    Já tem
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={granting}
                    onClick={() => onSelectUser(u)}
                    className="px-3 py-1 rounded-md text-xs font-semibold bg-[var(--brand-primary)] text-[var(--text-on-primary)] hover:bg-[var(--brand-primary-hover)] transition-colors cursor-pointer shrink-0 disabled:opacity-50"
                  >
                    Conceder
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
