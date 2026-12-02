import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  limit,
  serverTimestamp,
  deleteField,
  type DocumentData,
} from 'firebase/firestore';
import { db } from './firebase';
import { PrivateUserProfile, MAX_PERSONAL_HANDLE_CHANGES } from '../types/profile';
import { validateHandle } from './handle';

export const normalizePrivateUserProfile = (
  data: DocumentData,
  uid: string
): PrivateUserProfile => {
  return {
    uid: typeof data.uid === 'string' && data.uid ? data.uid : uid,
    displayName: typeof data.displayName === 'string' ? data.displayName : '',
    email: typeof data.email === 'string' ? data.email : '',
    createdAt: data.createdAt,
    updatedAt: data.updatedAt,
  };
};

/**
 * Strict read distinguishing missing document (returns null) from Firestore read error (throws).
 */
export const getPrivateUserProfileStrict = async (
  uid: string
): Promise<PrivateUserProfile | null> => {
  if (!db) {
    throw new Error('Banco de dados indisponível.');
  }
  if (!uid) return null;

  const snap = await getDoc(doc(db, 'privateUsers', uid));
  if (!snap.exists()) {
    return null;
  }
  return normalizePrivateUserProfile(snap.data(), uid);
};

export const getPrivateUserProfile = async (
  uid: string
): Promise<PrivateUserProfile | null> => {
  if (!db || !uid) return null;
  try {
    return await getPrivateUserProfileStrict(uid);
  } catch (error) {
    console.error(`Error fetching private profile for ${uid}:`, error);
    return null;
  }
};

export const getPrivateUserProfilesByUids = async (
  uids: string[]
): Promise<Map<string, PrivateUserProfile>> => {
  const result = new Map<string, PrivateUserProfile>();
  if (!db || !uids || uids.length === 0) return result;

  const uniqueUids = Array.from(new Set(uids.filter(Boolean)));
  const snaps = await Promise.all(
    uniqueUids.map(async (uid) => {
      try {
        const snap = await getDoc(doc(db!, 'privateUsers', uid));
        if (snap.exists()) {
          return normalizePrivateUserProfile(snap.data(), uid);
        }
      } catch (err) {
        console.error(`Error batch-fetching privateUsers/${uid}:`, err);
      }
      return null;
    })
  );

  snaps.forEach((p) => {
    if (p) result.set(p.uid, p);
  });

  return result;
};

export const createPrivateUserProfile = async (
  uid: string,
  data: { displayName: string; email: string }
): Promise<void> => {
  if (!db || !uid) throw new Error('Parâmetros inválidos.');
  await setDoc(doc(db, 'privateUsers', uid), {
    uid,
    displayName: data.displayName.trim(),
    email: data.email.trim(),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
};

export const updatePrivateUserDisplayName = async (
  uid: string,
  displayName: string
): Promise<void> => {
  if (!db || !uid) throw new Error('Parâmetros inválidos.');
  const trimmed = displayName.trim();
  const ref = doc(db, 'privateUsers', uid);
  const snap = await getDoc(ref);
  if (snap.exists()) {
    await updateDoc(ref, {
      displayName: trimmed,
      updatedAt: serverTimestamp(),
    });
  } else {
    await setDoc(ref, {
      uid,
      displayName: trimmed,
      email: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
};

export const deletePrivateUserProfile = async (uid: string): Promise<void> => {
  if (!db || !uid) return;
  try {
    await deleteDoc(doc(db, 'privateUsers', uid));
  } catch (err) {
    console.error(`Error deleting privateUsers/${uid}:`, err);
  }
};

export const searchPrivateUsers = async (
  searchQuery: string,
  maxLimit = 10
): Promise<PrivateUserProfile[]> => {
  if (!db) return [];
  const qStr = searchQuery.trim();
  if (!qStr) return [];

  try {
    const privateRef = collection(db, 'privateUsers');
    const resultsMap = new Map<string, PrivateUserProfile>();

    const queries = [
      query(
        privateRef,
        where('displayName', '>=', qStr),
        where('displayName', '<=', qStr + '\uf8ff'),
        limit(maxLimit)
      ),
      query(
        privateRef,
        where('email', '>=', qStr),
        where('email', '<=', qStr + '\uf8ff'),
        limit(maxLimit)
      ),
    ];

    const lowerStr = qStr.toLowerCase();
    if (lowerStr !== qStr) {
      queries.push(
        query(
          privateRef,
          where('email', '>=', lowerStr),
          where('email', '<=', lowerStr + '\uf8ff'),
          limit(maxLimit)
        )
      );
    }

    if (qStr.length > 0 && qStr[0] !== qStr[0].toUpperCase()) {
      const capitalized = qStr[0].toUpperCase() + qStr.slice(1);
      queries.push(
        query(
          privateRef,
          where('displayName', '>=', capitalized),
          where('displayName', '<=', capitalized + '\uf8ff'),
          limit(maxLimit)
        )
      );
    }

    const snaps = await Promise.all(
      queries.map((q) => getDocs(q).catch(() => null))
    );

    snaps.forEach((snap) => {
      snap?.forEach((d) => {
        resultsMap.set(d.id, normalizePrivateUserProfile(d.data(), d.id));
      });
    });

    return Array.from(resultsMap.values());
  } catch (error) {
    console.error('Error searching privateUsers:', error);
    return [];
  }
};

export interface PrivacyMigrationIssue {
  uid: string;
  category:
    | 'divergence_conflict'
    | 'missing_personal_data'
    | 'incomplete_private'
    | 'orphan_private'
    | 'handle_collision'
    | 'integrity_failed'
    | 'error';
  message: string;
  details?: Record<string, unknown>;
}

export interface PrivacyMigrationReport {
  executedAt: string;
  totalPublicUsers: number;
  totalPrivateUsers: number;
  migratedCount: number;
  alreadyCleanCount: number;
  handleBackfilledCount: number;
  handleChangeCountConverted: number;
  conflictsCount: number;
  missingPersonalDataCount: number;
  incompletePrivateCount: number;
  orphanPrivateCount: number;
  handleCollisionsCount: number;
  errorsCount: number;
  issues: PrivacyMigrationIssue[];
}

/**
 * Controlled, idempotent, traceable migration of existing users (SPEC-0007 R-10):
 * 1. Inventories users and privateUsers
 * 2. Identifies legacy displayName/email/hasRedefinedHandle fields
 * 3. Checks privateUsers/{uid} and userHandles/{handle}
 * 4. Transfers personal data to privateUsers/{uid}, backfills userHandles/{handle} without
 *    overwriting collisions, converts hasRedefinedHandle -> handleChangeCount (true->1, false/absent->0)
 * 5. Validates integrity of privateUsers/{uid} before removing displayName/email from users/{uid}
 * 6. Removes legacy fields via deleteField() only after verified transfer
 * 7. Handles all 6 inconsistency cases and produces an auditable report
 */
export const migrateUsersPrivacyData = async (
  onProgress?: (done: number, total: number) => void
): Promise<PrivacyMigrationReport> => {
  const report: PrivacyMigrationReport = {
    executedAt: new Date().toISOString(),
    totalPublicUsers: 0,
    totalPrivateUsers: 0,
    migratedCount: 0,
    alreadyCleanCount: 0,
    handleBackfilledCount: 0,
    handleChangeCountConverted: 0,
    conflictsCount: 0,
    missingPersonalDataCount: 0,
    incompletePrivateCount: 0,
    orphanPrivateCount: 0,
    handleCollisionsCount: 0,
    errorsCount: 0,
    issues: [],
  };

  if (!db) {
    report.errorsCount = 1;
    report.issues.push({
      uid: '',
      category: 'error',
      message: 'Banco de dados indisponível.',
    });
    return report;
  }

  // Step 1: Inventory users and privateUsers
  const [usersSnap, privateSnap] = await Promise.all([
    getDocs(collection(db, 'users')),
    getDocs(collection(db, 'privateUsers')),
  ]);

  const userDocs = usersSnap.docs;
  const privateMap = new Map<string, DocumentData>();
  privateSnap.docs.forEach((d) => privateMap.set(d.id, d.data()));

  const publicUidSet = new Set<string>(userDocs.map((d) => d.id));
  report.totalPublicUsers = userDocs.length;
  report.totalPrivateUsers = privateSnap.docs.length;

  const totalSteps = userDocs.length + privateSnap.docs.filter((d) => !publicUidSet.has(d.id)).length;
  let processed = 0;

  for (const userDoc of userDocs) {
    const uid = userDoc.id;
    const data = userDoc.data();
    const existingPrivate = privateMap.get(uid);

    const hasLegacyDisplayName = 'displayName' in data;
    const hasLegacyEmail = 'email' in data;
    const hasLegacyRedefinedFlag = 'hasRedefinedHandle' in data;
    const hasHandleChangeCount = typeof data.handleChangeCount === 'number';

    const legacyDisplayName =
      typeof data.displayName === 'string' ? data.displayName.trim() : '';
    const legacyEmail =
      typeof data.email === 'string' ? data.email.trim() : '';

    let modifiedUser = false;
    let canCleanLegacyPersonalFields = false;

    try {
      // Steps 2-5: Evaluate privateUsers/{uid} state across inconsistency cases
      if (!existingPrivate) {
        if (legacyDisplayName || legacyEmail) {
          // Case 1: Public has personal data, private is missing -> transfer and verify
          await setDoc(doc(db, 'privateUsers', uid), {
            uid,
            displayName: legacyDisplayName,
            email: legacyEmail,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });

          // Step 5: Verify integrity of written private document before deleting legacy fields
          const verifySnap = await getDoc(doc(db, 'privateUsers', uid));
          const verified = verifySnap.exists() ? verifySnap.data() : null;
          if (
            verified &&
            verified.uid === uid &&
            (verified.displayName || '') === legacyDisplayName &&
            (verified.email || '') === legacyEmail
          ) {
            canCleanLegacyPersonalFields = true;
            if (!legacyDisplayName || !legacyEmail) {
              report.incompletePrivateCount++;
              report.issues.push({
                uid,
                category: 'incomplete_private',
                message: 'Dados privados migrados parcialmente (displayName ou email ausente no registro legado).',
                details: {
                  hasDisplayName: !!legacyDisplayName,
                  hasEmail: !!legacyEmail,
                },
              });
            }
          } else {
            report.errorsCount++;
            report.issues.push({
              uid,
              category: 'integrity_failed',
              message: 'Verificação pós-gravação em privateUsers falhou; campos legados preservados em users.',
            });
          }
        } else {
          // Case 4: Public has no personal data and private is missing -> register pending issue
          report.missingPersonalDataCount++;
          report.issues.push({
            uid,
            category: 'missing_personal_data',
            message: 'Documento público sem displayName/email e sem documento correspondente em privateUsers.',
          });
          // If empty legacy keys still exist on users/{uid}, safe to clean empty keys only when both are absent?
          // Keep cautious: do not remove non-existent keys; if empty strings exist, clean only after decision.
          if (hasLegacyDisplayName || hasLegacyEmail) {
            canCleanLegacyPersonalFields = false;
          }
        }
      } else {
        const privDisplayName =
          typeof existingPrivate.displayName === 'string'
            ? existingPrivate.displayName.trim()
            : '';
        const privEmail =
          typeof existingPrivate.email === 'string'
            ? existingPrivate.email.trim()
            : '';

        // Check incomplete private record (Case 5)
        if (!privDisplayName || !privEmail) {
          report.incompletePrivateCount++;
          report.issues.push({
            uid,
            category: 'incomplete_private',
            message: 'Documento em privateUsers existente com campos incompletos (preservado sem sobrescrita).',
            details: {
              hasDisplayName: !!privDisplayName,
              hasEmail: !!privEmail,
            },
          });
        }

        if (hasLegacyDisplayName || hasLegacyEmail) {
          const nameDiverges =
            legacyDisplayName !== '' &&
            privDisplayName !== '' &&
            legacyDisplayName !== privDisplayName;
          const emailDiverges =
            legacyEmail !== '' &&
            privEmail !== '' &&
            legacyEmail.toLowerCase() !== privEmail.toLowerCase();

          if (nameDiverges || emailDiverges) {
            // Case 3: Both exist with divergences -> record conflict WITHOUT overwriting privateUsers
            report.conflictsCount++;
            report.issues.push({
              uid,
              category: 'divergence_conflict',
              message: 'Divergência entre dados legados em users e dados em privateUsers; nenhuma sobrescrita automática aplicada.',
              details: {
                nameDiverges,
                emailDiverges,
              },
            });
            canCleanLegacyPersonalFields = false;
          } else {
            // Case 2: Both exist and match (or legacy is empty) -> validate private copy and clean legacy
            const verifySnap = await getDoc(doc(db, 'privateUsers', uid));
            if (verifySnap.exists()) {
              canCleanLegacyPersonalFields = true;
            }
          }
        }
      }

      // Step 4b: Backfill userHandles/{handle} for valid handles without overwriting collisions
      if (typeof data.handle === 'string' && data.handle.trim()) {
        const validation = validateHandle(data.handle);
        if (validation.valid) {
          const normalizedHandle = validation.handle;
          const handleRef = doc(db, 'userHandles', normalizedHandle);
          const handleSnap = await getDoc(handleRef);
          if (!handleSnap.exists()) {
            await setDoc(handleRef, {
              uid,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            report.handleBackfilledCount++;
          } else if (handleSnap.data()?.uid !== uid) {
            report.handleCollisionsCount++;
            report.issues.push({
              uid,
              category: 'handle_collision',
              message: `Colisão de @${normalizedHandle}: reserva já pertence a outro UID (${handleSnap.data()?.uid || 'desconhecido'}).`,
              details: {
                handle: normalizedHandle,
                existingOwnerUid: handleSnap.data()?.uid || null,
              },
            });
          }
        }
      }

      // Step 4c & 6: Build public document update payload
      const userUpdates: Record<string, unknown> = {};

      if (hasLegacyRedefinedFlag || !hasHandleChangeCount) {
        const computedCount = hasHandleChangeCount
          ? Math.max(0, Math.min(MAX_PERSONAL_HANDLE_CHANGES, Math.floor(data.handleChangeCount)))
          : data.hasRedefinedHandle === true
            ? 1
            : 0;
        userUpdates.handleChangeCount = computedCount;
        if (hasLegacyRedefinedFlag) {
          userUpdates.hasRedefinedHandle = deleteField();
        }
        report.handleChangeCountConverted++;
      }

      if (canCleanLegacyPersonalFields) {
        if (hasLegacyDisplayName) {
          userUpdates.displayName = deleteField();
        }
        if (hasLegacyEmail) {
          userUpdates.email = deleteField();
        }
      }

      if (Object.keys(userUpdates).length > 0) {
        await updateDoc(doc(db, 'users', uid), userUpdates);
        modifiedUser = true;
      }

      if (modifiedUser) {
        report.migratedCount++;
      } else if (!hasLegacyDisplayName && !hasLegacyEmail && !hasLegacyRedefinedFlag && hasHandleChangeCount) {
        report.alreadyCleanCount++;
      }
    } catch (err) {
      report.errorsCount++;
      report.issues.push({
        uid,
        category: 'error',
        message: err instanceof Error ? err.message : 'Erro inesperado ao migrar usuário.',
      });
    }

    processed++;
    if (onProgress) {
      onProgress(processed, totalSteps);
    }
  }

  // Case 6: Orphan privateUsers documents (no corresponding users/{uid}) -> report without creating users/{uid}
  for (const privDoc of privateSnap.docs) {
    if (!publicUidSet.has(privDoc.id)) {
      report.orphanPrivateCount++;
      report.issues.push({
        uid: privDoc.id,
        category: 'orphan_private',
        message: 'Documento órfão encontrado em privateUsers sem documento correspondente em users; nenhum perfil público foi criado automaticamente.',
      });
      processed++;
      if (onProgress) {
        onProgress(processed, totalSteps);
      }
    }
  }

  return report;
};
