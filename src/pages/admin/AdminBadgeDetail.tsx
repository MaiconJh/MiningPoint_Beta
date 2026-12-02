import React, { useState, useEffect, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Badge } from '../../types/profile';
import {
  getBadge,
  listUsersWithBadge,
  grantBadge,
  revokeBadge,
  UserWithBadgeItem,
  SearchUserResult,
} from '../../lib/badges';
import {
  listUserCollectibles,
  revokeCollectible,
} from '../../lib/collectibleLinks';
import { listTitlesByIds } from '../../lib/titles';
import { RevokeImpactModal } from '../../components/admin/RevokeImpactModal';
import { resolveIcon } from '../../data/icons/iconRegistry';
import { useCustomIcons } from '../../hooks/useCustomIcons';
import { UserSearch } from '../../components/admin/UserSearch';
import { useAuth, isVerifiedOwnerUser } from '../../context/AuthContext';
import { getAvatarColor, getInitials } from '../../lib/avatar';
import {
  getPublicIdentityLabel,
  getPublicAvatarInitial,
  getPublicAvatarAlt,
  getPublicAvatarSeed,
} from '../../lib/handle';

const formatDate = (awardedAt?: unknown): string => {
  if (!awardedAt) return '—';
  let date: Date | null = null;
  if (typeof (awardedAt as { toDate?: () => Date }).toDate === 'function') {
    date = (awardedAt as { toDate: () => Date }).toDate();
  } else if (awardedAt instanceof Date) {
    date = awardedAt;
  } else if (typeof awardedAt === 'string' || typeof awardedAt === 'number') {
    date = new Date(awardedAt);
  }
  if (!date || isNaN(date.getTime())) return '—';
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  return `${day}/${month}/${year}`;
};

export const AdminBadgeDetail: React.FC = () => {
  const { badgeId } = useParams<{ badgeId: string }>();
  const { user: currentUser, profile: authProfile } = useAuth();
  const { customIcons } = useCustomIcons();

  const canManageUsers =
    !authProfile?.isBanned &&
    (isVerifiedOwnerUser(currentUser) ||
      !!authProfile?.effectivePermissions?.manageUsers);

  const [badge, setBadge] = useState<Badge | null>(null);
  const [recipients, setRecipients] = useState<UserWithBadgeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [revokeTarget, setRevokeTarget] = useState<{
    userBadgeId: string;
    userId: string;
    userName: string;
    cascadingIds: string[];
    cascadingNames: string[];
  } | null>(null);

  const loadData = useCallback(async () => {
    if (!badgeId) return;
    setLoading(true);
    try {
      const [badgeData, usersList] = await Promise.all([
        getBadge(badgeId),
        listUsersWithBadge(badgeId, { includePrivate: canManageUsers }),
      ]);
      setBadge(badgeData);
      setRecipients(usersList);
    } catch (err) {
      console.error('Error loading badge detail:', err);
      setError('Erro ao carregar os dados da insígnia.');
    } finally {
      setLoading(false);
    }
  }, [badgeId, canManageUsers]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleGrant = async (targetUser: SearchUserResult) => {
    if (!badgeId || !currentUser) return;
    setActionLoading(true);
    setError(null);
    try {
      await grantBadge(targetUser.uid, badgeId, currentUser.uid);
      await loadData();
    } catch (err) {
      console.error('Error granting badge:', err);
      setError('Erro ao conceder a insígnia.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleRevokeClick = async (item: UserWithBadgeItem) => {
    setError(null);
    const linked = badge?.linkedTitleIds ?? [];
    let cascadingIds: string[] = [];
    let cascadingNames: string[] = [];

    try {
      if (linked.length > 0) {
        const userTitles = await listUserCollectibles(item.user.uid, 'title');
        const linkedSet = new Set(linked);
        const matched = userTitles.filter((ut) => linkedSet.has(ut.itemId));
        cascadingIds = matched.map((ut) => ut.id);
        if (cascadingIds.length > 0) {
          const titlesData = await listTitlesByIds(
            matched.map((ut) => ut.itemId)
          );
          const nameMap = new Map(titlesData.map((t) => [t.id, t.name]));
          cascadingNames = matched
            .map((ut) => nameMap.get(ut.itemId))
            .filter((n): n is string => Boolean(n));
        }
      }
    } catch (err) {
      console.error('Erro ao buscar títulos vinculados:', err);
    }

    const displayLabel =
      canManageUsers && item.user.displayName?.trim()
        ? item.user.displayName.trim()
        : getPublicIdentityLabel(item.user.handle, item.user.uid);

    setRevokeTarget({
      userBadgeId: item.userBadge.id,
      userId: item.user.uid,
      userName: displayLabel,
      cascadingIds,
      cascadingNames,
    });
  };

  const handleConfirmRevoke = async () => {
    if (!revokeTarget) return;
    setActionLoading(true);
    setError(null);
    try {
      await revokeBadge(revokeTarget.userBadgeId);
      await Promise.all(
        revokeTarget.cascadingIds.map((linkId) => revokeCollectible(linkId))
      );
      setRevokeTarget(null);
      await loadData();
    } catch (err) {
      console.error('Error revoking badge:', err);
      setError('Erro ao remover a insígnia do usuário.');
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-12 text-[var(--text-muted)] text-sm">
        Carregando...
      </div>
    );
  }

  if (!badge) {
    return (
      <div className="space-y-4">
        <Link
          to="/admin/insignias"
          className="inline-flex items-center gap-2 text-sm text-[var(--brand-primary)] hover:underline"
        >
          &larr; Voltar para insígnias
        </Link>
        <p className="text-[var(--text-secondary)]">Insígnia não encontrada.</p>
      </div>
    );
  }

  const IconComponent = resolveIcon(badge.icon, customIcons);
  const existingUserIds = new Set(recipients.map((r) => r.user.uid));

  return (
    <div className="space-y-8 max-w-4xl">
      {/* Back link */}
      <div>
        <Link
          to="/admin/insignias"
          className="inline-flex items-center gap-2 text-sm text-[var(--brand-primary)] hover:underline font-medium"
        >
          &larr; Voltar para insígnias
        </Link>
      </div>

      {error && (
        <div className="p-4 rounded-lg bg-[color-mix(in_srgb,var(--feedback-error)_12%,transparent)] border border-[var(--feedback-error)] text-[var(--feedback-error)] text-sm">
          {error}
        </div>
      )}

      {/* Header: Badge Info */}
      <div className="flex items-start gap-4 p-6 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)]">
        <div className="w-12 h-12 rounded-xl flex items-center justify-center bg-[color-mix(in_srgb,var(--brand-primary)_12%,transparent)] text-[var(--brand-primary)] shrink-0 border border-[color-mix(in_srgb,var(--brand-primary)_30%,transparent)]">
          {IconComponent && <IconComponent className="w-8 h-8" />}
        </div>
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)] m-0 leading-tight">
            {badge.name}
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1.5 m-0 leading-relaxed">
            {badge.description}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* Section 1: Quem tem esta insígnia */}
        <section className="p-6 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] flex flex-col space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[var(--border-subtle)]">
            <h2 className="text-base font-bold text-[var(--text-primary)] m-0">
              Quem tem esta insígnia
            </h2>
            <span className="text-xs font-mono font-bold px-2 py-0.5 rounded-full bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)]">
              {recipients.length}
            </span>
          </div>

          {recipients.length === 0 ? (
            <p className="text-sm text-[var(--text-secondary)] py-4 m-0 text-center">
              Ninguém recebeu esta insígnia ainda.
            </p>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)] max-h-96 overflow-y-auto">
              {recipients.map((item) => {
                const publicLabel = getPublicIdentityLabel(
                  item.user.handle,
                  item.user.uid
                );
                const hasPrivateName =
                  canManageUsers && Boolean(item.user.displayName?.trim());
                const primaryLabel = hasPrivateName
                  ? item.user.displayName!.trim()
                  : publicLabel;
                const secondaryHandle =
                  hasPrivateName && item.user.handle
                    ? `@${item.user.handle}`
                    : null;
                const avatarSeed = hasPrivateName
                  ? primaryLabel
                  : getPublicAvatarSeed(item.user.handle, item.user.uid);
                const avatarInitials = hasPrivateName
                  ? getInitials(primaryLabel)
                  : getPublicAvatarInitial(item.user.handle);
                const avatarAlt = hasPrivateName
                  ? primaryLabel
                  : getPublicAvatarAlt(item.user.handle);

                return (
                  <div
                    key={item.userBadge.id}
                    className="flex items-center justify-between py-3 gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        style={{ backgroundColor: getAvatarColor(avatarSeed) }}
                        className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-[var(--text-on-primary)] shrink-0 overflow-hidden"
                      >
                        {item.user.photoURL ? (
                          <img
                            src={item.user.photoURL}
                            alt={avatarAlt}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          avatarInitials
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <p className="text-sm font-medium text-[var(--text-primary)] truncate m-0">
                            {primaryLabel}
                          </p>
                          {secondaryHandle && (
                            <span className="font-mono text-xs text-[var(--text-secondary)] shrink-0">
                              {secondaryHandle}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[var(--text-muted)] m-0">
                          Concedida em {formatDate(item.userBadge.awardedAt)}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={actionLoading}
                      onClick={() => handleRevokeClick(item)}
                      className="px-2.5 py-1 text-xs font-semibold rounded border border-[var(--border-default)] text-[var(--feedback-error)] hover:border-[var(--feedback-error)] hover:bg-[color-mix(in_srgb,var(--feedback-error)_10%,transparent)] transition-colors cursor-pointer shrink-0 disabled:opacity-50"
                    >
                      Remover
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Section 2: Conceder a um usuário */}
        <section className="p-6 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] flex flex-col space-y-4">
          <div className="pb-3 border-b border-[var(--border-subtle)]">
            <h2 className="text-base font-bold text-[var(--text-primary)] m-0">
              Conceder a um usuário
            </h2>
          </div>

          <UserSearch
            existingUserIds={existingUserIds}
            onSelectUser={handleGrant}
            granting={actionLoading}
          />
        </section>
      </div>

      <RevokeImpactModal
        isOpen={revokeTarget !== null}
        sourceKindLabel="a insígnia"
        sourceName={badge.name}
        userName={revokeTarget?.userName ?? ''}
        cascadingKindLabel="títulos"
        cascadingNames={revokeTarget?.cascadingNames ?? []}
        onConfirm={handleConfirmRevoke}
        onCancel={() => !actionLoading && setRevokeTarget(null)}
        saving={actionLoading}
      />
    </div>
  );
};
