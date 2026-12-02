import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  type User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  GoogleAuthProvider,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  collection,
  getDocs,
  writeBatch,
  serverTimestamp,
  deleteField,
} from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import {
  UserProfile,
  PrivateUserProfile,
  AuthInitStatus,
} from '../types/profile';
import {
  hydrateUserProfileRelations,
  DEFAULT_ATTRIBUTES,
} from '../lib/profile';
import { normalizePrivateUserProfile } from '../lib/privateProfile';
import { DEFAULT_EFFECTIVE_PERMISSIONS } from '../lib/permissions';
import { ensureUniqueShortId } from '../lib/shortId';
import { hasValidHandle } from '../lib/handle';

export type { UserProfile, PrivateUserProfile, AuthInitStatus };

const OWNER_EMAIL = 'maiconhansen3@gmail.com';

export const isVerifiedOwnerUser = (currentUser: User | null): boolean => {
  if (!currentUser) return false;
  return (
    currentUser.emailVerified === true &&
    (currentUser.email || '').toLowerCase().trim() === OWNER_EMAIL
  );
};

interface AuthContextType {
  user: User | null;
  profile: UserProfile | null;
  privateProfile: PrivateUserProfile | null;
  loading: boolean;
  initStatus: AuthInitStatus;
  initError: string | null;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  retryInitialization: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const OWNER_PERMISSIONS = {
  accessPanel: true,
  manageUsers: true,
  manageGroups: true,
  manageBadges: true,
  manageForum: true,
  manageContent: true,
  manageCatalogs: true,
};

const generateShortId = async (): Promise<string> => {
  const existingShortIds = new Set<string>();
  if (db) {
    try {
      const usersSnap = await getDocs(collection(db, 'users'));
      usersSnap.forEach((docSnap) => {
        const data = docSnap.data();
        if (data.shortId && typeof data.shortId === 'string') {
          existingShortIds.add(data.shortId);
        }
      });
    } catch {
      // If listing users is restricted, proceed with a freshly generated shortId
    }
  }
  return ensureUniqueShortId(existingShortIds);
};

const buildInitialPublicProfile = (
  currentUser: User,
  shortId: string,
  isOwner: boolean
) => ({
  uid: currentUser.uid,
  photoURL: currentUser.photoURL || null,
  bannerUrl: null,
  shortId,
  handle: null,
  handleChangeCount: 0,
  primaryGroupId: isOwner ? 'admin' : 'visitante',
  secondaryGroupIds: [] as string[],
  isStaff: isOwner,
  effectivePermissions: isOwner
    ? { ...OWNER_PERMISSIONS }
    : { ...DEFAULT_EFFECTIVE_PERMISSIONS },
  bio: '',
  featuredTitleId: null,
  visibility: 'public' as const,
  featuredBadges: [] as string[],
  featuredBadgesMode: 'manual' as const,
  attributes: { ...DEFAULT_ATTRIBUTES },
  isBanned: false,
  bannedAt: null,
  bannedBy: null,
  createdAt: serverTimestamp(),
});

const computeReadyOrNeedsHandle = (loadedProfile: UserProfile): AuthInitStatus => {
  // Banned users must never be trapped in ProfileSetup (deadlock with !isBannedUser in rules)
  if (loadedProfile.isBanned === true) {
    return 'ready';
  }
  return hasValidHandle(loadedProfile.handle) ? 'ready' : 'needsHandle';
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [privateProfile, setPrivateProfile] = useState<PrivateUserProfile | null>(null);
  const [initStatus, setInitStatus] = useState<AuthInitStatus>('loading');
  const [initError, setInitError] = useState<string | null>(null);

  const initializeUserAccount = useCallback(async (currentUser: User): Promise<void> => {
    if (!db) {
      setProfile(null);
      setPrivateProfile(null);
      setInitError('Serviço de banco de dados indisponível no momento.');
      setInitStatus('error');
      return;
    }

    setInitStatus('loading');
    setInitError(null);

    const isOwner = isVerifiedOwnerUser(currentUser);
    const userDocRef = doc(db, 'users', currentUser.uid);
    const privateDocRef = doc(db, 'privateUsers', currentUser.uid);

    try {
      // Strictly distinguish missing documents (!snap.exists()) from Firestore read failures (throws)
      const [publicSnap, privateSnap] = await Promise.all([
        getDoc(userDocRef),
        getDoc(privateDocRef),
      ]);

      let publicData = publicSnap.exists() ? publicSnap.data() : null;
      let privateData = privateSnap.exists() ? privateSnap.data() : null;

      if (publicData && privateData) {
        // Scenario A: Both exist — preserve existing data without overwriting valid fields
        // or undoing admin edits to privateUsers.displayName.
      } else if (!publicData && !privateData) {
        // Scenario B: Neither exists — create both atomically with the same UID
        const shortId = await generateShortId();
        const initialPublic = buildInitialPublicProfile(currentUser, shortId, isOwner);
        const initialPrivate = {
          uid: currentUser.uid,
          displayName: (currentUser.displayName || '').trim(),
          email: (currentUser.email || '').trim(),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };

        const batch = writeBatch(db);
        batch.set(userDocRef, initialPublic);
        batch.set(privateDocRef, initialPrivate);
        await batch.commit();

        const [createdPublicSnap, createdPrivateSnap] = await Promise.all([
          getDoc(userDocRef),
          getDoc(privateDocRef),
        ]);
        if (!createdPublicSnap.exists() || !createdPrivateSnap.exists()) {
          throw new Error('Falha ao confirmar a criação dos documentos da conta.');
        }
        publicData = createdPublicSnap.data();
        privateData = createdPrivateSnap.data();
      } else if (publicData && !privateData) {
        // Scenario C: Only users/{uid} exists — recover legacy personal data into privateUsers/{uid}
        // and only remove legacy fields from users/{uid} after verifying private write.
        if (publicData.isBanned !== true) {
          const recoveredDisplayName =
            typeof publicData.displayName === 'string' && publicData.displayName.trim()
              ? publicData.displayName.trim()
              : (currentUser.displayName || '').trim();
          const recoveredEmail =
            typeof publicData.email === 'string' && publicData.email.trim()
              ? publicData.email.trim()
              : (currentUser.email || '').trim();

          await setDoc(privateDocRef, {
            uid: currentUser.uid,
            displayName: recoveredDisplayName,
            email: recoveredEmail,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });

          const verifiedPrivateSnap = await getDoc(privateDocRef);
          if (!verifiedPrivateSnap.exists()) {
            throw new Error('Falha ao confirmar a gravação dos dados privados da conta.');
          }
          privateData = verifiedPrivateSnap.data();

          // Clean legacy fields from users/{uid} only after private copy is confirmed
          const cleanupPayload: Record<string, unknown> = {};
          if ('displayName' in publicData) {
            cleanupPayload.displayName = deleteField();
          }
          if ('email' in publicData) {
            cleanupPayload.email = deleteField();
          }
          if ('hasRedefinedHandle' in publicData) {
            const migratedCount =
              typeof publicData.handleChangeCount === 'number'
                ? publicData.handleChangeCount
                : publicData.hasRedefinedHandle === true
                  ? 1
                  : 0;
            cleanupPayload.handleChangeCount = migratedCount;
            cleanupPayload.hasRedefinedHandle = deleteField();
          }

          if (Object.keys(cleanupPayload).length > 0) {
            await updateDoc(userDocRef, cleanupPayload);
            const refreshedPublicSnap = await getDoc(userDocRef);
            if (refreshedPublicSnap.exists()) {
              publicData = refreshedPublicSnap.data();
            }
          }
        }
      } else if (!publicData && privateData) {
        // Scenario D: Only privateUsers/{uid} exists — preserve private data and rebuild users/{uid}
        // without inventing or auto-assigning a handle.
        const shortId = await generateShortId();
        const rebuiltPublic = buildInitialPublicProfile(currentUser, shortId, isOwner);
        await setDoc(userDocRef, rebuiltPublic);

        const rebuiltPublicSnap = await getDoc(userDocRef);
        if (!rebuiltPublicSnap.exists()) {
          throw new Error('Falha ao reconstruir o perfil público da conta.');
        }
        publicData = rebuiltPublicSnap.data();
      }

      if (!publicData) {
        throw new Error('Perfil público não disponível após a inicialização.');
      }

      const loadedProfile = await hydrateUserProfileRelations(publicData, currentUser.uid);
      const loadedPrivate = privateData
        ? normalizePrivateUserProfile(privateData, currentUser.uid)
        : null;

      // Owner bootstrap safeguard (never fabricates a profile on Firestore failure)
      if ((isOwner || loadedProfile.primaryGroupId === 'admin') && !loadedProfile.isBanned) {
        if (
          !loadedProfile.effectivePermissions?.accessPanel ||
          !loadedProfile.isStaff ||
          (isOwner && loadedProfile.primaryGroupId !== 'admin')
        ) {
          if (isOwner) {
            loadedProfile.primaryGroupId = 'admin';
          }
          loadedProfile.isStaff = true;
          loadedProfile.effectivePermissions = { ...OWNER_PERMISSIONS };
          updateDoc(userDocRef, {
            primaryGroupId: loadedProfile.primaryGroupId,
            isStaff: true,
            effectivePermissions: loadedProfile.effectivePermissions,
          }).catch((err) => console.warn('Could not sync admin permissions to Firestore:', err));
        }
      }

      setProfile(loadedProfile);
      setPrivateProfile(loadedPrivate);
      setInitError(null);
      setInitStatus(computeReadyOrNeedsHandle(loadedProfile));
    } catch (error) {
      console.error('Failed to initialize user account in Firestore:', error);
      // Explicit error state: never fabricate a synthetic profile (including for owner)
      setProfile(null);
      setPrivateProfile(null);
      setInitError(
        'Não foi possível concluir a inicialização da sua conta no momento. Tente novamente ou saia da conta.'
      );
      setInitStatus('error');
    }
  }, []);

  useEffect(() => {
    if (!auth) {
      setInitStatus('ready');
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);

      if (currentUser) {
        await initializeUserAccount(currentUser);
      } else {
        setProfile(null);
        setPrivateProfile(null);
        setInitError(null);
        setInitStatus('ready');
      }
    });

    return () => unsubscribe();
  }, [initializeUserAccount]);

  const refreshProfile = useCallback(async (): Promise<void> => {
    if (user) {
      await initializeUserAccount(user);
    }
  }, [user, initializeUserAccount]);

  const retryInitialization = useCallback(async (): Promise<void> => {
    if (user) {
      await initializeUserAccount(user);
    }
  }, [user, initializeUserAccount]);

  const signInWithGoogle = async (): Promise<void> => {
    if (!auth) {
      throw new Error('Firebase Auth não configurado.');
    }
    const provider = new GoogleAuthProvider();
    await signInWithPopup(auth, provider);
  };

  const signOutUser = async (): Promise<void> => {
    if (auth) {
      await signOut(auth);
    }
    setUser(null);
    setProfile(null);
    setPrivateProfile(null);
    setInitError(null);
    setInitStatus('ready');
  };

  const loading = initStatus === 'loading';

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        privateProfile,
        loading,
        initStatus,
        initError,
        signInWithGoogle,
        signOutUser,
        refreshProfile,
        retryInitialization,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
