import { type Timestamp } from 'firebase/firestore';
import { type Group } from './group';
import { type EffectivePermissions } from '../lib/permissions';
import { type Title, type UserTitle } from './title';
import { type CollectibleBase } from './collectible';

export type { Title, UserTitle };

export type UserVisibility = 'public' | 'private';

export type AuthInitStatus = 'loading' | 'error' | 'needsHandle' | 'ready';

export const MAX_PERSONAL_HANDLE_CHANGES = 2;

export interface UserAttributes {
  exploration: number;
  gathering: number;
  knowledge: number;
  community: number;
  endurance: number;
  economy: number;
}

export type AttributeKey = keyof UserAttributes;

export interface UserProfile {
  uid: string;
  photoURL: string | null;
  bannerUrl: string | null;
  shortId: string;
  handle: string | null;
  handleChangeCount: number;
  primaryGroupId: string;
  secondaryGroupIds: string[];
  isStaff: boolean;
  effectivePermissions: EffectivePermissions;
  group?: Group | null;
  primaryGroup?: Group | null;
  secondaryGroups?: Group[];
  bio: string;
  featuredTitleId: string | null;
  featuredTitle?: Title | null;
  visibility: UserVisibility;
  featuredBadges: string[];
  featuredBadgesMode?: 'manual' | 'auto';
  attributes: UserAttributes;
  isBanned?: boolean;
  bannedAt?: Timestamp | Date | string | null;
  bannedBy?: string | null;
  createdAt: Timestamp;
}

export interface PrivateUserProfile {
  uid: string;
  displayName: string;
  email: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface UserHandleReservation {
  uid: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface Badge extends CollectibleBase {
  icon: string;
  linkedTitleIds?: string[];
}

export interface UserBadge {
  id: string;
  userId: string;
  badgeId: string;
  awardedAt: Timestamp;
  awardedBy: string;
}

export interface FeaturedBadgeItem {
  badge: Badge;
  userBadge: UserBadge;
}
