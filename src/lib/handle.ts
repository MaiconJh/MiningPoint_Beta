import { collection, doc, getDoc, query, where, getDocs, limit } from 'firebase/firestore';
import { db } from './firebase';

export const RESERVED_HANDLES = new Set([
  'admin',
  'conta',
  'perfil',
  'api',
  'login',
  'entrar',
  'sobre',
  'eventos',
  'membros',
  'forum',
  'loja',
  'home',
]);

export type ValidationResult =
  | { valid: true; handle: string }
  | { valid: false; reason: string };

export const validateHandle = (raw: string): ValidationResult => {
  if (typeof raw !== 'string') {
    return { valid: false, reason: 'Formato de @nick inválido.' };
  }

  const normalized = raw.trim().toLowerCase();

  if (normalized.length < 3 || normalized.length > 20) {
    return { valid: false, reason: 'O @nick deve ter entre 3 e 20 caracteres.' };
  }

  if (!/^[a-z0-9_]+$/.test(normalized)) {
    return {
      valid: false,
      reason: 'O @nick só pode conter letras minúsculas, números e sublinhado (_).',
    };
  }

  if (/^[0-9_]/.test(normalized)) {
    return {
      valid: false,
      reason: 'O @nick não pode começar com número ou sublinhado (_).',
    };
  }

  if (RESERVED_HANDLES.has(normalized)) {
    return { valid: false, reason: 'Este @nick é reservado pelo sistema.' };
  }

  return { valid: true, handle: normalized };
};

export const hasValidHandle = (handle?: string | null): handle is string => {
  if (typeof handle !== 'string' || !handle.trim()) return false;
  return validateHandle(handle).valid;
};

/**
 * Standardized public identity label (SPEC-0007 R-07):
 * - `@handle` when a valid handle exists
 * - `membro-<first 6 chars of uid>` when UID is available without a valid handle
 * - `Membro` when neither handle nor UID is available
 */
export const getPublicIdentityLabel = (
  handle?: string | null,
  uid?: string | null
): string => {
  if (hasValidHandle(handle)) {
    return `@${handle.trim().toLowerCase()}`;
  }
  const cleanUid = typeof uid === 'string' ? uid.trim() : '';
  if (cleanUid) {
    return `membro-${cleanUid.slice(0, 6)}`;
  }
  return 'Membro';
};

export const getPublicAvatarInitial = (handle?: string | null): string => {
  if (hasValidHandle(handle)) {
    return handle.trim().charAt(0).toUpperCase();
  }
  return 'M';
};

export const getPublicAvatarAlt = (handle?: string | null): string => {
  if (hasValidHandle(handle)) {
    return `Avatar de @${handle.trim().toLowerCase()}`;
  }
  return 'Avatar de Membro';
};

export const getPublicAvatarSeed = (
  handle?: string | null,
  uid?: string | null
): string => {
  if (hasValidHandle(handle)) {
    return handle.trim().toLowerCase();
  }
  const cleanUid = typeof uid === 'string' ? uid.trim() : '';
  return cleanUid || 'Membro';
};

export const profileUrl = (profile: {
  handle?: string | null;
  shortId?: string | null;
  uid?: string | null;
}): string => {
  const identifier = profile.handle || profile.shortId || profile.uid || '';
  return `/perfil/${identifier}`;
};

export const resolveSlugToUid = async (slug: string): Promise<string | null> => {
  if (!db || !slug) return null;

  const normalizedSlug = slug.trim();
  if (!normalizedSlug) return null;

  try {
    const usersRef = collection(db, 'users');
    const lowerSlug = normalizedSlug.toLowerCase();

    // 1. Try matching users by handle (publicly readable)
    const handleQuery = query(
      usersRef,
      where('handle', '==', lowerSlug),
      limit(1)
    );
    const handleSnap = await getDocs(handleQuery);
    if (!handleSnap.empty) {
      return handleSnap.docs[0].id;
    }

    // 2. Try matching shortId
    const shortIdQuery = query(
      usersRef,
      where('shortId', '==', normalizedSlug),
      limit(1)
    );
    const shortIdSnap = await getDocs(shortIdQuery);
    if (!shortIdSnap.empty) {
      return shortIdSnap.docs[0].id;
    }

    // 3. Fallback to userHandles reservation doc when authenticated
    try {
      const reservationSnap = await getDoc(doc(db, 'userHandles', lowerSlug));
      if (reservationSnap.exists()) {
        const uid = reservationSnap.data()?.uid;
        if (typeof uid === 'string' && uid.trim()) {
          return uid;
        }
      }
    } catch {
      // Unauthenticated visitors cannot read userHandles; ignore silently
    }

    return null;
  } catch (error) {
    console.error('Error resolving slug to UID:', error);
    return null;
  }
};
