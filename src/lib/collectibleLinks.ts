import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  deleteDoc,
  updateDoc,
  arrayRemove,
  query,
  where,
  getCountFromServer,
  writeBatch,
  serverTimestamp,
  type Timestamp,
} from 'firebase/firestore';
import { db } from './firebase';
import { CollectibleKind } from '../types/collectible';
import { getPrivateUserProfilesByUids } from './privateProfile';

export interface UserCollectible {
  id: string;
  userId: string;
  kind: CollectibleKind;
  itemId: string;
  awardedAt: Timestamp;
  awardedBy: string;
}

export interface CollectibleUserSummary {
  uid: string;
  handle: string | null;
  shortId: string;
  photoURL: string | null;
  displayName?: string | null;
  email?: string | null;
}

export interface UserWithCollectibleItem {
  userCollectible: UserCollectible;
  user: CollectibleUserSummary;
}

export interface ListUsersWithCollectibleOptions {
  includePrivate?: boolean;
}

/**
 * Concede um colecionável (insígnia ou título) para o usuário especificado.
 */
export const grantCollectible = async (
  userId: string,
  kind: CollectibleKind,
  itemId: string,
  awardedBy: string
): Promise<string> => {
  if (!db || !userId || !itemId) throw new Error('Parâmetros inválidos');
  const docId = `${userId}_${kind}_${itemId}`;
  await setDoc(doc(db, 'userCollectibles', docId), {
    userId,
    kind,
    itemId,
    awardedAt: serverTimestamp(),
    awardedBy,
  });
  return docId;
};

/**
 * Revoga um vínculo de colecionável pelo ID do documento e limpa referências em destaque.
 */
export const revokeCollectible = async (userCollectibleId: string): Promise<void> => {
  if (!db || !userCollectibleId) throw new Error('Parâmetros inválidos');
  const linkRef = doc(db, 'userCollectibles', userCollectibleId);
  const snap = await getDoc(linkRef);
  await deleteDoc(linkRef);

  if (snap.exists()) {
    const data = snap.data();
    const userId = data.userId;
    const kind = data.kind;
    const itemId = data.itemId;

    if (userId && itemId) {
      try {
        const userRef = doc(db, 'users', userId);
        if (kind === 'title') {
          const userSnap = await getDoc(userRef);
          if (userSnap.exists() && userSnap.data()?.featuredTitleId === itemId) {
            await updateDoc(userRef, { featuredTitleId: null });
          }
        } else if (kind === 'badge') {
          await updateDoc(userRef, {
            featuredBadges: arrayRemove(itemId),
          });
        }
      } catch (err) {
        console.error(`Erro ao limpar destaque do usuário ${userId}:`, err);
      }
    }
  }
};

/**
 * Conta quantos usuários possuem determinado colecionável.
 */
export const countUsersWithCollectible = async (
  kind: CollectibleKind,
  itemId: string
): Promise<number> => {
  if (!db || !itemId) return 0;
  try {
    const q = query(
      collection(db, 'userCollectibles'),
      where('kind', '==', kind),
      where('itemId', '==', itemId)
    );
    const countSnap = await getCountFromServer(q);
    return countSnap.data().count;
  } catch (error) {
    console.error(`Erro ao contar usuários com ${kind} ${itemId}:`, error);
    return 0;
  }
};

/**
 * Lista todos os usuários que possuem determinado colecionável.
 * Consulta `privateUsers/{uid}` apenas quando `options.includePrivate === true` (admins com `manageUsers`).
 */
export const listUsersWithCollectible = async (
  kind: CollectibleKind,
  itemId: string,
  options: ListUsersWithCollectibleOptions = {}
): Promise<UserWithCollectibleItem[]> => {
  if (!db || !itemId) return [];
  const includePrivate = options.includePrivate === true;

  try {
    const q = query(
      collection(db, 'userCollectibles'),
      where('kind', '==', kind),
      where('itemId', '==', itemId)
    );
    const snap = await getDocs(q);

    const rawEntries = snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        userCollectible: {
          id: docSnap.id,
          userId: d.userId || '',
          kind: (d.kind as CollectibleKind) || kind,
          itemId: d.itemId || itemId,
          awardedAt: d.awardedAt,
          awardedBy: d.awardedBy || '',
        },
      };
    });

    const userIds = Array.from(
      new Set(rawEntries.map((e) => e.userCollectible.userId).filter(Boolean))
    );

    const [publicSnaps, privateMap] = await Promise.all([
      Promise.all(
        userIds.map((uid) => getDoc(doc(db!, 'users', uid)).catch(() => null))
      ),
      includePrivate
        ? getPrivateUserProfilesByUids(userIds)
        : Promise.resolve(new Map()),
    ]);

    const publicMap = new Map<string, { handle: string | null; shortId: string; photoURL: string | null }>();
    publicSnaps.forEach((userSnap) => {
      if (userSnap && userSnap.exists()) {
        const u = userSnap.data();
        publicMap.set(userSnap.id, {
          handle: typeof u.handle === 'string' && u.handle.trim() ? u.handle.trim().toLowerCase() : null,
          shortId: typeof u.shortId === 'string' ? u.shortId : '',
          photoURL: u.photoURL || null,
        });
      }
    });

    return rawEntries.map(({ userCollectible }) => {
      const uid = userCollectible.userId;
      const pub = publicMap.get(uid);
      const priv = includePrivate ? privateMap.get(uid) : undefined;

      const user: CollectibleUserSummary = {
        uid,
        handle: pub?.handle ?? null,
        shortId: pub?.shortId ?? '',
        photoURL: pub?.photoURL ?? null,
      };

      if (includePrivate) {
        user.displayName = priv?.displayName ?? null;
        user.email = priv?.email ?? null;
      }

      return {
        userCollectible,
        user,
      };
    });
  } catch (error) {
    console.error(`Erro ao listar usuários com ${kind} ${itemId}:`, error);
    return [];
  }
};

/**
 * Lista os colecionáveis de um usuário, opcionalmente filtrando por tipo.
 */
export const listUserCollectibles = async (
  uid: string,
  kind?: CollectibleKind
): Promise<UserCollectible[]> => {
  if (!db || !uid) return [];
  try {
    const constraints = [where('userId', '==', uid)];
    if (kind) {
      constraints.push(where('kind', '==', kind));
    }
    const q = query(collection(db, 'userCollectibles'), ...constraints);
    const snap = await getDocs(q);
    const list: UserCollectible[] = [];
    snap.forEach((docSnap) => {
      const d = docSnap.data();
      list.push({
        id: docSnap.id,
        userId: d.userId || uid,
        kind: (d.kind as CollectibleKind) || (kind ?? 'badge'),
        itemId: d.itemId || '',
        awardedAt: d.awardedAt,
        awardedBy: d.awardedBy || '',
      });
    });
    return list;
  } catch (error) {
    console.error(`Erro ao buscar colecionáveis do usuário ${uid}:`, error);
    return [];
  }
};

/**
 * Exclui todos os vínculos de colecionáveis de um usuário.
 */
export const deleteCollectiblesForUser = async (uid: string): Promise<void> => {
  if (!db || !uid) return;
  try {
    const q = query(
      collection(db, 'userCollectibles'),
      where('userId', '==', uid)
    );
    const snap = await getDocs(q);
    const BATCH_SIZE = 400;
    const docs = snap.docs;

    for (let i = 0; i < docs.length; i += BATCH_SIZE) {
      const chunk = docs.slice(i, i + BATCH_SIZE);
      const batch = writeBatch(db);
      chunk.forEach((d) => batch.delete(d.ref));
      await batch.commit();
    }
  } catch (err) {
    console.error(`Erro ao excluir colecionáveis do usuário ${uid}:`, err);
  }
};
