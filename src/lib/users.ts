import {
  collection,
  doc,
  getDoc,
  getDocs,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  startAfter,
  writeBatch,
  runTransaction,
  serverTimestamp,
  deleteField,
  type DocumentSnapshot,
  type DocumentData,
} from 'firebase/firestore';
import { db } from './firebase';
import {
  UserProfile,
  PrivateUserProfile,
  UserAttributes,
  MAX_PERSONAL_HANDLE_CHANGES,
} from '../types/profile';
import { Group } from '../types/group';
import { listGroups } from './groups';
import { normalizeUserProfile, getUserProfile } from './profile';
import {
  getPrivateUserProfilesByUids,
  deletePrivateUserProfile,
  searchPrivateUsers,
} from './privateProfile';
import { deriveIsStaff, unionUserPermissions } from './permissions';
import { validateHandle } from './handle';
import { ensureUniqueShortId } from './shortId';
import { deleteCollectiblesForUser } from './collectibleLinks';

export interface ListUsersOptions {
  limitCount?: number;
  lastDoc?: DocumentSnapshot | null;
  groupId?: string | null;
  searchQuery?: string | null;
  onlyPublic?: boolean;
}

export interface ListUsersResult {
  users: UserProfile[];
  lastDoc: DocumentSnapshot | null;
  hasMore: boolean;
}

export interface AdminUserItem {
  profile: UserProfile;
  privateProfile: PrivateUserProfile | null;
}

export interface ListAdminUsersOptions {
  limitCount?: number;
  lastDoc?: DocumentSnapshot | null;
  groupId?: string | null;
  searchQuery?: string | null;
}

export interface ListAdminUsersResult {
  items: AdminUserItem[];
  lastDoc: DocumentSnapshot | null;
  hasMore: boolean;
}

const attachGroupsToProfile = (
  profile: UserProfile,
  groupMap: Map<string, Group>
): UserProfile => {
  const primaryGroup = profile.primaryGroupId
    ? groupMap.get(profile.primaryGroupId) || null
    : null;
  const secondaryGroups: Group[] = [];
  profile.secondaryGroupIds.forEach((id) => {
    const g = groupMap.get(id);
    if (g) secondaryGroups.push(g);
  });
  profile.group = primaryGroup;
  profile.primaryGroup = primaryGroup;
  profile.secondaryGroups = secondaryGroups;
  return profile;
};

const matchesGroupFilter = (profile: UserProfile, groupId?: string | null): boolean => {
  const selected = groupId?.trim();
  if (!selected || selected === 'all') return true;
  return (
    profile.primaryGroupId === selected ||
    profile.secondaryGroupIds.includes(selected)
  );
};

export const listUsers = async (options: ListUsersOptions = {}): Promise<ListUsersResult> => {
  if (!db) return { users: [], lastDoc: null, hasMore: false };

  const pageSize = options.limitCount || 25;
  const rawQuery = options.searchQuery?.trim();
  const selectedGroupId = options.groupId?.trim();

  try {
    const allGroups = await listGroups();
    const groupMap = new Map<string, Group>();
    allGroups.forEach((g) => groupMap.set(g.id, g));

    const usersRef = collection(db, 'users');

    if (rawQuery) {
      const normalizedHandleQuery = rawQuery.replace(/^@+/, '').toLowerCase();
      const shortIdQueryText = rawQuery;
      const resultsMap = new Map<string, UserProfile>();

      const handleConstraints: unknown[] = [];
      if (options.onlyPublic) {
        handleConstraints.push(where('visibility', '==', 'public'));
      }
      handleConstraints.push(
        where('handle', '>=', normalizedHandleQuery),
        where('handle', '<=', normalizedHandleQuery + '\uf8ff'),
        orderBy('handle', 'asc'),
        limit(pageSize)
      );

      const shortIdConstraints: unknown[] = [];
      if (options.onlyPublic) {
        shortIdConstraints.push(where('visibility', '==', 'public'));
      }
      shortIdConstraints.push(
        where('shortId', '>=', shortIdQueryText),
        where('shortId', '<=', shortIdQueryText + '\uf8ff'),
        orderBy('shortId', 'asc'),
        limit(pageSize)
      );

      const [handleSnap, shortIdSnap] = await Promise.all([
        normalizedHandleQuery
          // @ts-expect-error query constraints spreading
          ? getDocs(query(usersRef, ...handleConstraints)).catch(() => null)
          : Promise.resolve(null),
        // @ts-expect-error query constraints spreading
        getDocs(query(usersRef, ...shortIdConstraints)).catch(() => null),
      ]);

      handleSnap?.docs.forEach((d) => {
        const profile = attachGroupsToProfile(normalizeUserProfile(d.data(), d.id), groupMap);
        resultsMap.set(d.id, profile);
      });

      shortIdSnap?.docs.forEach((d) => {
        if (!resultsMap.has(d.id)) {
          const profile = attachGroupsToProfile(normalizeUserProfile(d.data(), d.id), groupMap);
          resultsMap.set(d.id, profile);
        }
      });

      let users = Array.from(resultsMap.values());
      if (selectedGroupId && selectedGroupId !== 'all') {
        users = users.filter((u) => matchesGroupFilter(u, selectedGroupId));
      }

      return {
        users,
        lastDoc: null,
        hasMore: false,
      };
    }

    // Composite index when onlyPublic === true: `visibility` ASC, `createdAt` DESC.
    const constraints: unknown[] = [];
    if (options.onlyPublic) {
      constraints.push(where('visibility', '==', 'public'));
    }
    constraints.push(orderBy('createdAt', 'desc'), limit(pageSize + 1));

    if (options.lastDoc) {
      constraints.push(startAfter(options.lastDoc));
    }

    // @ts-expect-error query constraints spreading
    const q = query(usersRef, ...constraints);
    const snap = await getDocs(q);
    const docs = snap.docs;
    const hasMore = docs.length > pageSize;
    const pageDocs = hasMore ? docs.slice(0, pageSize) : docs;
    const newLastDoc = pageDocs.length > 0 ? pageDocs[pageDocs.length - 1] : null;

    let users: UserProfile[] = pageDocs.map((d) =>
      attachGroupsToProfile(normalizeUserProfile(d.data(), d.id), groupMap)
    );

    if (selectedGroupId && selectedGroupId !== 'all') {
      users = users.filter((u) => matchesGroupFilter(u, selectedGroupId));
    }

    return {
      users,
      lastDoc: newLastDoc,
      hasMore,
    };
  } catch (error) {
    console.error('Error listing users:', error);
    return { users: [], lastDoc: null, hasMore: false };
  }
};

/**
 * Admin-only listing (requires manageUsers):
 * - Without searchQuery: paginates `users` by `createdAt` DESC with `startAfter` and
 *   batch-hydrates `privateUsers/{uid}` for the loaded page.
 * - With searchQuery: runs prefix queries on `users` (`handle`, `shortId`) and on
 *   `privateUsers` (`displayName`, `email`), merges unique UIDs, hydrates both sides,
 *   and applies group filtering.
 */
export const listAdminUsers = async (
  options: ListAdminUsersOptions = {}
): Promise<ListAdminUsersResult> => {
  if (!db) return { items: [], lastDoc: null, hasMore: false };

  const pageSize = options.limitCount || 25;
  const rawQuery = options.searchQuery?.trim();
  const selectedGroupId = options.groupId?.trim();

  try {
    const allGroups = await listGroups();
    const groupMap = new Map<string, Group>();
    allGroups.forEach((g) => groupMap.set(g.id, g));

    const usersRef = collection(db, 'users');

    if (rawQuery) {
      const normalizedHandle = rawQuery.replace(/^@+/, '').toLowerCase();

      const [handleSnap, shortIdSnap, privateMatches] = await Promise.all([
        normalizedHandle
          ? getDocs(
              query(
                usersRef,
                where('handle', '>=', normalizedHandle),
                where('handle', '<=', normalizedHandle + '\uf8ff'),
                limit(pageSize)
              )
            ).catch(() => null)
          : Promise.resolve(null),
        getDocs(
          query(
            usersRef,
            where('shortId', '>=', rawQuery),
            where('shortId', '<=', rawQuery + '\uf8ff'),
            limit(pageSize)
          )
        ).catch(() => null),
        searchPrivateUsers(rawQuery, pageSize),
      ]);

      const profileMap = new Map<string, UserProfile>();
      const privateMap = new Map<string, PrivateUserProfile>();

      handleSnap?.docs.forEach((d) => {
        profileMap.set(d.id, attachGroupsToProfile(normalizeUserProfile(d.data(), d.id), groupMap));
      });
      shortIdSnap?.docs.forEach((d) => {
        if (!profileMap.has(d.id)) {
          profileMap.set(d.id, attachGroupsToProfile(normalizeUserProfile(d.data(), d.id), groupMap));
        }
      });
      privateMatches.forEach((priv) => {
        privateMap.set(priv.uid, priv);
      });

      // Exact UID lookup fallback if user typed a UID
      if (!profileMap.has(rawQuery) && /^[A-Za-z0-9_-]{12,}$/.test(rawQuery)) {
        try {
          const directSnap = await getDoc(doc(db, 'users', rawQuery));
          if (directSnap.exists()) {
            profileMap.set(
              directSnap.id,
              attachGroupsToProfile(normalizeUserProfile(directSnap.data(), directSnap.id), groupMap)
            );
          }
        } catch {
          // ignore
        }
      }

      // Hydrate missing public profiles for private matches
      const missingPublicUids = Array.from(privateMap.keys()).filter((uid) => !profileMap.has(uid));
      if (missingPublicUids.length > 0) {
        const publicSnaps = await Promise.all(
          missingPublicUids.map((uid) => getDoc(doc(db!, 'users', uid)).catch(() => null))
        );
        publicSnaps.forEach((snap) => {
          if (snap && snap.exists()) {
            profileMap.set(
              snap.id,
              attachGroupsToProfile(normalizeUserProfile(snap.data(), snap.id), groupMap)
            );
          }
        });
      }

      // Hydrate missing private profiles for public matches
      const missingPrivateUids = Array.from(profileMap.keys()).filter((uid) => !privateMap.has(uid));
      if (missingPrivateUids.length > 0) {
        const hydratedPrivate = await getPrivateUserProfilesByUids(missingPrivateUids);
        hydratedPrivate.forEach((priv, uid) => privateMap.set(uid, priv));
      }

      let items: AdminUserItem[] = Array.from(profileMap.values()).map((profile) => ({
        profile,
        privateProfile: privateMap.get(profile.uid) ?? null,
      }));

      if (selectedGroupId && selectedGroupId !== 'all') {
        items = items.filter((item) => matchesGroupFilter(item.profile, selectedGroupId));
      }

      return {
        items,
        lastDoc: null,
        hasMore: false,
      };
    }

    const constraints: unknown[] = [orderBy('createdAt', 'desc'), limit(pageSize + 1)];
    if (options.lastDoc) {
      constraints.push(startAfter(options.lastDoc));
    }

    // @ts-expect-error query constraints spreading
    const snap = await getDocs(query(usersRef, ...constraints));
    const docs = snap.docs;
    const hasMore = docs.length > pageSize;
    const pageDocs = hasMore ? docs.slice(0, pageSize) : docs;
    const newLastDoc = pageDocs.length > 0 ? pageDocs[pageDocs.length - 1] : null;

    let profiles = pageDocs.map((d) =>
      attachGroupsToProfile(normalizeUserProfile(d.data(), d.id), groupMap)
    );

    if (selectedGroupId && selectedGroupId !== 'all') {
      profiles = profiles.filter((p) => matchesGroupFilter(p, selectedGroupId));
    }

    const privateMap = await getPrivateUserProfilesByUids(profiles.map((p) => p.uid));
    const items: AdminUserItem[] = profiles.map((profile) => ({
      profile,
      privateProfile: privateMap.get(profile.uid) ?? null,
    }));

    return {
      items,
      lastDoc: newLastDoc,
      hasMore,
    };
  } catch (error) {
    console.error('Error listing admin users:', error);
    return { items: [], lastDoc: null, hasMore: false };
  }
};

export const getUser = async (uid: string): Promise<UserProfile | null> => {
  return getUserProfile(uid);
};

export const recomputeUser = async (
  uid: string,
  cachedGroupMap?: Map<string, Group>
): Promise<{ isStaff: boolean; effectivePermissions: UserProfile['effectivePermissions'] } | null> => {
  if (!db || !uid) return null;

  try {
    const userSnap = await getDoc(doc(db, 'users', uid));
    if (!userSnap.exists()) return null;

    const data = userSnap.data();
    let groupMap = cachedGroupMap;
    if (!groupMap) {
      const allGroups = await listGroups();
      groupMap = new Map<string, Group>();
      allGroups.forEach((g) => groupMap!.set(g.id, g));
    }

    const primaryId = data.primaryGroupId || data.groupId || 'visitante';
    const secondaryIds: string[] = Array.isArray(data.secondaryGroupIds)
      ? data.secondaryGroupIds
      : [];

    const userGroups: Group[] = [];
    const primaryG = groupMap.get(primaryId);
    if (primaryG) userGroups.push(primaryG);
    for (const sid of secondaryIds) {
      const secG = groupMap.get(sid);
      if (secG) userGroups.push(secG);
    }

    const isStaff = deriveIsStaff(userGroups);
    const effectivePermissions = unionUserPermissions(userGroups);

    await updateDoc(doc(db, 'users', uid), {
      isStaff,
      effectivePermissions,
    });

    return { isStaff, effectivePermissions };
  } catch (err) {
    console.error(`Error recomputing user ${uid}:`, err);
    return null;
  }
};

export const setPrimaryGroup = async (
  uid: string,
  primaryGroupId: string
): Promise<void> => {
  if (!db || !uid || !primaryGroupId) return;

  const allGroups = await listGroups();
  const groupMap = new Map<string, Group>();
  allGroups.forEach((g) => groupMap.set(g.id, g));

  const userSnap = await getDoc(doc(db, 'users', uid));
  const userData = userSnap.exists() ? userSnap.data() : {};
  let secondaryIds: string[] = Array.isArray(userData.secondaryGroupIds)
    ? userData.secondaryGroupIds
    : [];

  secondaryIds = secondaryIds.filter((id) => id !== primaryGroupId);

  const userGroups: Group[] = [];
  const primaryG = groupMap.get(primaryGroupId);
  if (primaryG) userGroups.push(primaryG);
  for (const sid of secondaryIds) {
    const secG = groupMap.get(sid);
    if (secG) userGroups.push(secG);
  }

  const isStaff = deriveIsStaff(userGroups);
  const effectivePermissions = unionUserPermissions(userGroups);

  await updateDoc(doc(db, 'users', uid), {
    primaryGroupId,
    secondaryGroupIds: secondaryIds,
    isStaff,
    effectivePermissions,
  });
};

export const setSecondaryGroups = async (
  uid: string,
  secondaryGroupIds: string[]
): Promise<void> => {
  if (!db || !uid) return;

  const allGroups = await listGroups();
  const groupMap = new Map<string, Group>();
  allGroups.forEach((g) => groupMap.set(g.id, g));

  const userSnap = await getDoc(doc(db, 'users', uid));
  const userData = userSnap.exists() ? userSnap.data() : {};
  const primaryId = userData.primaryGroupId || 'visitante';

  const cleanSecondaryIds = Array.from(
    new Set(secondaryGroupIds.filter((id) => id !== primaryId))
  );

  const userGroups: Group[] = [];
  const primaryG = groupMap.get(primaryId);
  if (primaryG) userGroups.push(primaryG);
  for (const sid of cleanSecondaryIds) {
    const secG = groupMap.get(sid);
    if (secG) userGroups.push(secG);
  }

  const isStaff = deriveIsStaff(userGroups);
  const effectivePermissions = unionUserPermissions(userGroups);

  await updateDoc(doc(db, 'users', uid), {
    secondaryGroupIds: cleanSecondaryIds,
    isStaff,
    effectivePermissions,
  });
};

export const setAttributes = async (
  uid: string,
  attributes: UserAttributes
): Promise<void> => {
  if (!db || !uid) return;
  await updateDoc(doc(db, 'users', uid), {
    attributes,
  });
};

export const setVisibility = async (
  uid: string,
  visibility: 'public' | 'private'
): Promise<void> => {
  if (!db || !uid) return;
  await updateDoc(doc(db, 'users', uid), {
    visibility,
  });
};

export const banUser = async (uid: string, adminUid: string): Promise<void> => {
  if (!db || !uid) return;
  await updateDoc(doc(db, 'users', uid), {
    isBanned: true,
    bannedAt: serverTimestamp(),
    bannedBy: adminUid,
  });
};

export const unbanUser = async (uid: string): Promise<void> => {
  if (!db || !uid) return;
  await updateDoc(doc(db, 'users', uid), {
    isBanned: false,
    bannedAt: null,
    bannedBy: null,
  });
};

export const deleteUser = async (uid: string): Promise<void> => {
  if (!db || !uid) return;

  // 1. Release handle reservation if present
  try {
    const userSnap = await getDoc(doc(db, 'users', uid));
    if (userSnap.exists()) {
      const handle = userSnap.data()?.handle;
      if (typeof handle === 'string' && handle.trim()) {
        const normalized = handle.trim().toLowerCase();
        const handleRef = doc(db, 'userHandles', normalized);
        const handleSnap = await getDoc(handleRef);
        if (handleSnap.exists() && handleSnap.data()?.uid === uid) {
          await deleteDoc(handleRef);
        }
      }
    }
  } catch (err) {
    console.error(`Error releasing handle for user ${uid}:`, err);
  }

  // 2. Delete public user doc
  await deleteDoc(doc(db, 'users', uid));

  // 3. Delete private user doc
  await deletePrivateUserProfile(uid);

  // 4. Delete all userCollectibles referencing uid
  await deleteCollectiblesForUser(uid);
};

export const bulkAssignGroup = async (
  uids: string[],
  groupId: string,
  mode: 'primary' | 'secondary',
  onProgress?: (done: number, total: number) => void
): Promise<{ successCount: number; failedUids: string[] }> => {
  if (!db || uids.length === 0 || !groupId) {
    return { successCount: 0, failedUids: [] };
  }

  const allGroups = await listGroups();
  const groupMap = new Map<string, Group>();
  allGroups.forEach((g) => groupMap.set(g.id, g));

  const targetGroup = groupMap.get(groupId);
  if (!targetGroup) {
    throw new Error('Grupo não encontrado');
  }

  const BATCH_SIZE = 400;
  let doneCount = 0;
  const failedUids: string[] = [];

  for (let i = 0; i < uids.length; i += BATCH_SIZE) {
    const chunk = uids.slice(i, i + BATCH_SIZE);
    const batch = writeBatch(db);
    const batchPromises = chunk.map((uid) => getDoc(doc(db!, 'users', uid)));
    const docSnaps = await Promise.all(batchPromises);

    const validUpdates: { uid: string; data: DocumentData }[] = [];

    for (let j = 0; j < chunk.length; j++) {
      const uid = chunk[j];
      const snap = docSnaps[j];
      if (!snap.exists()) {
        failedUids.push(uid);
        continue;
      }

      const userData = snap.data();
      let primaryId = userData.primaryGroupId || userData.groupId || 'visitante';
      let secondaryIds: string[] = Array.isArray(userData.secondaryGroupIds)
        ? [...userData.secondaryGroupIds]
        : [];

      if (mode === 'primary') {
        primaryId = groupId;
        secondaryIds = secondaryIds.filter((id) => id !== groupId);
      } else {
        if (primaryId !== groupId && !secondaryIds.includes(groupId)) {
          secondaryIds.push(groupId);
        }
      }

      const userGroups: Group[] = [];
      const primaryG = groupMap.get(primaryId);
      if (primaryG) userGroups.push(primaryG);
      for (const sid of secondaryIds) {
        const secG = groupMap.get(sid);
        if (secG) userGroups.push(secG);
      }

      const isStaff = deriveIsStaff(userGroups);
      const effectivePermissions = unionUserPermissions(userGroups);

      batch.update(doc(db!, 'users', uid), {
        primaryGroupId: primaryId,
        secondaryGroupIds: secondaryIds,
        isStaff,
        effectivePermissions,
      });

      validUpdates.push({ uid, data: userData });
    }

    try {
      await batch.commit();
      doneCount += validUpdates.length;
      if (onProgress) {
        onProgress(doneCount, uids.length);
      }
    } catch (batchErr) {
      console.error('Batch commit failed for chunk:', batchErr);
      validUpdates.forEach((u) => failedUids.push(u.uid));
    }
  }

  return { successCount: doneCount, failedUids };
};

export const recomputeAllUsers = async (
  onProgress?: (done: number, total: number) => void
): Promise<{ syncedCount: number; unchangedCount: number; totalCount: number }> => {
  if (!db) return { syncedCount: 0, unchangedCount: 0, totalCount: 0 };

  const allGroups = await listGroups();
  const groupMap = new Map<string, Group>();
  allGroups.forEach((g) => groupMap.set(g.id, g));

  const usersSnap = await getDocs(collection(db, 'users'));
  const allDocs = usersSnap.docs;
  const totalCount = allDocs.length;

  let syncedCount = 0;
  let unchangedCount = 0;
  let processedCount = 0;

  const BATCH_SIZE = 400;

  for (let i = 0; i < allDocs.length; i += BATCH_SIZE) {
    const chunk = allDocs.slice(i, i + BATCH_SIZE);
    const batch = writeBatch(db);
    let batchHasUpdates = false;

    for (const d of chunk) {
      const data = d.data();
      const primaryId = data.primaryGroupId || data.groupId || 'visitante';
      const secondaryIds: string[] = Array.isArray(data.secondaryGroupIds)
        ? data.secondaryGroupIds
        : [];

      const userGroups: Group[] = [];
      const primaryG = groupMap.get(primaryId);
      if (primaryG) userGroups.push(primaryG);
      for (const sid of secondaryIds) {
        const secG = groupMap.get(sid);
        if (secG) userGroups.push(secG);
      }

      const newIsStaff = deriveIsStaff(userGroups);
      const newPerms = unionUserPermissions(userGroups);

      const currentStaff = !!data.isStaff;
      const currentPerms = data.effectivePermissions || {};
      const permsChanged =
        currentPerms.accessPanel !== newPerms.accessPanel ||
        currentPerms.manageUsers !== newPerms.manageUsers ||
        currentPerms.manageGroups !== newPerms.manageGroups ||
        currentPerms.manageBadges !== newPerms.manageBadges ||
        currentPerms.manageForum !== newPerms.manageForum ||
        currentPerms.manageContent !== newPerms.manageContent ||
        currentPerms.manageCatalogs !== newPerms.manageCatalogs;

      if (currentStaff !== newIsStaff || permsChanged) {
        batch.update(d.ref, {
          isStaff: newIsStaff,
          effectivePermissions: newPerms,
        });
        batchHasUpdates = true;
        syncedCount++;
      } else {
        unchangedCount++;
      }

      processedCount++;
    }

    if (batchHasUpdates) {
      try {
        await batch.commit();
      } catch (err) {
        console.error('Error committing recompute batch:', err);
      }
    }

    if (onProgress) {
      onProgress(processedCount, totalCount);
    }
  }

  return { syncedCount, unchangedCount, totalCount };
};

export const checkHandleUniqueness = async (uid: string, handle: string): Promise<void> => {
  if (!db) throw new Error('Banco de dados indisponível.');

  const normalized = handle.trim().toLowerCase();

  // 1. Check atomic reservation doc userHandles/{handle}
  const reservationSnap = await getDoc(doc(db, 'userHandles', normalized));
  if (reservationSnap.exists() && reservationSnap.data()?.uid !== uid) {
    throw new Error('Este @nick já está em uso por outro usuário.');
  }

  const usersRef = collection(db, 'users');

  // 2. Check legacy/unmigrated users with same handle
  const handleQuery = query(usersRef, where('handle', '==', normalized));
  const handleSnap = await getDocs(handleQuery);
  for (const docSnap of handleSnap.docs) {
    if (docSnap.id !== uid) {
      throw new Error('Este @nick já está em uso por outro usuário.');
    }
  }

  // 3. Check collision with another user's shortId
  const shortIdQuery = query(usersRef, where('shortId', '==', normalized));
  const shortIdSnap = await getDocs(shortIdQuery);
  for (const docSnap of shortIdSnap.docs) {
    if (docSnap.id !== uid) {
      throw new Error('Este @nick coincide com o identificador de outro usuário.');
    }
  }
};

const readEffectiveHandleChangeCount = (data: DocumentData): number => {
  if (typeof data.handleChangeCount === 'number' && !Number.isNaN(data.handleChangeCount)) {
    return Math.max(0, Math.min(MAX_PERSONAL_HANDLE_CHANGES, Math.floor(data.handleChangeCount)));
  }
  return data.hasRedefinedHandle === true ? 1 : 0;
};

/**
 * Initial @handle setup (mandatory onboarding or after admin clear).
 * Uses Firestore runTransaction to reserve `userHandles/{handle}` and update `users/{uid}`
 * without incrementing `handleChangeCount`.
 */
export const setInitialHandle = async (uid: string, rawHandle: string): Promise<void> => {
  if (!db || !uid) throw new Error('Parâmetros inválidos.');

  const validation = validateHandle(rawHandle);
  if (!validation.valid) {
    throw new Error(validation.reason);
  }

  const h = validation.handle;
  await checkHandleUniqueness(uid, h);

  const firestoreDb = db;
  await runTransaction(firestoreDb, async (tx) => {
    const userRef = doc(firestoreDb, 'users', uid);
    const newHandleRef = doc(firestoreDb, 'userHandles', h);

    const [userSnap, newHandleSnap] = await Promise.all([
      tx.get(userRef),
      tx.get(newHandleRef),
    ]);

    if (!userSnap.exists()) {
      throw new Error('Usuário não encontrado.');
    }

    const userData = userSnap.data();
    const existingHandle =
      typeof userData.handle === 'string' && userData.handle.trim()
        ? userData.handle.trim().toLowerCase()
        : null;

    if (existingHandle && existingHandle !== h) {
      throw new Error('Este perfil já possui um @nick definido. Use a opção de alteração.');
    }

    if (newHandleSnap.exists() && newHandleSnap.data()?.uid !== uid) {
      throw new Error('Este @nick já está em uso por outro usuário.');
    }

    const currentCount = readEffectiveHandleChangeCount(userData);

    if (!newHandleSnap.exists()) {
      tx.set(newHandleRef, {
        uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    tx.update(userRef, {
      handle: h,
      handleChangeCount: currentCount,
    });
  });
};

export const setHandle = setInitialHandle;

/**
 * Personal @handle change (up to MAX_PERSONAL_HANDLE_CHANGES = 2).
 * Atomically reserves `userHandles/{newHandle}`, releases `userHandles/{oldHandle}`,
 * and increments `handleChangeCount` by 1 inside a single Firestore transaction.
 */
export const changePersonalHandle = async (uid: string, rawHandle: string): Promise<void> => {
  if (!db || !uid) throw new Error('Parâmetros inválidos.');

  const validation = validateHandle(rawHandle);
  if (!validation.valid) {
    throw new Error(validation.reason);
  }

  const h = validation.handle;
  await checkHandleUniqueness(uid, h);

  const firestoreDb = db;
  await runTransaction(firestoreDb, async (tx) => {
    const userRef = doc(firestoreDb, 'users', uid);
    const newHandleRef = doc(firestoreDb, 'userHandles', h);

    const userSnap = await tx.get(userRef);
    if (!userSnap.exists()) {
      throw new Error('Usuário não encontrado.');
    }

    const userData = userSnap.data();
    const oldHandle =
      typeof userData.handle === 'string' && userData.handle.trim()
        ? userData.handle.trim().toLowerCase()
        : null;

    if (oldHandle === h) {
      return;
    }

    const currentCount = readEffectiveHandleChangeCount(userData);

    if (oldHandle && currentCount >= MAX_PERSONAL_HANDLE_CHANGES) {
      throw new Error('Você já atingiu o limite de 2 alterações pessoais de @nick.');
    }

    const newHandleSnap = await tx.get(newHandleRef);
    if (newHandleSnap.exists() && newHandleSnap.data()?.uid !== uid) {
      throw new Error('Este @nick já está em uso por outro usuário.');
    }

    const oldHandleRef = oldHandle ? doc(firestoreDb, 'userHandles', oldHandle) : null;
    const oldHandleSnap = oldHandleRef ? await tx.get(oldHandleRef) : null;

    if (!newHandleSnap.exists()) {
      tx.set(newHandleRef, {
        uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    if (oldHandleRef && oldHandleSnap?.exists() && oldHandleSnap.data()?.uid === uid) {
      tx.delete(oldHandleRef);
    }

    const nextCount = oldHandle ? currentCount + 1 : currentCount;

    tx.update(userRef, {
      handle: h,
      handleChangeCount: nextCount,
    });
  });
};

export const redefineHandle = changePersonalHandle;

/**
 * Administrative @handle override (requires manageUsers).
 * Can set a new handle or clear to `null` via atomic transaction WITHOUT modifying `handleChangeCount`.
 */
export const adminSetHandle = async (uid: string, rawHandle: string | null): Promise<void> => {
  if (!db || !uid) throw new Error('Parâmetros inválidos.');

  const firestoreDb = db;
  const trimmed = rawHandle ? rawHandle.trim() : '';

  if (!trimmed) {
    await runTransaction(firestoreDb, async (tx) => {
      const userRef = doc(firestoreDb, 'users', uid);
      const userSnap = await tx.get(userRef);
      if (!userSnap.exists()) {
        throw new Error('Usuário não encontrado.');
      }

      const oldHandle =
        typeof userSnap.data()?.handle === 'string' && userSnap.data()?.handle.trim()
          ? userSnap.data().handle.trim().toLowerCase()
          : null;

      if (oldHandle) {
        const oldHandleRef = doc(firestoreDb, 'userHandles', oldHandle);
        const oldHandleSnap = await tx.get(oldHandleRef);
        if (oldHandleSnap.exists() && oldHandleSnap.data()?.uid === uid) {
          tx.delete(oldHandleRef);
        }
      }

      tx.update(userRef, { handle: null });
    });
    return;
  }

  const validation = validateHandle(trimmed);
  if (!validation.valid) {
    throw new Error(validation.reason);
  }

  const h = validation.handle;
  await checkHandleUniqueness(uid, h);

  await runTransaction(firestoreDb, async (tx) => {
    const userRef = doc(firestoreDb, 'users', uid);
    const newHandleRef = doc(firestoreDb, 'userHandles', h);

    const userSnap = await tx.get(userRef);
    if (!userSnap.exists()) {
      throw new Error('Usuário não encontrado.');
    }

    const oldHandle =
      typeof userSnap.data()?.handle === 'string' && userSnap.data()?.handle.trim()
        ? userSnap.data().handle.trim().toLowerCase()
        : null;

    if (oldHandle === h) {
      return;
    }

    const newHandleSnap = await tx.get(newHandleRef);
    if (newHandleSnap.exists() && newHandleSnap.data()?.uid !== uid) {
      throw new Error('Este @nick já está em uso por outro usuário.');
    }

    const oldHandleRef = oldHandle ? doc(firestoreDb, 'userHandles', oldHandle) : null;
    const oldHandleSnap = oldHandleRef ? await tx.get(oldHandleRef) : null;

    if (!newHandleSnap.exists()) {
      tx.set(newHandleRef, {
        uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      tx.update(newHandleRef, {
        uid,
        updatedAt: serverTimestamp(),
      });
    }

    if (oldHandleRef && oldHandleSnap?.exists() && oldHandleSnap.data()?.uid === uid) {
      tx.delete(oldHandleRef);
    }

    tx.update(userRef, { handle: h });
  });
};

export const adminSetHandleChangeCount = async (uid: string, count: number): Promise<void> => {
  if (!db || !uid) throw new Error('Parâmetros inválidos.');
  const clamped = Math.max(0, Math.min(MAX_PERSONAL_HANDLE_CHANGES, Math.floor(count)));
  await updateDoc(doc(db, 'users', uid), {
    handleChangeCount: clamped,
  });
};

export const resetHandleChangeCount = async (uid: string): Promise<void> => {
  await adminSetHandleChangeCount(uid, 0);
};

export const updateUserDocFields = async (
  uid: string,
  fields: Partial<
    Pick<
      UserProfile,
      | 'photoURL'
      | 'bannerUrl'
      | 'bio'
      | 'featuredTitleId'
      | 'visibility'
      | 'featuredBadges'
      | 'featuredBadgesMode'
    >
  >
): Promise<void> => {
  if (!db || !uid) return;
  await updateDoc(doc(db, 'users', uid), fields);
};

export const backfillShortIds = async (
  onProgress?: (done: number, total: number) => void
): Promise<{ filledCount: number; alreadyHadCount: number; totalCount: number }> => {
  if (!db) return { filledCount: 0, alreadyHadCount: 0, totalCount: 0 };

  const usersSnap = await getDocs(collection(db, 'users'));
  const allDocs = usersSnap.docs;
  const totalCount = allDocs.length;

  const existingShortIds = new Set<string>();
  allDocs.forEach((d) => {
    const data = d.data();
    if (typeof data.shortId === 'string' && data.shortId.trim()) {
      existingShortIds.add(data.shortId.trim());
    }
  });

  let filledCount = 0;
  let alreadyHadCount = 0;
  let processedCount = 0;

  const BATCH_SIZE = 400;

  for (let i = 0; i < allDocs.length; i += BATCH_SIZE) {
    const chunk = allDocs.slice(i, i + BATCH_SIZE);
    const batch = writeBatch(db);
    let batchHasUpdates = false;

    for (const d of chunk) {
      const data = d.data();
      const currentShortId = typeof data.shortId === 'string' ? data.shortId.trim() : '';

      if (currentShortId) {
        alreadyHadCount++;
      } else {
        const newShortId = ensureUniqueShortId(existingShortIds);
        existingShortIds.add(newShortId);
        batch.update(d.ref, { shortId: newShortId });
        batchHasUpdates = true;
        filledCount++;
      }

      processedCount++;
    }

    if (batchHasUpdates) {
      try {
        await batch.commit();
      } catch (err) {
        console.error('Error committing backfillShortIds batch:', err);
      }
    }

    if (onProgress) {
      onProgress(processedCount, totalCount);
    }
  }

  return { filledCount, alreadyHadCount, totalCount };
};

export interface BackfillPrimaryGroupIdResult {
  migratedCount: number;
  alreadyCleanCount: number;
  totalCount: number;
}

export const backfillPrimaryGroupId = async (
  onProgress?: (done: number, total: number) => void
): Promise<BackfillPrimaryGroupIdResult> => {
  if (!db) return { migratedCount: 0, alreadyCleanCount: 0, totalCount: 0 };

  const allGroups = await listGroups();
  const groupMap = new Map<string, Group>();
  allGroups.forEach((g) => groupMap.set(g.id, g));

  const usersSnap = await getDocs(collection(db, 'users'));
  const allDocs = usersSnap.docs;
  const totalCount = allDocs.length;

  let migratedCount = 0;
  let alreadyCleanCount = 0;
  let processedCount = 0;

  const BATCH_SIZE = 400;

  for (let i = 0; i < allDocs.length; i += BATCH_SIZE) {
    const chunk = allDocs.slice(i, i + BATCH_SIZE);
    const batch = writeBatch(db);
    let batchHasUpdates = false;

    for (const d of chunk) {
      const data = d.data();
      const hasLegacyGroupId = data.groupId !== undefined;
      const hasPrimaryGroupId =
        typeof data.primaryGroupId === 'string' && data.primaryGroupId.trim().length > 0;

      if (!hasPrimaryGroupId) {
        const targetPrimaryId =
          typeof data.groupId === 'string' && data.groupId.trim().length > 0
            ? data.groupId.trim()
            : 'visitante';
        const secondaryIds: string[] = Array.isArray(data.secondaryGroupIds)
          ? data.secondaryGroupIds
          : [];

        const userGroups: Group[] = [];
        const primaryG = groupMap.get(targetPrimaryId);
        if (primaryG) userGroups.push(primaryG);
        for (const sid of secondaryIds) {
          const secG = groupMap.get(sid);
          if (secG) userGroups.push(secG);
        }

        const newIsStaff = deriveIsStaff(userGroups);
        const newPerms = unionUserPermissions(userGroups);

        const updatePayload: Record<string, unknown> = {
          primaryGroupId: targetPrimaryId,
          secondaryGroupIds: secondaryIds,
          isStaff: newIsStaff,
          effectivePermissions: newPerms,
        };

        if (hasLegacyGroupId) {
          updatePayload.groupId = deleteField();
        }

        batch.update(d.ref, updatePayload);
        batchHasUpdates = true;
        migratedCount++;
      } else if (hasLegacyGroupId) {
        batch.update(d.ref, {
          groupId: deleteField(),
        });
        batchHasUpdates = true;
        migratedCount++;
      } else {
        alreadyCleanCount++;
      }

      processedCount++;
    }

    if (batchHasUpdates) {
      try {
        await batch.commit();
      } catch (err) {
        console.error('Error committing backfillPrimaryGroupId batch:', err);
      }
    }

    if (onProgress) {
      onProgress(processedCount, totalCount);
    }
  }

  return { migratedCount, alreadyCleanCount, totalCount };
};
