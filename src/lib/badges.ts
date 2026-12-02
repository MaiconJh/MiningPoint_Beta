import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  limit,
  type DocumentData,
} from 'firebase/firestore';
import { db } from './firebase';
import { Badge, UserBadge } from '../types/profile';
import { createCollectibleRepository } from './collectibles';
import {
  countUsersWithCollectible,
  listUsersWithCollectible,
  grantCollectible,
  revokeCollectible,
  type CollectibleUserSummary,
  type ListUsersWithCollectibleOptions,
} from './collectibleLinks';
import {
  getPrivateUserProfilesByUids,
  searchPrivateUsers,
} from './privateProfile';

export interface BadgeFormData {
  name: string;
  description: string;
  icon: string;
  rarityId?: string | null;
  categoryId?: string | null;
  originId?: string | null;
  collectionId?: string | null;
  order?: number;
  linkedTitleIds?: string[];
}

export interface UserWithBadgeItem {
  userBadge: UserBadge;
  user: CollectibleUserSummary;
}

export interface SearchUserResult {
  uid: string;
  handle: string | null;
  shortId: string;
  photoURL: string | null;
  displayName?: string | null;
  email?: string | null;
}

export interface SearchUsersOptions {
  includePrivate?: boolean;
}

const parseBadgeDoc = (id: string, data: DocumentData): Badge => {
  return {
    id,
    name: data.name || '',
    description: data.description || '',
    icon: data.icon || 'award',
    createdAt: data.createdAt,
    createdBy: data.createdBy || '',
    rarityId: data.rarityId || null,
    categoryId: data.categoryId || null,
    originId: data.originId || null,
    collectionId: data.collectionId || null,
    order: typeof data.order === 'number' ? Math.max(0, Math.min(999, data.order)) : 0,
    linkedTitleIds: Array.isArray(data.linkedTitleIds) ? data.linkedTitleIds : [],
  };
};

const badgeRepository = createCollectibleRepository<Badge, BadgeFormData>({
  collectionName: 'badges',
  fallbackSlug: 'insignia',
  logItemName: 'badge',
  userCountErrorMessage: 'Não é possível excluir: há usuários com esta insígnia.',
  deleteErrorMessage: 'Erro ao excluir a insígnia.',
  parse: parseBadgeDoc,
  formatCreatePayload: (data) => ({
    name: data.name.trim(),
    description: data.description.trim(),
    icon: data.icon,
    rarityId: data.rarityId || null,
    categoryId: data.categoryId || null,
    originId: data.originId || null,
    collectionId: data.collectionId || null,
    order: typeof data.order === 'number' && !isNaN(data.order) ? Math.max(0, Math.min(999, data.order)) : 0,
    linkedTitleIds: data.linkedTitleIds ?? [],
  }),
  formatUpdatePayload: (data) => {
    const payload: Record<string, unknown> = {};
    if (data.name !== undefined) payload.name = data.name.trim();
    if (data.description !== undefined) payload.description = data.description.trim();
    if (data.icon !== undefined) payload.icon = data.icon;
    if (data.rarityId !== undefined) payload.rarityId = data.rarityId || null;
    if (data.categoryId !== undefined) payload.categoryId = data.categoryId || null;
    if (data.originId !== undefined) payload.originId = data.originId || null;
    if (data.collectionId !== undefined) payload.collectionId = data.collectionId || null;
    if (data.order !== undefined) {
      payload.order = typeof data.order === 'number' && !isNaN(data.order) ? Math.max(0, Math.min(999, data.order)) : 0;
    }
    if (data.linkedTitleIds !== undefined) {
      payload.linkedTitleIds = data.linkedTitleIds;
    }
    return payload;
  },
  clientSort: (a, b) => (a.order ?? 0) - (b.order ?? 0) || a.name.localeCompare(b.name),
  countUsersWith: (badgeId) => countUsersWithCollectible('badge', badgeId),
});

export const listBadges = async (): Promise<Badge[]> => badgeRepository.list();

export const getBadge = async (badgeId: string): Promise<Badge | null> =>
  badgeRepository.get(badgeId);

export const createBadge = async (
  data: BadgeFormData,
  createdBy: string
): Promise<{ id: string }> => badgeRepository.create(data, createdBy);

export const updateBadge = async (
  badgeId: string,
  data: Partial<BadgeFormData>
): Promise<void> => badgeRepository.update(badgeId, data);

export const countUsersWithBadge = async (badgeId: string): Promise<number> =>
  badgeRepository.countUsersWith(badgeId);

export const deleteBadge = async (
  badgeId: string
): Promise<{ success: boolean; error?: string }> => badgeRepository.remove(badgeId);

export const listUsersWithBadge = async (
  badgeId: string,
  options: ListUsersWithCollectibleOptions = {}
): Promise<UserWithBadgeItem[]> => {
  const items = await listUsersWithCollectible('badge', badgeId, options);
  return items.map((item) => ({
    userBadge: {
      id: item.userCollectible.id,
      userId: item.userCollectible.userId,
      badgeId: item.userCollectible.itemId,
      awardedAt: item.userCollectible.awardedAt,
      awardedBy: item.userCollectible.awardedBy,
    },
    user: item.user,
  }));
};

export const grantBadge = async (
  userId: string,
  badgeId: string,
  awardedBy: string
): Promise<string> => {
  const result = await grantCollectible(userId, 'badge', badgeId, awardedBy);
  try {
    const badge = await getBadge(badgeId);
    if (badge && Array.isArray(badge.linkedTitleIds) && badge.linkedTitleIds.length > 0) {
      await Promise.all(
        badge.linkedTitleIds.map((targetTitleId) =>
          grantCollectible(userId, 'title', targetTitleId, awardedBy)
        )
      );
    }
  } catch (err) {
    console.error('Erro ao propagar ganchos da insígnia:', err);
  }
  return result;
};

export const revokeBadge = async (userBadgeId: string): Promise<void> => {
  return revokeCollectible(userBadgeId);
};

/**
 * Searches users for admin pickers.
 * - Always searches `users` by `@handle`, `shortId`, and exact `uid`.
 * - Only queries `privateUsers` (`displayName`/`email`) when `options.includePrivate === true`
 *   (admins with `manageUsers`), preventing `permission-denied` for `manageBadges`-only admins.
 */
export const searchUsers = async (
  searchQuery: string,
  options: SearchUsersOptions = {}
): Promise<SearchUserResult[]> => {
  if (!db) return [];
  const qStr = searchQuery.trim();
  if (!qStr) return [];

  const includePrivate = options.includePrivate === true;

  try {
    const usersRef = collection(db, 'users');
    const normalizedHandle = qStr.replace(/^@+/, '').toLowerCase();
    const resultsMap = new Map<string, SearchUserResult>();

    const handleQuery = normalizedHandle
      ? query(
          usersRef,
          where('handle', '>=', normalizedHandle),
          where('handle', '<=', normalizedHandle + '\uf8ff'),
          limit(10)
        )
      : null;

    const shortIdQuery = query(
      usersRef,
      where('shortId', '>=', qStr),
      where('shortId', '<=', qStr + '\uf8ff'),
      limit(10)
    );

    const [snapHandle, snapShortId, privateMatches] = await Promise.all([
      handleQuery ? getDocs(handleQuery).catch(() => null) : Promise.resolve(null),
      getDocs(shortIdQuery).catch(() => null),
      includePrivate ? searchPrivateUsers(qStr, 10) : Promise.resolve([]),
    ]);

    const addPublicDoc = (id: string, data: DocumentData) => {
      const existing = resultsMap.get(id);
      resultsMap.set(id, {
        uid: id,
        handle:
          typeof data.handle === 'string' && data.handle.trim()
            ? data.handle.trim().toLowerCase()
            : existing?.handle ?? null,
        shortId: typeof data.shortId === 'string' ? data.shortId : existing?.shortId ?? '',
        photoURL: data.photoURL || existing?.photoURL || null,
        ...(includePrivate
          ? {
              displayName: existing?.displayName ?? null,
              email: existing?.email ?? null,
            }
          : {}),
      });
    };

    snapHandle?.forEach((d) => addPublicDoc(d.id, d.data()));
    snapShortId?.forEach((d) => addPublicDoc(d.id, d.data()));

    // Exact UID match when term looks like a UID
    if (!resultsMap.has(qStr) && /^[A-Za-z0-9_-]{8,}$/.test(qStr)) {
      const directSnap = await getDoc(doc(db, 'users', qStr)).catch(() => null);
      if (directSnap && directSnap.exists()) {
        addPublicDoc(directSnap.id, directSnap.data());
      }
    }

    if (includePrivate) {
      const privateByUid = new Map<string, { displayName: string; email: string }>();
      privateMatches.forEach((p) => {
        privateByUid.set(p.uid, { displayName: p.displayName, email: p.email });
      });

      // Hydrate public docs for private matches not yet in resultsMap
      const missingPublicUids = privateMatches
        .map((p) => p.uid)
        .filter((uid) => !resultsMap.has(uid));

      if (missingPublicUids.length > 0) {
        const publicSnaps = await Promise.all(
          missingPublicUids.map((uid) => getDoc(doc(db!, 'users', uid)).catch(() => null))
        );
        publicSnaps.forEach((s) => {
          if (s && s.exists()) {
            addPublicDoc(s.id, s.data());
          }
        });
      }

      // Hydrate private docs for public matches missing private info
      const missingPrivateUids = Array.from(resultsMap.keys()).filter(
        (uid) => !privateByUid.has(uid)
      );
      if (missingPrivateUids.length > 0) {
        const hydrated = await getPrivateUserProfilesByUids(missingPrivateUids);
        hydrated.forEach((p, uid) => {
          privateByUid.set(uid, { displayName: p.displayName, email: p.email });
        });
      }

      resultsMap.forEach((entry, uid) => {
        const priv = privateByUid.get(uid);
        entry.displayName = priv?.displayName ?? null;
        entry.email = priv?.email ?? null;
      });
    }

    return Array.from(resultsMap.values());
  } catch (error) {
    console.error('Error searching users:', error);
    return [];
  }
};
