---
id: SPEC-0007
title: Proteção da identidade pessoal e separação de dados públicos e privados
status: implementado
created: 2026-12-02
updated: 2026-12-02
author: MaiconJh
reviewer: MaiconJh
approved_at: 2026-12-02
implemented_at: 2026-12-02
commit: null
superseded_by: null
supersedes: null
last_audit: null
test_report: null
files:
  - firestore.rules
  - firebase-blueprint.json
  - PROJECT_STANDARDS.md
  - src/types/profile.ts
  - src/lib/privateProfile.ts
  - src/lib/profile.ts
  - src/lib/users.ts
  - src/lib/handle.ts
  - src/lib/badges.ts
  - src/lib/titles.ts
  - src/lib/collectibleLinks.ts
  - src/context/AuthContext.tsx
  - src/pages/ProfileSetup.tsx
  - src/App.tsx
  - src/components/NavBar.tsx
  - src/components/admin/RequireAdmin.tsx
  - src/components/onboarding/HandleBanner.tsx
  - src/components/profile/ProfileHeader.tsx
  - src/components/profile/ProfileView.tsx
  - src/components/members/MemberCard.tsx
  - src/hooks/useMembers.ts
  - src/components/forum/ThreadListItem.tsx
  - src/components/forum/ThreadView.tsx
  - src/components/forum/ForumView.tsx
  - src/components/account/HandleSettings.tsx
  - src/components/account/ConfirmHandleModal.tsx
  - src/components/account/ProfileEditPanel.tsx
  - src/hooks/useProfileDraft.ts
  - src/hooks/useAdminUserDraft.ts
  - src/components/admin/UserSearch.tsx
  - src/pages/admin/AdminUsers.tsx
  - src/pages/admin/AdminUserDetail.tsx
  - src/pages/admin/AdminBadgeDetail.tsx
  - src/pages/admin/AdminTitleDetail.tsx
  - src/pages/admin/AdminConfig.tsx
  - src/components/account/__tests__/ProfileEditPanel.test.tsx
  - src/components/members/__tests__/MemberCard.test.tsx
  - src/components/members/__tests__/MemberList.test.tsx
  - src/components/profile/__tests__/ProfileHeader.test.tsx
  - src/components/profile/__tests__/ProfileSidebar.test.tsx
  - src/hooks/__tests__/useMembers.test.ts
  - src/hooks/__tests__/useProfileDraft.test.ts
  - src/lib/__tests__/backfillPrimaryGroupId.test.ts
  - src/lib/__tests__/forumPermissions.test.ts
  - src/lib/__tests__/privateProfile.test.ts
  - src/lib/__tests__/handlePolicy.test.ts
  - src/lib/__tests__/firestoreRules.test.ts
  - src/context/__tests__/AuthContext.test.tsx
  - src/pages/__tests__/ProfileSetup.test.tsx
tags: [privacidade, identidade, handle, firestore, seguranca, migracao, admin, auth]
---

# SPEC-0007 — Proteção da identidade pessoal e separação de dados públicos e privados

## Contexto

A estrutura atual do MiningPoint concentra dados pessoais provenientes da conta Google (`displayName` e `email`) e dados públicos de perfil (`uid`, `photoURL`, `handle`, `shortId`, grupos, conquistas, títulos e permissões) no mesmo documento `users/{uid}`.

O processo de provisionamento em `src/context/AuthContext.tsx` copia nome, e-mail e foto do Firebase Authentication diretamente para `users/{uid}`, e o campo `displayName` é utilizado em diversas áreas públicas da plataforma: cabeçalho do perfil (`ProfileHeader.tsx`), listagem de membros (`MemberCard.tsx`, `useMembers.ts`), tópicos, comentários, participantes e denúncias do fórum (`ThreadListItem.tsx`, `ThreadView.tsx`, `ForumView.tsx`), além de iniciais e textos alternativos (`alt`) de avatares. Funcionalidades administrativas (`AdminUsers.tsx`, `AdminUserDetail.tsx`, `UserSearch.tsx`, `AdminBadgeDetail.tsx`, `AdminTitleDetail.tsx`, `useAdminUserDraft.ts`) e verificações de conta proprietária (`NavBar.tsx`, `RequireAdmin.tsx`, `src/lib/profile.ts`) também dependem diretamente de `displayName` e `email` no documento público.

### Problema de segurança identificado

As regras atuais em `firestore.rules` permitem leitura integral do documento `users/{uid}` sempre que `visibility == 'public'` (ou quando `visibility` está ausente). Como o Firestore não oferece restrição de leitura por campo individual, a presença de `displayName` e `email` em `users/{uid}` expõe esses dados pessoais a qualquer cliente que consulte o perfil público. Ocultar esses campos apenas na camada de interface é insuficiente; a proteção precisa existir na arquitetura de armazenamento (separação em coleções independentes) e nas regras de segurança do banco de dados.

Adicionalmente, o fluxo atual de identificador público (`@handle`) é opcional (via `HandleBanner` e `/conta/perfil`), limita o usuário a uma única redefinição controlada pelo booleano `hasRedefinedHandle` e realiza verificação de unicidade com `getDocs` seguido de `updateDoc` (suscetível a condição de corrida TOCTOU). Esse desenho não atende ao modelo em que o `@handle` passa a ser a identidade pública exclusiva e obrigatória, com política de até duas alterações pessoais (`handleChangeCount`) e reserva atômica de unicidade (`userHandles/{handle}`).

### Relação com specs anteriores

Esta especificação mantém `supersedes: null` porque não descarta as entregas anteriores, mas evolui e refina dois comportamentos já implementados:

- **Evolução de `SPEC-0001` (`implementado`):** preserva a interface de gerenciamento de `@nick` em `/conta/perfil` (`HandleSettings` e preview em `ProfileSection`), evoluindo o modelo de `@handle` de opcional com 1 redefinição (`hasRedefinedHandle`) para obrigatório no onboarding com até 2 alterações pessoais (`handleChangeCount`) e unicidade transacional via `userHandles/{handle}`.
- **Preservação de `SPEC-0005` (`implementado`):** altera apenas a origem e o fallback da identificação de autoria em `ThreadListItem.tsx` para operar exclusivamente com `@handle` (ou o identificador neutro padronizado compatível com `SPEC-0005`), preservando integralmente o container `<article>`, as três zonas semânticas (`<header>`, bloco de conteúdo e `<footer>`), a hierarquia de bordas e a estabilidade de altura durante o carregamento.

### Justificativa de escopo (49 arquivos)

Conforme `AGENTS.md` §Scope e `PROJECT_STANDARDS.md` §Scope, alterações que excedem 5 arquivos exigem listagem explícita e justificativa por responsabilidade:

1. **Regras de segurança e documentação de schema (3 arquivos):** `firestore.rules`, `firebase-blueprint.json`, `PROJECT_STANDARDS.md` — criação das regras independentes para `privateUsers/{uid}` e `userHandles/{handle}`, bloqueio de reintrodução de `displayName`/`email` em `users/{uid}`, validação de `handleChangeCount` e escrita condicionada a `@handle` válido nas regras, e atualização documental do schema.
2. **Contratos de tipo, camada de dados e migração (8 arquivos):** `src/types/profile.ts`, `src/lib/privateProfile.ts`, `src/lib/profile.ts`, `src/lib/users.ts`, `src/lib/handle.ts`, `src/lib/badges.ts`, `src/lib/titles.ts`, `src/lib/collectibleLinks.ts` — separação entre perfil público e dados privados (`privateUsers`), substituição de `hasRedefinedHandle` por `handleChangeCount`, reserva transacional em `userHandles/{handle}`, ordenação/busca pública sem `displayName`, associação por UID condicionada a `manageUsers` e rotina de migração controlada e idempotente.
3. **Autenticação, provisionamento e bloqueio de onboarding (5 arquivos):** `src/context/AuthContext.tsx`, `src/pages/ProfileSetup.tsx`, `src/App.tsx`, `src/components/NavBar.tsx`, `src/components/admin/RequireAdmin.tsx` — provisionamento idempotente para os cenários A/B/C/D sem fallback sintético de `isOwner`, distinção de estados de inicialização (`loading`, `error`, `needsHandle`, `ready`), centralização do bloqueio de rotas autenticadas e `/entrar`/`/login` em `App.tsx` (sem necessidade de alterar `RequireAuth.tsx`, `Login.tsx` ou `forumPermissions.ts`), tratamento sem deadlock para usuários banidos, leitura privada no menu da conta e identificação administrativa sem depender de `profile.email`.
4. **Interfaces públicas (8 arquivos):** `src/components/onboarding/HandleBanner.tsx`, `src/components/profile/ProfileHeader.tsx`, `src/components/profile/ProfileView.tsx`, `src/components/members/MemberCard.tsx`, `src/hooks/useMembers.ts`, `src/components/forum/ThreadListItem.tsx`, `src/components/forum/ThreadView.tsx`, `src/components/forum/ForumView.tsx` — adoção exclusiva do `@handle` (ou identificador neutro padronizado na ausência dele) em perfis, diretório de membros, fórum (preservando as 3 zonas da `SPEC-0005` e bloqueando escrita sem `@handle`), iniciais e `alt` de avatares, além de atualização defensiva do `HandleBanner.tsx`.
5. **Configurações da conta e política de `@handle` (4 arquivos):** `src/components/account/HandleSettings.tsx`, `src/components/account/ConfirmHandleModal.tsx`, `src/components/account/ProfileEditPanel.tsx`, `src/hooks/useProfileDraft.ts` — adaptação à política de até duas alterações pessoais via `handleChangeCount`, fallback de avatar derivado do `@handle` em `ProfileEditPanel.tsx` e segregação de dados privados.
6. **Painel administrativo e manutenção/migração (7 arquivos):** `src/hooks/useAdminUserDraft.ts`, `src/components/admin/UserSearch.tsx`, `src/pages/admin/AdminUsers.tsx`, `src/pages/admin/AdminUserDetail.tsx`, `src/pages/admin/AdminBadgeDetail.tsx`, `src/pages/admin/AdminTitleDetail.tsx`, `src/pages/admin/AdminConfig.tsx` — leitura, busca e edição administrativa de `displayName` e `email` exclusivamente via `privateUsers/{uid}` para admins com `manageUsers` (e operação por `@handle` para admins com apenas `manageBadges`), gestão de `handleChangeCount`, preservação da edição/remoção administrativa de `@handle` sem consumir o limite pessoal e interface de disparo/relatório da migração em massa em `/admin/configuracao` (`AdminConfig.tsx`).
7. **Suíte de testes automatizados — existentes e novos (14 arquivos):** `src/components/account/__tests__/ProfileEditPanel.test.tsx`, `src/components/members/__tests__/MemberCard.test.tsx`, `src/components/members/__tests__/MemberList.test.tsx`, `src/components/profile/__tests__/ProfileHeader.test.tsx`, `src/components/profile/__tests__/ProfileSidebar.test.tsx`, `src/hooks/__tests__/useMembers.test.ts`, `src/hooks/__tests__/useProfileDraft.test.ts`, `src/lib/__tests__/backfillPrimaryGroupId.test.ts`, `src/lib/__tests__/forumPermissions.test.ts`, `src/lib/__tests__/privateProfile.test.ts`, `src/lib/__tests__/handlePolicy.test.ts`, `src/lib/__tests__/firestoreRules.test.ts`, `src/context/__tests__/AuthContext.test.tsx`, `src/pages/__tests__/ProfileSetup.test.tsx` — atualização dos 9 testes existentes ao novo contrato tipado e adição de 5 suítes cobrindo dados privados, migração, política concorrente de `@handle`, validação estática de `firestore.rules`, provisionamento em `AuthContext` e fluxo de `ProfileSetup`.

**Ordem recomendada de implementação e revisão (mitigação do escopo unificado — `B-01`):** para reduzir risco de regressão nos 49 arquivos mantendo a consistência entre banco, cliente e UI sem janela de incompatibilidade, a execução e revisão devem seguir a sequência de camadas 1–2 (regras, schema, tipos e helpers) → camada 3 (auth e guarda de rotas) → camadas 4–5 (interfaces públicas e configurações da conta) → camada 6 (painel administrativo e migração em `/admin/configuracao`) → camada 7 (suíte de testes).

### Ressalvas explícitas de plataforma e convenções

1. **Arquivos de plataforma (`firestore.rules`, `firebase-blueprint.json`, `PROJECT_STANDARDS.md`):** o `AGENTS.md` §Non-negotiable mantém esses arquivos intocados por padrão. Esta spec declara uma **exceção documentada** indispensável porque a proteção real contra exposição de `displayName` e `email`, a reserva atômica de `@handle` e a imposição do limite `handleChangeCount` dependem diretamente de regras no Firestore, acompanhadas da atualização documental do schema. `package.json` permanece estritamente intocado.
2. **Decisões de fallback confirmadas pelo autor (`B-01`, `E-01`):**
   - **Mapeamento legado de `hasRedefinedHandle` (`R-10`, `E-01`):** confirmado `hasRedefinedHandle === true` → `handleChangeCount: 1` (aderente à semântica de contagem de trocas realizadas em `R-06`, concedendo 1 troca restante na política de 2; alternativa `handleChangeCount: 2` descartada).
   - **Granularidade de entrega (`B-01`):** confirmada a entrega unificada em 49 arquivos nesta spec seguindo a ordem recomendada de implementação e revisão por camadas (alternativa de fatiamento em duas specs sequenciais descartada).
   - **Arquivos preservados fora de `files:` (`E-01`):** confirmada a manutenção de `src/components/RequireAuth.tsx`, `src/pages/Login.tsx`, `src/lib/forumPermissions.ts` e `package.json` intocados, com a verificação de runtime de `firestore.rules` coberta pelo checklist manual do rollout em 3 etapas (`R-02` e `R-11`).

## Objetivo

Impedir a exposição pública de dados pessoais provenientes da conta Google (`displayName` e `email`) no MiningPoint por meio da separação em coleções independentes no Firestore em `camelCase` plural (`users/{uid}`, `privateUsers/{uid}` e `userHandles/{handle}`) protegidas por regras de segurança, estabelecendo o `@handle` como identidade pública exclusiva e obrigatória (com política de até duas alterações pessoais e reserva atômica concorrente) e preservando autenticação, relacionamentos e funcionalidades administrativas existentes.

## Requisitos

Progresso: `[11/11]`

- [x] **R-01** — Separação da arquitetura de dados entre `users/{uid}` (público), `privateUsers/{uid}` (privado) e `userHandles/{handle}` (reserva atômica de unicidade) e atualização do contrato tipado.
      **Critério:**
      - `users/{uid}` preserva os campos públicos e estruturais existentes (`uid`, `handle`, `shortId`, `photoURL`, `bannerUrl`, `bio`, `visibility`, `primaryGroupId`, `secondaryGroupIds`, `isStaff`, `effectivePermissions`, `featuredTitleId`, `featuredBadges`, `featuredBadgesMode`, `attributes`, `isBanned`, `bannedAt`, `bannedBy`, `createdAt`), substitui `hasRedefinedHandle` por `handleChangeCount` (`number`, padrão `0`) e não contém `displayName` nem `email`.
      - `privateUsers/{uid}` armazena os dados pessoais mínimos `displayName` (nome obtido inicialmente da conta Google, sujeito à edição administrativa) e `email` (e-mail da conta autenticada), utilizando exatamente o mesmo UID do documento público sem criar identificador alternativo nem alterar UIDs ou relacionamentos de publicações, comentários, grupos, conquistas e títulos.
      - `userHandles/{handle}` (chave = `handle` normalizado em minúsculas) armazena `{ uid: string, createdAt: timestamp, updatedAt: timestamp }` como índice único de reserva para garantir unicidade concorrente via transação no Firestore.
      - `src/types/profile.ts` e o módulo cliente `src/lib/privateProfile.ts` refletem essa separação de forma tipada (`UserProfile`, `PrivateUserProfile`, `UserHandleReservation`), mantendo todas as coleções novas em `camelCase` plural em inglês conforme `PROJECT_STANDARDS.md` §Firebase.

- [x] **R-02** — Regras de segurança independentes no Firestore (`firestore.rules`), plano seguro de rollout e atualização documental do schema (`firebase-blueprint.json`, `PROJECT_STANDARDS.md`).
      **Critério:**
      - A visibilidade pública de `users/{uid}` nunca concede acesso a `privateUsers/{uid}`.
      - `privateUsers/{uid}` permite leitura exclusivamente ao proprietário (`isOwner(userId)`) e a administradores com permissão `manageUsers` (`has('manageUsers')`); permite criação pelo proprietário não banido no provisionamento (com `uid` correspondente) e escrita/atualização/exclusão por `has('manageUsers')` (incluindo edição administrativa de `displayName`); acessos não autenticados, de terceiros e de administradores sem `manageUsers` são negados.
      - `userHandles/{handle}` permite `get` a usuários autenticados (`isSignedIn()`), `list` apenas a `has('manageUsers')`, `create` a usuário autenticado não banido quando `request.resource.data.uid == request.auth.uid` e o documento ainda não existe (ou `has('manageUsers')`), `update` apenas a `has('manageUsers')`, e `delete` ao proprietário do handle (`!isBannedUser(request.auth.uid) && resource.data.uid == request.auth.uid`) ou `has('manageUsers')`.
      - `users/{uid}` preserva as regras de visibilidade, banimento (`!isBannedUser`) e proteção contra escalação de privilégios; bloqueia a criação, introdução ou alteração de `email` e `displayName`; e impõe a regra de `handleChangeCount` nas gravações do proprietário (definição inicial mantém `0`, cada alteração pessoal incrementa exatamente em `+1` até o máximo de `2`, terceira alteração e decremento/reset pelo proprietário são rejeitados).
      - Regras de escrita em coleções dependentes de identidade pública no fórum (`threads`, `comments`, `forumReactions`, `forumReports`) exigem que o autor autenticado possua `handle` válido não nulo em `users/{uid}` (além de `!isBannedUser`).
      - **Sequenciamento seguro de rollout em 3 etapas:** (1) regras de transição permitem a limpeza/remoção de campos legados `email`/`displayName` em `users/{uid}` enquanto bloqueiam sua criação, introdução ou edição, evitando `permission-denied` em atualizações de contas ainda não migradas; (2) execução e validação do relatório da migração em massa (`R-10`); (3) endurecimento final em `firestore.rules` exigindo `!('email' in request.resource.data) && !('displayName' in request.resource.data)` em toda criação e atualização de `users/{uid}`.
      - **Checklist de validação manual em ambiente Firebase real entre as etapas do rollout (obrigatório diante da ausência de emulador em `package.json`):**
        - *Portão Etapa 1 → Etapa 2 (regras de transição publicadas):* confirmar em tempo de execução que (a) leitura de `privateUsers/{uid}` é permitida apenas ao proprietário e a admins com `manageUsers` (negada a anônimos, terceiros e admins com apenas `manageBadges`); (b) atualizações de contas legadas conseguem limpar `email`/`displayName` de `users/{uid}` sem `permission-denied`, enquanto tentativas de criar, reintroduzir ou editar esses campos são rejeitadas; e (c) reservas em `userHandles/{handle}` e limites de `handleChangeCount` (0→1→2, bloqueio da 3ª troca e de reset) são efetivamente aplicados pelo Firestore.
        - *Portão Etapa 2 → Etapa 3 (após execução de `R-10`):* auditar o relatório final da migração em `/admin/configuracao` confirmando que nenhum documento em `users` mantém `displayName`, `email` ou `hasRedefinedHandle`, que não restam conflitos pendentes sem resolução em `privateUsers` ou colisões em `userHandles`, e que perfis públicos e o painel admin carregam sem erros.
        - *Validação pós-Etapa 3 (endurecimento final publicado):* confirmar em tempo de execução que toda criação ou atualização em `users/{uid}` contendo `email` ou `displayName` é negada, que escritas no fórum sem `handle` válido ou por usuário com `isBanned == true` são negadas, e que login, onboarding em `/configurar-perfil` e edição de perfil operam normalmente.
      - A autorização administrativa permanece baseada em mecanismos confiáveis (`request.auth.token.email`, `effectivePermissions`, `isStaff`), sem utilizar `privateUsers` nem valores livres do cliente como fonte de privilégio.
      - `firebase-blueprint.json` e `PROJECT_STANDARDS.md` documentam `users/{uid}`, `privateUsers/{uid}`, `userHandles/{handle}` e o campo `handleChangeCount`.

- [x] **R-03** — Provisionamento idempotente e tratamento dos quatro cenários de inicialização em `src/context/AuthContext.tsx`.
      **Critério:**
      - Integrado ao observador `onAuthStateChanged`, o provisionamento verifica de forma independente a existência de `users/{uid}` e `privateUsers/{uid}`, distinguindo explicitamente ausência de documento de falha de leitura.
      - Trata corretamente os quatro cenários:
        1. **Cenário A (ambos existem):** carrega e preserva os dados existentes sem sobrescrever informações válidas nem desfazer edições administrativas de `displayName`.
        2. **Cenário B (ambos ausentes):** cria `users/{uid}` (sem `displayName`/`email`, `photoURL` do Firebase Authentication, `handle: null`, `handleChangeCount: 0`) e `privateUsers/{uid}` (`displayName` e `email` do Firebase Authentication), vinculados pelo mesmo UID.
        3. **Cenário C (apenas `users/{uid}` existe):** verifica dados pessoais legados no documento público, transfere-os para `privateUsers/{uid}` antes de removê-los de `users/{uid}` (ou recorre ao Firebase Authentication caso não haja dados recuperáveis) e preserva as demais informações públicas.
        4. **Cenário D (apenas `privateUsers/{uid}` existe):** preserva os dados privados e reconstrói `users/{uid}` sem inventar nem atribuir automaticamente um `handle`.
      - Remove explicitamente o fallback sintético em memória para `isOwner` no bloco `catch` de `AuthContext.tsx`: em caso de falha de leitura/provisionamento no Firestore, nenhum `UserProfile` sintético é fabricado; o contexto transita para estado de erro explícito.
      - É idempotente (novas tentativas não duplicam documentos, não sobrescrevem dados válidos e não causam perda de dados), utiliza transações/operações em lote quando apropriado sem substituir as regras do Firestore, e não sobrescreve continuamente os dados privados a cada acesso.

- [x] **R-04** — Estados de acesso, matriz de rotas, tratamento de falhas de inicialização e proteção contra acesso incompleto (`src/context/AuthContext.tsx`, `src/App.tsx`, `src/components/admin/RequireAdmin.tsx`, `src/components/forum/ForumView.tsx`, `src/components/forum/ThreadView.tsx`, `firestore.rules`).
      **Critério:**
      - `AuthContext` expõe explicitamente o estado de inicialização (`initStatus: 'loading' | 'error' | 'needsHandle' | 'ready'`) e ação `retryInitialization()`, garantindo que `App.tsx`, `RequireAdmin.tsx`, `ForumView.tsx`, `ThreadView.tsx` e `firestore.rules` cubram 100% do controle de acesso sem exigir alterações em `src/components/RequireAuth.tsx`, `src/pages/Login.tsx` nem `src/lib/forumPermissions.ts`.
      - Falhas de comunicação, leitura, gravação ou provisionamento nunca são interpretadas como ausência de cadastro ou ausência de `handle`; nessas situações, a sessão autenticada é preservada, o usuário recebe aviso claro em português de que a inicialização não foi concluída e dispõe de botões para tentar novamente (`retryInitialization`) e sair da conta (`signOut`), sem substituição de dados por valores presumidos.
      - **Matriz explícita de rotas e ações por estado (para usuário autenticado):**
        - `loading`: rotas autenticadas (`/perfil`, `/conta/*`, `/admin/*`, `/configurar-perfil`, `/entrar`, `/login`) exibem indicador de carregamento neutro; rotas públicas de leitura (`/`, `/sobre`, `/eventos`, `/membros`, `/forum/*`, `/loja`, `/perfil/:slug`) permanecem legíveis sem liberar ações de escrita.
        - `error`: rotas autenticadas (`/perfil`, `/conta/*`, `/admin/*`, `/configurar-perfil`, `/entrar`, `/login`) exibem a tela de falha de inicialização com retry e logout; rotas públicas de leitura permanecem acessíveis em modo somente leitura, com ações de escrita bloqueadas.
        - `needsHandle` (somente quando `profile.isBanned !== true` e `handle` é ausente/inválido): `/configurar-perfil` renderiza `ProfileSetup.tsx` (com ação de logout disponível); `/perfil`, `/conta/*`, `/entrar` e `/login` redirecionam para `/configurar-perfil`; rotas públicas de leitura permanecem acessíveis em modo somente leitura, com ações de escrita no fórum (`ForumView.tsx`, `ThreadView.tsx`) bloqueadas na UI (direcionando para `/configurar-perfil`) e negadas em `firestore.rules`; `/admin/*` permanece acessível a contas já autorizadas (`!isBanned && effectivePermissions.accessPanel` ou conta proprietária via `request.auth.token.email`) com aviso para definição de `@handle`, evitando bloqueio emergencial (*lockout*) de administradores.
        - `ready` (inclui usuários com `handle` válido e usuários banidos `isBanned === true`, que não ficam presos em `ProfileSetup`): navegação normal conforme permissões existentes; acesso direto a `/configurar-perfil` redireciona para `/perfil`.

- [x] **R-05** — Definição obrigatória de `@handle` para novos usuários e usuários existentes sem identificador válido (`src/pages/ProfileSetup.tsx`, `src/lib/handle.ts`, `src/lib/users.ts`, `src/App.tsx`, `src/components/onboarding/HandleBanner.tsx`).
      **Critério:**
      - Após autenticação pelo Google e conclusão da inicialização, qualquer usuário não banido (novo ou pré-existente) sem `handle` válido é direcionado obrigatoriamente à rota `/configurar-perfil` (`ProfileSetup.tsx`) antes de utilizar normalmente a plataforma; usuários que já possuem `handle` válido mantêm seus identificadores e não passam por essa etapa.
      - Usuários com `isBanned === true` sem `handle` não são redirecionados nem retidos em `ProfileSetup.tsx`, evitando deadlock com `!isBannedUser` em `firestore.rules`; eles preservam acesso somente leitura conforme `PROJECT_STANDARDS.md` §Ban Semantics e mantêm opção de sair da conta (`signOut`) no `NavBar.tsx`.
      - `ProfileSetup.tsx` oferece opção clara de sair da conta (`signOut`) em português, permitindo trocar ou encerrar a sessão antes de escolher o `@handle`.
      - Preserva integralmente `validateHandle()` em `src/lib/handle.ts` (3 a 20 caracteres, apenas letras minúsculas, números e `_`, primeiro caractere não pode ser número ou `_`, sem caracteres especiais, bloqueio de identificadores reservados e normalização para minúsculas) e `checkHandleUniqueness()` em `src/lib/users.ts` verificando colisão com `shortId` e reserva em `userHandles/{handle}`.
      - A definição inicial executa transação atômica (`runTransaction`) criando `userHandles/{handle}` com `{ uid }` e atualizando `users/{uid}` com `handle` e `handleChangeCount: 0` (sem incrementar o contador), sem modificar `privateUsers/{uid}`.
      - `HandleBanner.tsx` permanece montado apenas como salvaguarda defensiva para o próprio perfil quando `!profile.isBanned && !profile.handle`, com texto atualizado em português refletindo a política de até duas alterações pessoais e link apontando para `/configurar-perfil`.

- [x] **R-06** — Política de até duas alterações pessoais de `@handle`, controle transacional de concorrência e alteração administrativa (`src/lib/users.ts`, `src/components/account/HandleSettings.tsx`, `src/components/account/ConfirmHandleModal.tsx`, `src/hooks/useProfileDraft.ts`, `src/pages/admin/AdminUserDetail.tsx`).
      **Critério:**
      - `handleChangeCount` substitui `hasRedefinedHandle` com semântica estrita: `0` (nenhuma alteração pessoal), `1` (uma alteração pessoal), `2` (limite pessoal atingido). O estado persiste no Firestore e não é reiniciado por logout, novo login ou troca de dispositivo.
      - Após a definição inicial, o usuário pode realizar exatamente duas alterações pessoais (validando formato, identificadores reservados e disponibilidade), ficando bloqueado após atingir `handleChangeCount === 2`, tanto na interface quanto nas regras do Firestore.
      - A reserva e troca de `@handle` utilizam `runTransaction` sobre `userHandles/{newHandle}`, `userHandles/{oldHandle}` (quando existente) e `users/{uid}`: a transação verifica `tx.get(userHandles/{newHandle})` (rejeitando se já pertencer a outro UID), cria `userHandles/{newHandle}`, remove `userHandles/{oldHandle}` e atualiza `users/{uid}` atomicamente, impedindo que dois usuários obtenham simultaneamente o mesmo `handle` em operações concorrentes sob as regras do Firestore.
      - Falhas de validação, indisponibilidade concorrente ou gravação exibem feedback adequado em português, preservam o `handle` vigente e não incrementam `handleChangeCount`.
      - Administradores com permissão `manageUsers` podem alterar o `handle` de qualquer usuário via `adminSetHandle(uid, newHandle)` independentemente de `handleChangeCount` (respeitando formato, reservados e troca atômica em `userHandles`), e também podem limpar o handle via `adminSetHandle(uid, null)` (liberando `userHandles/{oldHandle}` e definindo `handle: null`, sem alterar `handleChangeCount`, o que exige nova definição pelo usuário no próximo acesso).

- [x] **R-07** — Uso exclusivo de `@handle` como identidade pública nas interfaces públicas (perfis, membros e fórum).
      **Critério:**
      - Cabeçalho de perfil (`ProfileHeader.tsx`), visualização de perfil (`ProfileView.tsx`), listagem e cards de membros (`MemberCard.tsx`, `useMembers.ts`), tópicos, comentários, participantes e denúncias do fórum (`ThreadListItem.tsx`, `ThreadView.tsx`, `ForumView.tsx`) identificam usuários exclusivamente no formato `@handle`.
      - `ThreadListItem.tsx` preserva integralmente o container `<article>`, as três zonas semânticas (`<header>`, conteúdo e `<footer>`), a hierarquia de bordas e a ausência de deslocamento de layout definidos na `SPEC-0005`.
      - `displayName` e `email` nunca aparecem como rótulo principal, secundário, fallback, iniciais ou texto alternativo (`alt`) de avatar em superfícies públicas.
      - Na ausência ou invalidade do `handle`, exibe-se o identificador neutro padronizado em português compatível com `SPEC-0005`: `membro-<6 primeiros caracteres do uid>` quando o UID estiver disponível, ou `Membro` na ausência de UID (com inicial `M` e `alt` no formato `Avatar de @handle` ou `Avatar de Membro`).
      - Em `src/lib/users.ts`, `listUsers` no modo público (`onlyPublic: true`) substitui `orderBy('displayName', 'asc')` por `orderBy('createdAt', 'desc')` (com índice composto `visibility ASC, createdAt DESC` documentado em `firebase-blueprint.json` e `PROJECT_STANDARDS.md`), evitando exclusão silenciosa de documentos sem `displayName`; buscas públicas operam exclusivamente sobre `handle` (normalizado em minúsculas, removendo `@` inicial) e `shortId`, e `useMembers.ts` ordena e filtra em memória por `handle` (com fallback neutro).
      - `photoURL` continua usando a URL fornecida pelo Firebase Authentication/Google e todos os registros existentes (tópicos, comentários, denúncias, grupos, conquistas e títulos) permanecem vinculados aos mesmos UIDs sem recriação.

- [x] **R-08** — Menu da conta, painel de edição pessoal e identificação administrativa desacoplados de dados pessoais no documento público (`src/components/NavBar.tsx`, `src/components/admin/RequireAdmin.tsx`, `src/components/account/ProfileEditPanel.tsx`, `src/lib/profile.ts`).
      **Critério:**
      - A interface privada da própria conta (menu de conta em `NavBar.tsx` e configurações pessoais) pode exibir informações pessoais carregadas de `privateUsers/{uid}`, respeitando permissões e sem jamais recuperar dados pessoais a partir de `users/{uid}` em caso de falha de leitura privada.
      - `NavBar.tsx` mantém a ação de sair da conta (`signOut`) acessível mesmo quando o usuário estiver em `needsHandle`, `error` ou banido.
      - `ProfileEditPanel.tsx` deriva a cor e a inicial de fallback do avatar (quando `photoURL === null`) a partir do `@handle` (ou do identificador neutro `Membro` quando ausente), sem ler `displayName`.
      - Nenhuma funcionalidade de edição de `displayName` é exposta a usuários comuns.
      - Os mecanismos que reconhecem a conta proprietária/administrativa deixam de depender de `profile.email` em `users/{uid}`, baseando-se no Firebase Authentication confiável (`user.email` / `request.auth.token.email`) e nas permissões derivadas (`isStaff`, `effectivePermissions`).

- [x] **R-09** — Adaptação do painel administrativo, controle de menor privilégio, busca privada e edição administrativa de `displayName` (`src/pages/admin/AdminUsers.tsx`, `src/pages/admin/AdminUserDetail.tsx`, `src/components/admin/UserSearch.tsx`, `src/pages/admin/AdminBadgeDetail.tsx`, `src/pages/admin/AdminTitleDetail.tsx`, `src/hooks/useAdminUserDraft.ts`, `src/lib/users.ts`, `src/lib/badges.ts`, `src/lib/titles.ts`, `src/lib/collectibleLinks.ts`).
      **Critério:**
      - **Separação de privilégio (`manageUsers` vs `manageBadges`):**
        - `AdminUsers.tsx`, `AdminUserDetail.tsx` e `useAdminUserDraft.ts` (que operam sob `manageUsers`) leem, buscam e editam dados pessoais em `privateUsers/{uid}` associados a `users/{uid}` pelo UID.
        - `UserSearch.tsx`, `AdminBadgeDetail.tsx`, `AdminTitleDetail.tsx`, `src/lib/badges.ts`, `src/lib/titles.ts` e `src/lib/collectibleLinks.ts` verificam se o administrador atual possui `effectivePermissions.manageUsers`: quando **possui `manageUsers`**, enriquecem exibição e busca com `displayName`/`email` de `privateUsers/{uid}`; quando **possui apenas `manageBadges` (sem `manageUsers`)**, não consultam `privateUsers/{uid}` (evitando `permission-denied`) e operam exclusivamente via `@handle`, `shortId` e UID.
      - **Paginação e busca sem JOIN em `AdminUsers.tsx`:** sem termo de busca, pagina `users` por `orderBy('createdAt', 'desc')` com `startAfter` e hidrata `privateUsers/{uid}` em lote para os UIDs da página; com termo de busca, consulta prefixos em `users` (`handle`) e em `privateUsers` (`displayName`/`email`), une os UIDs únicos, hidrata os documentos complementares e aplica o filtro de grupo sobre os registros carregados.
      - Administradores com `manageUsers` mantêm a edição de `displayName`, gravando exclusivamente em `privateUsers/{uid}`, sem modificar o nome da conta Google nem os dados do Firebase Authentication, e sem que logins posteriores desfaçam a edição administrativa.
      - `AdminUserDetail.tsx` exibe e gerencia `handleChangeCount` (0–2) em substituição a `hasRedefinedHandle`, usa `privateProfile?.displayName || (profile.handle ? '@' + profile.handle : profile.uid)` na confirmação textual de exclusão de conta e resolve `bannerAdminName` a partir de `privateUsers/{bannedBy}` com fallback para `@handle` ou `bannedBy` (UID).
      - Estados vazios/ausentes no painel admin são exibidos em português claro (ex.: `"Dados privados não encontrados"` quando `privateUsers/{uid}` estiver ausente; `"Nenhum usuário encontrado para a busca informada."` quando a busca não retornar resultados), sem recorrer a `users/{uid}`.
      - A exclusão administrativa de conta (`deleteUser`) remove `users/{uid}`, `privateUsers/{uid}`, `userHandles/{handle}` (quando existir) e os `userCollectibles` associados.

- [x] **R-10** — Migração controlada, idempotente e rastreável dos usuários existentes (`src/lib/privateProfile.ts`, `src/lib/users.ts`, `src/pages/admin/AdminConfig.tsx`).
      **Critério:**
      - Disparada manualmente por administrador com permissão `manageUsers` na página `/admin/configuracao` (`src/pages/admin/AdminConfig.tsx`, seguindo o padrão existente de `backfillShortIds` e `backfillPrimaryGroupId` com barra de progresso e relatório final copiável/rastreável), abrangendo todos os registros existentes sem depender exclusivamente do próximo acesso individual.
      - Executa a sequência controlada: (1) inventariar documentos em `users` e `privateUsers`; (2) identificar registros com `displayName`/`email` legados ou `hasRedefinedHandle`; (3) verificar existência de `privateUsers/{uid}` e `userHandles/{handle}`; (4) transferir `displayName` e `email` para `privateUsers/{uid}`, fazer backfill de `userHandles/{handle}` para usuários com `handle` válido sem colisão e converter `hasRedefinedHandle` legado segundo a regra explícita: `hasRedefinedHandle === true` → `handleChangeCount: 1`, `hasRedefinedHandle === false` ou ausente → `handleChangeCount: 0`, removendo o campo obsoleto `hasRedefinedHandle` via `deleteField()`; (5) validar integridade da cópia privada; (6) remover `displayName` e `email` de `users/{uid}` via `deleteField()` somente após confirmação da transferência; e (7) produzir relatório rastreável exibido em `AdminConfig.tsx` (com totais por categoria, conflitos, ausências e opção de cópia em JSON/texto para auditoria).
      - Trata explicitamente as 6 situações de inconsistência:
        - Público completo e privado ausente → migrar dados pessoais para `privateUsers/{uid}`;
        - Ambos existem e coincidem → validar e preservar;
        - Ambos existem com divergências → registrar conflito no relatório sem sobrescrita automática;
        - Público sem dados pessoais → recuperar de fonte confiável quando possível ou registrar pendência;
        - Privado incompleto → preservar campos existentes e registrar ausências no relatório;
        - Público inexistente (documento órfão em `privateUsers`) → não criar `users/{uid}` automaticamente sem investigar referências, registrando no relatório.
      - Trata colisões de `handle` durante o backfill de `userHandles/{handle}` registrando conflito sem sobrescrever titularidade existente.
      - Não sobrescreve automaticamente dados persistidos com valores atuais do Google, preserva UIDs, relacionamentos e `@handle`s válidos existentes, direciona usuários não banidos sem `handle` válido à definição obrigatória no próximo acesso e é repetível/idempotente sem duplicação ou perda de dados.

- [x] **R-11** — Cobertura de testes funcionais, de segurança, de regras e conformidade de build/lint (`package.json` intocado).
      **Critério:**
      - As 5 novas suítes adicionadas em `files:` e as 9 suítes existentes atualizadas cobrem via Vitest (`npm test`, sem exigir adição de emulador ou `@firebase/rules-unit-testing` em `package.json`):
        - `src/lib/__tests__/firestoreRules.test.ts`: verificação estática e estrutural de `firestore.rules` validando isolamento de `privateUsers/{uid}` (exclusivo a `isOwner` e `has('manageUsers')`), regras de `userHandles/{handle}`, bloqueio de introdução/edição/existência de `email`/`displayName` em `users/{uid}`, invariantes de `handleChangeCount` (0→1→2 e bloqueio da 3ª troca/reset), proteção `!isBannedUser` e exigência de `handle` válido nas escritas do fórum.
        - `src/context/__tests__/AuthContext.test.tsx`: provisionamento nos cenários A/B/C/D, idempotência, remoção do fallback sintético de `isOwner`, distinção dos estados `loading`/`error`/`needsHandle`/`ready` e recuperação via retry.
        - `src/lib/__tests__/privateProfile.test.ts`: rotina de migração controlada `R-10` (integridade pré-remoção, conversão `hasRedefinedHandle` → `handleChangeCount` com `deleteField()`, backfill de `userHandles`, tratamento das 6 inconsistências sem sobrescrita de conflitos, relatório rastreável e idempotência).
        - `src/lib/__tests__/handlePolicy.test.ts`: validação de formato/reservados, reserva e troca transacional concorrente via `userHandles/{handle}`, 2 alterações pessoais, rejeição da 3ª, falha sem consumo de cota, `adminSetHandle(uid, handle)` e `adminSetHandle(uid, null)` sem incremento de cota.
        - `src/pages/__tests__/ProfileSetup.test.tsx`: definição obrigatória de `@handle`, botão de logout, não retenção de usuário banido e matriz de bloqueio/redirecionamento de rotas diretas em `App.tsx`.
        - Testes existentes atualizados: compatibilidade das interfaces públicas (`ProfileHeader`, `ProfileSidebar`, `MemberCard`, `MemberList`, `useMembers`), conta (`ProfileEditPanel`, `useProfileDraft`) e utilitários (`backfillPrimaryGroupId`, `forumPermissions`).
      - Validação manual complementar de runtime das regras no ambiente Firebase real segue obrigatoriamente os três portões do checklist definido em `R-02` durante o rollout em 3 etapas, compensando a manutenção de `package.json` sem emulador do Firestore.
      - `npm run check` e `npm test` passam integralmente sem erros de TypeScript, sem infrações das regras `design-tokens/*` e sem regressões nos testes existentes.

## Restrições

- **Proteção no banco de dados:** ocultar `displayName` e `email` apenas na UI não atende à spec; a restrição deve estar efetiva na estrutura das coleções (`users`, `privateUsers`, `userHandles`) e em `firestore.rules`.
- **Nomenclatura de schema (`PROJECT_STANDARDS.md` §Firebase):** todas as coleções novas seguem `camelCase` plural em inglês (`privateUsers`, `userHandles`) e campos em `camelCase` minúsculo.
- **Coordenação de transição (rollout em 3 etapas):** a remoção de campos pessoais de `users/{uid}` só pode ocorrer após verificação da integridade da cópia em `privateUsers/{uid}`, e o endurecimento final de `firestore.rules` proibindo existência de `email`/`displayName` só é ativado após a validação do relatório da migração `R-10`, evitando falhas em contas legadas durante a transição e sem janela de exposição após a conclusão.
- **Autenticação Google-only:** preservar integralmente o provedor Google no Firebase Authentication; não adicionar e-mail/senha, magic link ou acesso anônimo.
- **Preservação de `photoURL`:** manter o mecanismo atual de obtenção de `photoURL` a partir do Firebase Authentication/Google sem alterar hospedagem, upload ou validação de imagens.
- **Integridade de UIDs e relacionamentos:** não criar identificadores alternativos para vincular `users` e `privateUsers` nem alterar UIDs ou referências em fóruns, comentários, grupos, conquistas e títulos.
- **Admin SDK (quando aplicável):** operações via Admin SDK ignoram `firestore.rules` e, caso utilizadas fora do cliente, devem implementar verificações explícitas de autorização; operações pelo SDK cliente (incluindo a migração em `AdminConfig.tsx`) devem respeitar integralmente `firestore.rules`.
- **Sem fallback inseguro:** falhas de leitura em `privateUsers/{uid}` nunca podem recorrer a campos pessoais em `users/{uid}` nem presumir valores para liberar funcionalidades protegidas.
- **Arquivos preservados:** não alterar `package.json`, `vite.config.ts`, `eslint.config.js`, `metadata.json`, `src/components/RequireAuth.tsx`, `src/pages/Login.tsx` nem `src/lib/forumPermissions.ts`.
- **Design tokens e idioma (`PROJECT_STANDARDS.md`):** usar apenas tokens CSS `var(--token)` e utilitários de layout Tailwind (sem utilitários de cor Tailwind nem literais de cor); interface, rótulos, mensagens, `aria-label`, `alt` e `title` 100% em português; arquivos, identificadores, tipos e comentários em inglês.
- **Dados reais apenas:** nenhuma lista fixa de registros nem termos proibidos por `PROJECT_STANDARDS.md` §Content na interface ou código da aplicação.

## Fora de escopo

- Criação de um campo opcional para nome pessoal exibível publicamente.
- Funcionalidade para o usuário comum editar seu próprio `displayName`.
- Alteração do mecanismo de autenticação pelo Google.
- Alteração do mecanismo de armazenamento, hospedagem ou validação de imagens.
- Implementação de novo fluxo de upload de imagens ou alterações no mecanismo atual de obtenção da foto de perfil (`photoURL`).
- Adição de emulador do Firestore ou `@firebase/rules-unit-testing` em `package.json`.
- Modificações em funcionalidades da plataforma não relacionadas à proteção da identidade pessoal, separação de dados públicos/privados ou política de `@handle`.

## Testes

> Preenchido **após** a execução no AI Studio. Cole aqui, **verbatim**, o
> bloco retornado no formato definido em `_meta/AI-STUDIO-PROMPT.md`. Esta
> seção é **append-only**: não edite o conteúdo colado — se precisar
> corrigir, gere um novo relatório no AI Studio e substitua o bloco.

<!-- BEGIN AI STUDIO REPORT -->
## Testes da Spec — SPEC-0007 — Proteção da identidade pessoal e separação de dados públicos e privados

### T-01 — Contrato tipado e separação de coleções (users, privateUsers, userHandles)

- **Requisito:** R-01
- **Tipo:** lint
- **Executado:** sim
- **Comando:** `npm run check`
- **Resultado:** passou
- **Evidência:** `eslint .` com 0 erros e `tsc --noEmit` com 0 erros após remoção de `displayName`/`email`/`hasRedefinedHandle` de `UserProfile` e introdução de `PrivateUserProfile`, `UserHandleReservation` e `handleChangeCount` em `src/types/profile.ts` e `src/lib/privateProfile.ts`.
- **Observações:** Verificado também via `grep` que nenhuma referência a `profile.displayName` ou `profile.email` restou em `src/`.

### T-02 — Regras de segurança no Firestore e publicação da Etapa 3 (endurecimento final)

- **Requisito:** R-02
- **Tipo:** unit
- **Executado:** sim
- **Comando:** `npm test -- --run`
- **Resultado:** passou
- **Evidência:** 7/7 testes passando em `src/lib/__tests__/firestoreRules.test.ts` após endurecimento final da Etapa 3 (`hasNoPersonalFieldsInUsers()` exigindo `!('email' in request.resource.data) && !('displayName' in request.resource.data)` em toda criação e atualização de `users/{userId}`, e remoção dos campos legados de `onlyTouchesProfileFields()`). Regras finais publicadas via `fax.DeployRules` sem erros.
- **Observações:** `firebase-blueprint.json` e `PROJECT_STANDARDS.md` sincronizados com o novo schema e índice composto `visibility ASC, createdAt DESC`.

### T-03 — Provisionamento idempotente nos cenários A/B/C/D e remoção de fallback sintético de owner

- **Requisito:** R-03
- **Tipo:** unit
- **Executado:** sim
- **Comando:** `npm test -- --run`
- **Resultado:** passou
- **Evidência:** 6/6 testes passando em `src/context/__tests__/AuthContext.test.tsx` cobrindo Cenários A, B, C e D, idempotência de `refreshProfile`, usuário banido sem handle, falha do Firestore para conta proprietária sem fabricação de `UserProfile` sintético e recuperação via `retryInitialization()`.

### T-04 — Matriz de estados de inicialização e guarda de rotas em AppRoutes

- **Requisito:** R-04
- **Tipo:** unit
- **Executado:** sim
- **Comando:** `npm test -- --run`
- **Resultado:** passou
- **Evidência:** 6/6 testes passando em `src/pages/__tests__/ProfileSetup.test.tsx` cobrindo `loading`, `error` (com botões de retry e logout), redirecionamento de `/perfil`, `/conta/perfil`, `/entrar` e `/login` em `needsHandle`, e liberação de usuários em `ready` (inclusive banidos) fora de `/configurar-perfil`.

### T-05 — Definição obrigatória de @handle em ProfileSetup e salvaguarda para banidos

- **Requisito:** R-05
- **Tipo:** unit
- **Executado:** sim
- **Comando:** `npm test -- --run`
- **Resultado:** passou
- **Evidência:** Validação em tempo real de formato/reservados, envio via `setInitialHandle`, exibição de erro em conflito, botão de sair da conta (`signOutUser`) e não retenção de banidos validados em `src/pages/__tests__/ProfileSetup.test.tsx` (6/6) e `src/lib/__tests__/handlePolicy.test.ts` (8/8).

### T-06 — Política de 2 alterações pessoais, concorrência transacional e gestão administrativa de @handle

- **Requisito:** R-06
- **Tipo:** unit
- **Executado:** sim
- **Comando:** `npm test -- --run`
- **Resultado:** passou
- **Evidência:** 8/8 testes passando em `src/lib/__tests__/handlePolicy.test.ts`: definição inicial mantendo `handleChangeCount: 0`, 1ª e 2ª trocas (`0->1->2`), bloqueio da 3ª troca, proteção concorrente TOCTOU em `runTransaction` sobre `userHandles/{handle}` sem consumo de cota, `adminSetHandle(uid, handle)` e `adminSetHandle(uid, null)` sem alterar `handleChangeCount`, e clamp em `adminSetHandleChangeCount`.

### T-07 — Identidade pública exclusiva via @handle em perfis, membros e fórum

- **Requisito:** R-07
- **Tipo:** unit
- **Executado:** sim
- **Comando:** `npm test -- --run`
- **Resultado:** passou
- **Evidência:** Suítes atualizadas passando: `MemberCard.test.tsx` (5/5), `MemberList.test.tsx` (4/4), `useMembers.test.ts` (8/8), `ProfileHeader.test.tsx` (1/1), `ProfileSidebar.test.tsx` (1/1) e `handlePolicy.test.ts` (helpers `getPublicIdentityLabel`, `getPublicAvatarInitial`, `getPublicAvatarAlt`).

### T-08 — Menu da conta, painel de edição pessoal e identificação administrativa desacoplados

- **Requisito:** R-08
- **Tipo:** unit
- **Executado:** sim
- **Comando:** `npm test -- --run`
- **Resultado:** passou
- **Evidência:** `ProfileEditPanel.test.tsx` (6/6) e `useProfileDraft.test.ts` (4/4) passando com o novo contrato público sem `displayName`/`email`, além de `npm run check` confirmando tipagem limpa em `NavBar.tsx`, `RequireAdmin.tsx`, `ProfileEditPanel.tsx` e `src/lib/profile.ts`.

### T-09 — Painel administrativo com separação manageUsers/manageBadges e busca privada

- **Requisito:** R-09
- **Tipo:** build
- **Executado:** sim
- **Comando:** `npm run check`
- **Resultado:** passou
- **Evidência:** Compilação TypeScript (`tsc --noEmit`), `eslint .` e build de produção (`compile_applet`) concluídos com 0 erros após adaptação de `AdminUsers.tsx`, `AdminUserDetail.tsx`, `UserSearch.tsx`, `AdminBadgeDetail.tsx`, `AdminTitleDetail.tsx`, `useAdminUserDraft.ts`, `users.ts`, `badges.ts`, `titles.ts` e `collectibleLinks.ts`.

### T-10 — Migração controlada, idempotente e rastreável de usuários existentes

- **Requisito:** R-10
- **Tipo:** unit
- **Executado:** sim
- **Comando:** `npm test -- --run`
- **Resultado:** passou
- **Evidência:** 4/4 testes passando em `src/lib/__tests__/privateProfile.test.ts` cobrindo transferência para `privateUsers`, verificação de integridade pré-remoção, conversão `hasRedefinedHandle` → `handleChangeCount` com `deleteField()`, backfill de `userHandles`, tratamento das 6 situações de inconsistência e colisão de handle sem sobrescrita, e idempotência em execução repetida.

### T-11 — Suíte completa de testes, verificação de lint/typecheck e build

- **Requisito:** R-11
- **Tipo:** unit
- **Executado:** sim
- **Comando:** `npm test -- --run`
- **Resultado:** passou
- **Evidência:** 27/27 arquivos de teste e 186/186 testes passando no Vitest; `npm run check` com 0 erros (apenas 2 warnings pré-existentes em arquivos fora de escopo); build de produção (`compile_applet`) bem-sucedido; `package.json` mantido intocado.

### T-12 — Auditoria do relatório da Etapa 2 e checklist pós-Etapa 3 no ambiente Firebase real

- **Requisito:** R-02
- **Tipo:** manual
- **Executado:** parcial
- **Comando:** `—`
- **Resultado:** parcial
- **Evidência:** Portão Etapa 2 → Etapa 3 auditado em `2026-12-02T22:33:58.134Z` via relatório JSON de `/admin/configuracao` (`totalPublicUsers: 2`, `totalPrivateUsers: 2`, `alreadyCleanCount: 2`, `migratedCount: 0`, `conflictsCount: 0`, `missingPersonalDataCount: 0`, `incompletePrivateCount: 0`, `orphanPrivateCount: 0`, `handleCollisionsCount: 0`, `errorsCount: 0`, `issues: []`). Endurecimento final da Etapa 3 aplicado em `firestore.rules` e publicado via `fax.DeployRules`.
- **Observações:** Resta apenas a verificação manual pós-Etapa 3 em runtime (login, edição de perfil e rejeição de gravações inválidas no ambiente Firebase real).
<!-- END AI STUDIO REPORT -->

## Histórico de revisões

| Data | Autor | Mudança |
|---|---|---|
| 2026-12-02 | MaiconJh | Criação da spec |
| 2026-12-02 | miningpoint-spec-fixer | Correções aplicadas com base no parecer `docs/specs/reviews/SPEC-0007-review.md` (renomeação para `privateUsers`, coleção `userHandles`, separação `manageUsers`/`manageBadges`, fechamento de `files:` para 49 arquivos, desbloqueio de usuário banido, matriz de rotas, plano de rollout em 3 etapas, mapeamento de migração e consolidação de casos de borda); status mantido em `rascunho` aguardando confirmação |
| 2026-12-02 | miningpoint-spec-fixer | 2ª passagem sobre `docs/specs/reviews/SPEC-0007-review.md` (`COM RESSALVAS`): adicionado checklist manual de validação em runtime entre as Etapas 1, 2 e 3 do rollout em `R-02`/`R-11` (`E-01`), registrada ordem de execução por camadas (`B-01`) e consolidadas as decisões de fallback pendentes de confirmação do autor (`B-01`, `E-01`); status mantido em `rascunho` |
| 2026-12-02 | miningpoint-spec-fixer | Decisões de fallback confirmadas pelo autor (`hasRedefinedHandle === true → handleChangeCount: 1`, entrega unificada em 49 arquivos por camadas e preservação de `RequireAuth.tsx`, `Login.tsx`, `forumPermissions.ts` e `package.json` fora de `files:`); status transitado de `rascunho` para `em-leitura` |
| 2026-12-02 | MaiconJh | Aprovação formal após 3ª passagem de `miningpoint-spec-reviewer` (veredito `APROVADO`, 0 achados); status transitado de `em-leitura` para `aprovado` |
| 2026-12-02 | spec-implementation | Conclusão da implementação (`status: implementado`), auditoria do relatório da Etapa 2 (0 conflitos/0 pendências) e aplicação/publicação do endurecimento final da Etapa 3 em `firestore.rules` |
