
# PROJECT_STANDARDS.md

Standards for MiningPoint. Read before any change.

## Language

Code in English, interface in Portuguese.

English: file names, folders, components, functions, variables, types, hooks,
comments, utility classes, storage keys.

Portuguese: rendered text, labels, placeholders, aria-label, alt, title,
meta description.

Never translate an identifier. Never write a visible string in English.

## Styling

Tailwind utility classes for layout, typography, flexbox, grid and structure.

CSS custom properties in the global CSS file, exclusively for the colour and
theme system. Colours defined in :root. Never use Tailwind colour utilities
directly (no bg-slate-900, no text-blue-500).

Literal colour values (`white`, `#fff`, `rgb(...)`, `hsl(...)`) are
forbidden by default in application files. When a decorative layer cannot
be governed by a theme variable — for example, a spark's luminous point
that must remain visually light in both themes — the exception is permitted
only if it is documented inline with a `TOKEN-EXCEPTION` block immediately
above the rule, stating the file, the reason the theme token does not
apply, and the reference back to this section. Every ID must appear in
the declared list below. Grep marker: `TOKEN-EXCEPTION`.

Declared exceptions:
  001  src/styles/effects.css                          (spark luminous point)
  002  src/components/profile/ProfileBanner.tsx        (decorative texture)
  003  src/components/profile/BadgeCarousel.tsx        (decorative texture)

## Content

A page shows real content or shows nothing. It never explains what it will be.

Forbidden in any visible string: "demonstração", "prévia", "em construção",
"em breve", "fictício", "simulado", "mock", "valores de demonstração",
"site em desenvolvimento", "conteúdo de demonstração".

Comments may explain technical decisions. Visible strings may not.

## Scope

Read before writing. Read a file's current content before editing it.

If a change requires editing more than 5 files, list them all before
proceeding.

Never recreate a file that was not named in the request. Never reformat
neighbouring files.

Before creating a component, check whether one already exists that solves it.

## Firebase

Auth: Google provider only. No email/password, no magic link, no anonymous.
Firestore: single database, no Realtime Database. No Firebase Hosting.
Hosting and deploy are decided separately.

Firebase Storage:
  Dedicated client module (`src/lib/storage.ts`) for profile assets (avatars
  and banners). Covers MIME/size validation (5 MB), bucket check, timeouts,
  upload, deletion, and friendly error mapping in Portuguese.

Firestore collections are lowercase plural English (or camelCase for compound
names): users, privateUsers, userHandles, groups, badges, userCollectibles,
icons, titles, rarities, catalogCategories, origins, collections, forums,
threads, forumReactions, forumReports. Field names are lowercase camelCase English.

Security rules are required for every collection. Never leave a collection
with default-allow. Read rules and write rules are explicit.

Never store secrets in the client. Firebase config comes from the
environment, never hardcoded. In AI Studio preview runtime environments,
falling back to `firebase-applet-config.json` when `VITE_*` variables are
not injected is permitted.

## Firestore schema

users/{uid}                      // public profile only — never stores displayName or email
  uid: string
  photoURL: string | null
  bannerUrl: string | null       // null by default, profile banner in Firebase Storage
  shortId: string                // unique alphanumeric short ID generated on creation
  handle: string | null          // null until mandatory onboarding, unique @nick handle (3-20 chars)
  handleChangeCount: number      // 0 by default (0..2), counts personal self-service @handle changes
  primaryGroupId: string         // required, drives the badge
  secondaryGroupIds: string[]    // optional, default []
  isStaff: boolean               // derived, true if ANY user group has isStaff === true
  effectivePermissions: {        // derived, union across all user groups
    accessPanel: boolean
    manageUsers: boolean
    manageGroups: boolean
    manageBadges: boolean
    manageForum: boolean
    manageContent: boolean
    manageCatalogs: boolean
  }
  bio: string
  featuredTitleId: string | null // null by default, chosen by user
  visibility: 'public' | 'private'  // 'public' by default (composite index: visibility ASC, createdAt DESC)
  featuredBadges: string[]       // [] by default, max 4
  featuredBadgesMode: 'manual' | 'auto' // 'manual' por padrão, ordenação no carrossel
  attributes: {
    exploration: number          // 0-100
    gathering: number
    knowledge: number
    community: number
    endurance: number
    economy: number
  }
  isBanned: boolean              // false by default
  bannedAt: timestamp | null     // null by default
  bannedBy: string | null        // null by default
  createdAt: timestamp

privateUsers/{uid}               // isolated personal data, same UID as users/{uid}
  uid: string
  displayName: string            // initial Google name, editable only by manageUsers admins
  email: string                  // authenticated account email
  createdAt?: timestamp
  updatedAt?: timestamp

userHandles/{handle}             // atomic uniqueness reservation index (doc ID = normalized lowercase handle)
  uid: string
  createdAt: timestamp
  updatedAt: timestamp

groups/{groupId}
  name: string                    // "Visitante", "Membro", "VIP", "Admin"
  description: string
  color: string                   // hex code for badges and highlights
  chipStyle?: ChipStyle           // optional custom badge/chip styling overrides
  priority: number                // 0-100 authority order
  isStaff: boolean                // access permission to /admin
  isDefault: boolean              // default for new users (only 1 default)
  permissions: {
    admin: {
      accessPanel: boolean
      manageUsers: boolean
      manageGroups: boolean
      manageBadges: boolean
      manageForum: boolean
      manageContent: boolean
      manageCatalogs: boolean
    }
    forum: {
      categories: {}
    }
  }
  createdAt: timestamp
  createdBy: string

badges/{badgeId}
  name: string
  description: string
  icon: string
  rarityId: string | null         // ref para rarities/{rarityId}
  categoryId: string | null       // ref para catalogCategories/{categoryId}
  originId: string | null         // ref para origins/{originId}
  collectionId: string | null     // ref para collections/{collectionId}
  order: number                   // 0-999 ordem de exibição/hierarquia
  linkedTitleIds: string[]        // [] por padrão, títulos concedidos junto
  createdAt: timestamp
  createdBy: string

userCollectibles/{userId_kind_itemId}
  userId: string
  kind: 'badge' | 'title'
  itemId: string
  awardedAt: timestamp
  awardedBy: string

icons/{iconId}
  name: string                    // "Picareta cruzada"
  category: CategoryKey           // reuse 8 categories
  tags: string[]                  // 3-6 lowercase tags
  svg: string                     // sanitized SVG markup
  viewBox: string                 // "0 0 24 24"
  createdAt: timestamp
  createdBy: string

titles/{titleId}
  name: string                    // "Pioneiro", "Filho da Profundeza"
  description: string
  color: string                   // hex code for title rendering
  chipStyle?: ChipStyle           // estilos customizados opcionais do chip
  rarityId: string | null         // ref para rarities/{rarityId}
  categoryId: string | null       // ref para catalogCategories/{categoryId}
  originId: string | null         // ref para origins/{originId}
  collectionId: string | null     // ref para collections/{collectionId}
  order: number                   // 0-999 ordem de exibição/hierarquia
  linkedBadgeIds: string[]        // [] por padrão, insígnias concedidas junto
  createdAt: timestamp
  createdBy: string

rarities/{rarityId}
  label: string                   // "Comum", "Rara", "Lendária"
  color: string                   // hex code para highlight da raridade
  order: number                   // 0-999 ordem de exibição/hierarquia
  theme?: EffectStack             // optional visual theme preset/stack
  createdAt: timestamp
  createdBy: string

catalogCategories/{categoryId}
  name: string                    // "Expedição", "Combate", "Social"
  description: string
  order: number                   // 0-999
  createdAt: timestamp
  createdBy: string

origins/{originId}
  name: string                    // "Evento de Inauguração", "Loja"
  description: string
  order: number                   // 0-999
  createdAt: timestamp
  createdBy: string

collections/{collectionId}
  name: string                    // "Série Mineral", "Fundadores"
  description: string
  order: number                   // 0-999
  createdAt: timestamp
  createdBy: string

forums/{forumId}
  slug: string                    // unique slug identifier (e.g., "suporte")
  title: string                   // "Suporte", "Sugestões"
  description: string
  focus: string                   // thematic focus chip label (e.g., "Discussão")
  route: string                   // public route path (e.g., "/forum/suporte")
  iconId: string | null           // optional custom SVG icon ref to icons/{iconId} (null uses default Lucide icon)
  order: number                   // 0-999 display order
  isActive: boolean               // true by default
  threadStructure: 'flat' | 'quoted' | 'nested' // comment tree layout
  categories: Array<{
    id: string
    name: string
    description: string
    order: number
  }>
  features: {
    solution: boolean             // enables marking a comment as solution
    reactions: boolean            // enables thread/comment reactions
    reports: boolean              // enables user reports
  }
  permissions: {                  // each rule: { mode: 'anyone' | 'authenticated' | 'groups' | 'staff' | 'admin', groupIds: string[] } (default mode: 'staff')
    view: PermissionRule
    createThread: PermissionRule
    comment: PermissionRule
    moderate: {
      pin: PermissionRule
      lock: PermissionRule
      move: PermissionRule
      remove: PermissionRule
    }
  }
  createdAt: timestamp
  createdBy: string
  updatedAt: timestamp
  updatedBy: string

threads/{threadId}
  forumId: string                 // ref to forums/{forumId}
  categoryId: string | null       // ref to forum category id
  title: string
  body: string                    // Markdown content
  authorId: string                // ref to users/{uid}
  createdAt: timestamp
  updatedAt: timestamp
  isPinned: boolean               // false by default
  pinnedAt: timestamp | null
  pinnedBy: string | null
  isLocked: boolean               // false by default
  lockedAt: timestamp | null
  lockedBy: string | null
  isRemoved: boolean              // false by default (soft-delete by moderation)
  removedAt: timestamp | null
  removedBy: string | null
  movedAt: timestamp | null
  movedBy: string | null
  commentCount: number            // 0 by default
  solutionCommentId: string | null
  reactionCounts: Record<string, number> // map of ReactionKey -> count
  editReason: string | null       // reason from latest edit or rollback

threads/{threadId}/comments/{commentId}
  threadId: string
  authorId: string
  body: string                    // Markdown content
  createdAt: timestamp
  updatedAt: timestamp
  isRemoved: boolean              // false by default (renders accessible tombstone when true)
  removedAt: timestamp | null
  removedBy: string | null
  parentCommentId: string | null  // used when forum threadStructure === 'nested'
  quoteCommentId: string | null   // used when forum threadStructure === 'quoted'
  reactionCounts: Record<string, number>

threads/{threadId}/revisions/{revisionId}
  title: string                   // previous title value
  body: string                    // previous body value
  categoryId: string | null       // previous category ID
  reason: string                  // mandatory reason provided by editor
  editedBy: string                // user UID who made the edit
  editedByStaff: boolean          // whether editor had staff/moderation privileges
  editedAt: timestamp             // serverTimestamp()

forumReactions/{userId_kind_itemId}
  userId: string
  kind: 'thread' | 'comment'
  itemId: string
  reaction: 'like' | 'heart' | 'fire' | 'pickaxe' | 'idea'
  createdAt: timestamp

forumReports/{reportId}
  forumId: string
  kind: 'thread' | 'comment'
  itemId: string
  targetId: string
  threadId: string | null
  reporterId: string
  reason: string
  targetSnapshot: {               // preserved at report creation time for moderator audit
    title: string                 // thread title (or parent thread title for comments)
    body: string                  // original reported text
    authorId: string              // original author UID
  } | null
  status: 'open' | 'reviewed' | 'dismissed'
  createdAt: timestamp
  reviewedBy: string | null
  reviewedAt: timestamp | null

Reads never throw. Missing fields fall back to defaults defined above.
Migration:
  A user doc that has `groupId` and not `primaryGroupId`:
    primaryGroupId = groupId
    secondaryGroupIds = []
    isStaff = computed from resolved group
    effectivePermissions = computed from resolved group
    Then deletes the obsolete `groupId` field.
Derivation rules:
  isStaff = user's groups.some(g => g.isStaff === true)
  effectivePermissions = OR of every permissions.admin.* across all user groups
  // Nota de bootstrap: existe uma salvaguarda de bootstrap para o e-mail verificado
  // do proprietário em `firestore.rules` (`isVerifiedOwnerEmail`) e no primeiro login
  // em `src/context/AuthContext.tsx` para prevenir lockout administrativo. Os componentes
  // de UI (`NavBar.tsx`, `RequireAdmin.tsx`) e `src/lib/profile.ts` consomem apenas
  // grupos e permissões derivadas.

## Ban Semantics & Security Rules

- A banned user (`isBanned == true`) can read everything they could read before.
- A banned user cannot write anywhere in Firestore (enforced by `!isBannedUser(uid)` on all write rules, including forum threads, comments, revisions, reactions, and reports).
- A banned admin cannot access the `/admin` control panel.
- On profile self-update, users can only modify public profile fields (`photoURL`, `bannerUrl`, `handle`, `handleChangeCount`, `bio`, `featuredTitleId`, `visibility`, `featuredBadges`, `featuredBadgesMode`); creating, introducing, or modifying `email`/`displayName` in `users/{uid}` is blocked, and `handleChangeCount` enforces initial setup (`0`), up to 2 personal changes (`+1` each), and blocks a 3rd change or owner reset. Updating groups, permissions, staff flag, attributes or ban status requires `manageUsers`.
- `privateUsers/{uid}` is isolated from public visibility: readable exclusively by the account owner (`isOwner(userId)`) or admins with `manageUsers`; creatable by non-banned owner during provisioning or by `manageUsers`; updatable and deletable exclusively by `manageUsers`. Admins with only `manageBadges` never read `privateUsers`.
- `userHandles/{handle}` enforces atomic handle reservation via Firestore transactions (`get` for signed-in users, `list` for `manageUsers`, `create`/`delete` for owning non-banned user or `manageUsers`, `update` for `manageUsers`).
- Forum administration (`forums/{forumId}`) requires `has('manageForum')`. Forum moderation and staff overrides accept `has('manageForum')` or `isStaffUser()` (`isStaff == true`). Writes to public-identity forum collections (`threads`, `comments`, `forumReactions`, `forumReports`) require both `!isBannedUser(uid)` and a valid non-null `handle` in `users/{uid}`. Signed-in non-banned users with a valid handle may also update strictly `reactionCounts` on `threads`/`comments` and increment `commentCount`/`updatedAt` when commenting on open threads.
- Thread revision history (`threads/{threadId}/revisions/{revisionId}`) is strictly append-only (`allow update, delete: if false`).
- Deleting an account in the admin panel removes `users/{uid}`, `privateUsers/{uid}`, `userHandles/{handle}` (when present), and all associated `userCollectibles` docs. (Firebase Auth account deletion requires Admin SDK/Cloud Functions, which is beyond client scope).
- Public profile listing (`onlyPublic: true`) orders `users` by `createdAt DESC` using composite index `visibility ASC, createdAt DESC` and searches only `handle` and `shortId`.

## Badges & Icons

Icon registry & custom icons:
  - Curated set of 300 Lucide icons across 8 categories:
    general (40), community (35), exploration (40), progress (40),
    items (40), achievements (40), time (30), documents (35).
  - Custom SVG icons created by admin in `/admin/icones` (or inline in `/admin/forum`) and stored in `icons/{iconId}`, shared across badges (`custom:{iconId}`) and individual forums (`forums/{forumId}.iconId`).
  - Icon reference formats:
    - `"shield"`: legacy or Lucide slug (no prefix)
    - `"lucide:shield"`: explicit Lucide slug
    - `"custom:iconId"`: custom icon document in `icons/{iconId}` (or bare `iconId` in `forums/{forumId}.iconId`)
  - Resolution order via `resolveIcon`:
    1. If `custom:id`, lookup in custom icons cache/collection.
    2. Otherwise, strip `lucide:` prefix and lookup in Lucide registry.
    3. Fallback to `"award"` icon with a single console warning per session.
  - SVG Sanitization Policy (`src/lib/svgSanitizer.ts`):
    - Whitelist validation of tags (`svg`, `g`, `path`, `circle`, `rect`, `ellipse`, `line`, `polyline`, `polygon`, `defs`, `linearGradient`, `radialGradient`, `stop`, `clipPath`, `mask`, `use`) and safe attributes.
    - Max size 20 KB, max 200 elements, max 4000 chars per attribute.
    - Absolute rejection of `<script>`, `<foreignObject>`, `<iframe>`, `on*` event handlers, `style`, `javascript:` protocols, and external `href`s.

Badge grant/revoke flow:
  - Admin grants a badge to a user from `/admin/insignias/:badgeId`.
  - Creates a doc in `userCollectibles/${userId}_badge_${badgeId}` with `userId`, `kind: 'badge'`, `itemId: badgeId`, `awardedAt: serverTimestamp()`, `awardedBy: adminUid`.
  - Admin revoking a badge deletes the `userCollectibles/${userId}_badge_${badgeId}` doc.
  - Users with at least one badge choose up to 4 featured badges in `/conta/perfil` (Insígnias destacadas) in `manual` or `auto` ordering mode.
  - Selected badges are saved immediately to `users/{uid}.featuredBadges` and rendered in the profile header carousel.

Title grant/revoke & display flow:
  - Admin manages titles from `/admin/titulos` and grants/revokes from `/admin/titulos/:titleId`.
  - Creates a doc in `userCollectibles/${userId}_title_${titleId}` with `userId`, `kind: 'title'`, `itemId: titleId`, `awardedAt: serverTimestamp()`, `awardedBy: adminUid`.
  - Admin revoking a title deletes the `userCollectibles/${userId}_title_${titleId}` doc.
  - Users with at least one title choose which title to display in `/conta/perfil` (Título exibido).
  - Selected title ID is saved to `users/{uid}.featuredTitleId` and rendered above the user's name in `ProfileHeader` using the title's custom colour.

Effect Stack:
  - 8 GPU-accelerated visual effects defined in `src/lib/effects/` and `src/styles/effects.css`:
    tilt, spotlight, holo, aurora, prism, shimmer, neon, ember.
  - Restricts animations to `transform`, `opacity`, and CSS variable color mixing.
  - Permitted on designated surfaces (`<EffectSurface>`), rarity badge themes, and banners.
  - Disabled under `@media (prefers-reduced-motion: reduce)`.

collectibleLinks:
  - Unified module (`src/lib/collectibleLinks.ts`) managing badges and titles under `userCollectibles/{userId}_{kind}_{itemId}`.
  - Grants persist `userId`, `kind`, `itemId`, `awardedAt`, and `awardedBy`.
  - Revocations delete the link and automatically clear showcase references (`featuredBadges` or `featuredTitleId`).
  - **Nota de compatibilidade:** `src/types/profile.ts` ainda expõe o tipo legado `UserBadge` como adapter em memória para leitura de `userCollectibles` (`kind: 'badge'`); as coleções legadas `userBadges` e `userTitles` não existem mais em `firestore.rules`.

## Chip system

  Every group and title may carry a `chipStyle` object. When absent, the
  DEFAULT_CHIP_STYLE applies, preserving the historical badge look.

  Chips are rendered by the single `<Chip>` component. Do not create
  per-variant CSS classes for chips.

  Exception to the "nunca neon" rule: glow, shimmer and pulse effects are
  permitted on chips only. They are configured by an admin per item and
  never applied globally. Everywhere else in the interface, the original
  rule holds: subtle shadows, no neon, no animated shine.

## Forum System

Configurable forums & permissions (`SPEC-0002`, `src/lib/forums.ts`, `src/lib/forumPermissions.ts`):
  - Forums are created, reordered, activated/deactivated, and configured in `/admin/forum` by staff with `manageForum`.
  - Route validation prevents collisions with reserved system paths (`/sobre`, `/eventos`, `/membros`, `/forum`, `/forum/novo`, `/loja`, `/entrar`, `/login`, `/perfil`, `/conta`, `/admin` e seus slugs equivalentes).
  - Permissions (`view`, `createThread`, `comment`, `moderate.{pin,lock,move,remove}`) use `PermissionRule` (`anyone`, `authenticated`, `groups`, `staff`, `admin`) and default to `mode: 'staff'` when unspecified.

Markdown & Typography (`SPEC-0003`, `src/components/forum/MarkdownBody.tsx`, `src/index.css`):
  - Thread bodies and comments render via `<MarkdownBody>` (`react-markdown` + `remark-gfm` + `@tailwindcss/typography`).
  - Supports full multi-block prose and `compact` inline mode for card excerpts (`line-clamp-2`).
  - Forum typographic scale: `.forum-meta` (12px), `.forum-body` (14px / `0.875rem`), `.forum-title` (18px), `.forum-page` (28px / `1.75rem`), `.forum-num` (`tabular-nums`).
  - Micro-interactions: `.forum-card-transition`, `.forum-icon-hover`, and `.forum-screen-fade` (ending in `transform: none` so fixed descendants are never trapped in a containing block).

Layered Thread Card (`SPEC-0005`, `src/components/forum/ThreadListItem.tsx`):
  - Each thread item is an `<article>` divided into 3 semantic zones separated by subtle borders (`var(--border-subtle)`):
    1. `<header>` (Context): Author avatar/initial, `@handle` (or standardized neutral fallback `membro-<6 chars>` / `Membro`), absolute publication date, category badge, and active state badges (`Fixado`, `Trancado`, `Resolvido`, `Editado`).
    2. Body (`<div>`): Prominent thread title (`<h3>`) and optional 2-line compact Markdown excerpt (omitted when body is empty or whitespace-only).
    3. `<footer>` (Engagement): Relative activity timestamp (`Última resposta há ...` when `commentCount > 0`, otherwise `há ...`) on the left, and non-zero reaction counters + comment count on the right.

Thread View, Modal Editing & Revisions (`SPEC-0003`, `SPEC-0004`, `src/components/forum/ThreadView.tsx`):
  - Supports `flat`, `quoted`, and `nested` (up to depth 3 with `.isNested` vertical guide line) comment structures.
  - Removed comments (`isRemoved === true`) render a compact accessible tombstone (`aria-label="Comentário removido"`) without body text, quotes, or reaction bars.
  - Author edit window is 2 hours (`AUTHOR_EDIT_WINDOW_MS`) on unlocked threads; staff with moderation permissions can edit at any time.
  - Editing opens a fixed modal (`role="dialog"`, `aria-modal="true"`) with dirty-state confirmation, mandatory `editReason`, append-only revision creation in `threads/{threadId}/revisions`, and staff rollback (`restoreThreadRevision`).

Reports & Moderation (`src/lib/forumReports.ts`, `src/components/forum/ForumView.tsx`):
  - Creating a report captures a `targetSnapshot` (`title`, `body`, `authorId`) so moderators can inspect the exact reported text even if the target is later edited, deleted by the author, or removed by a moderator.
  - The moderation modal hydrates each report with live target status (`active`, `edited` with expandable `<details>` diff, `deleted-by-author`, `removed-by-moderator`, `missing`, `unknown`) and reporter identity (`displayName`, `@nick`, group badge).
  - Moderators can resolve (`reviewed`), dismiss (`dismissed`), or reopen (`open`) reports, with an undo toast on state transitions.

Modals, Toasts & Scroll Hygiene (`src/components/Layout.tsx`, `src/context/ToastContext.tsx`):
  - `<main>` in `Layout.tsx` uses `overflow-x-clip` (never `overflow-x-hidden`) so the browser does not compute `overflow-y: auto` and create a duplicate vertical scrollbar.
  - Fixed modals (`ForumView`, `ThreadView`) and global toasts (`ToastContext`) render via `createPortal(..., document.body)` and lock `document.body.style.overflow = 'hidden'` while a modal is open.

## Navigation & Account Routes

- `/` — Home page with hero, community pillars, and live community counters.
- `/sobre` — Institutional page with volatile materials lore, quick summary aside, community pillars, and CTAs (`/entrar`, `/membros`).
- `/eventos` — Events route (minimal shell page, content pending).
- `/membros` — Member directory with search, group/badge filters, and sorting.
- `/forum` — Forum index grouping active visible forums; `/forum/:forumSlug` for forum view; `/forum/:forumSlug/:threadId` for thread view.
- `/loja` — Shop route (minimal shell page, content pending).
- `/entrar` and `/login` — Google authentication page.
- `/configurar-perfil` — Mandatory `@handle` onboarding route for signed-in non-banned users without a valid handle (`SPEC-0007`).
- `/perfil` — Authenticated own profile view with 4 tabs: Feed, Sobre, Qualidades, Histórico.
- `/perfil/:slug` — Public profile view resolving transparently by user UID, `@nick` handle, or `shortId`.
- `/conta` — Account management panel with 240px sub-nav, redirects to `/conta/visao-geral`.
  - `/conta/visao-geral` — Overview info: Grupo, Cargo, Membro desde, Insígnias count.
  - `/conta/perfil` — Self-editing profile info: Identificador `@nick` (`SPEC-0001` / `SPEC-0007`, at top of panel), Imagens (Avatar & Banner), Bio, Título em destaque, Visibilidade, Insígnias em destaque (`manual` or `auto`).
  - `/conta/preferencias` — Preferences: Theme selector (Claro / Escuro).
- `/admin` — Staff control panel (redirects to `/admin/visao-geral`): `/admin/visao-geral` (shell), `/admin/usuarios`, `/admin/usuarios/:uid`, `/admin/grupos`, `/admin/insignias`, `/admin/insignias/:badgeId`, `/admin/titulos`, `/admin/titulos/:titleId`, `/admin/icones`, `/admin/raridades`, `/admin/categorias`, `/admin/origens`, `/admin/colecoes`, `/admin/forum`, `/admin/conteudo` (shell), `/admin/logs` (shell), `/admin/configuracao`.
- Navbar Dropdown: Clicking/activating avatar when authenticated opens menu with Meu Perfil (`/perfil`), Configurações (`/conta`), Painel Administrativo (`/admin`, when authorized), and Sair.
- Admin Access & Gear Icon: Displayed next to avatar button when `!profile.isBanned` and user has `effectivePermissions.accessPanel === true` (or `isStaff === true` / `primaryGroupId === 'admin'`), linking to `/admin`.

Handle & ShortId (`SPEC-0001`, `SPEC-0007`):
  - Every user is assigned a unique alphanumeric `shortId` (`src/lib/shortId.ts`).
  - Every non-banned authenticated user must claim a unique `@handle` (`src/lib/handle.ts`) in `/configurar-perfil`, backed by atomic reservation in `userHandles/{handle}`.
  - Users may perform up to 2 personal `@handle` changes in `/conta/perfil` tracked by `handleChangeCount` (`0..2`). Admins with `manageUsers` may change or clear handles via `adminSetHandle` without consuming the personal quota.
  - Public profile routes (`/perfil/:slug`) resolve transparently against UID, `@nick`, or `shortId`.

## Colour tokens

Defined in :root in the global CSS file (`src/index.css`). Dark is the default
theme; light overrides via `[data-theme="light"]`.

Dark:
  Surface    #25262A (primary)  #2E2F33 (secondary)  #393A3E (elevated)
  Text       #F5F5F7 (primary)  #B7B8BC (secondary)  #8E8F96 (muted)
  Border     #45464B (subtle)   #2E2F33 (hairline)   #7A7B80 (strong)  #8BD0EF (focus)
  Brand      #8BD0EF (primary)  #A9DEF4 (hover)      #9FD9D4 (secondary)  #DCC7A8 (community)
  Feedback   #4ADE80 (success)  #FBBF24 (warning)    #F87171 (error)      #60A5FA (info)

Light:
  Surface    #F7F7F8 (primary)  #EFF0F0 (secondary)  #FCFCFD (elevated)
  Text       #272C35 (primary)  #545E6E (secondary)  #9DA4AF (muted)
  Border     #DEE0E2 (subtle)   #EFF0F0 (hairline)   #9DA4AF (strong)  #177CE8 (focus)
  Brand      #177CE8 (primary)  #0F80B3 (hover)      #108A80 (secondary)  #A9762D (community)
  Feedback   #16A34A (success)  #D97706 (warning)    #DC2626 (error)      #2563EB (info)

// CSS custom property names in `src/index.css`:
// `--bg-default`, `--bg-surface`, `--bg-surface-elevated`, `--bg-overlay`,
// `--text-primary`, `--text-secondary`, `--text-muted`, `--text-inverse`,
// `--text-on-primary`, `--border-default`, `--border-subtle`, `--border-strong`,
// `--border-focus`, `--brand-primary`, `--brand-primary-hover`, `--brand-secondary`,
// `--brand-community`, `--feedback-success`, `--feedback-warning`, `--feedback-error`,
// `--feedback-info`, `--nav-offset`, `--nav-h`, `--shadow-1`.