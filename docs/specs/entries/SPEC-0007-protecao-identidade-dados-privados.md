---
id: SPEC-0007
title: Proteção da identidade pessoal e separação de dados públicos e privados
status: rascunho
created: 2026-12-02
updated: 2026-12-02
author: MaiconJh
reviewer: null
approved_at: null
implemented_at: null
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
  - src/components/account/__tests__/ProfileEditPanel.test.tsx
  - src/components/members/__tests__/MemberCard.test.tsx
  - src/components/members/__tests__/MemberList.test.tsx
  - src/components/profile/__tests__/ProfileHeader.test.tsx
  - src/components/profile/__tests__/ProfileSidebar.test.tsx
  - src/hooks/__tests__/useMembers.test.ts
  - src/hooks/__tests__/useProfileDraft.test.ts
  - src/lib/__tests__/backfillPrimaryGroupId.test.ts
  - src/lib/__tests__/forumPermissions.test.ts
tags: [privacidade, identidade, handle, firestore, seguranca, migracao, admin, auth]
---

# SPEC-0007 — Proteção da identidade pessoal e separação de dados públicos e privados

## Contexto

A estrutura atual do MiningPoint concentra dados pessoais provenientes da conta Google (`displayName` e `email`) e dados públicos de perfil (`uid`, `photoURL`, `handle`, `shortId`, grupos, conquistas, títulos e permissões) no mesmo documento `users/{uid}`.

O processo de provisionamento em `src/context/AuthContext.tsx` copia nome, e-mail e foto do Firebase Authentication diretamente para `users/{uid}`, e o campo `displayName` é utilizado em diversas áreas públicas da plataforma: cabeçalho do perfil (`ProfileHeader.tsx`), listagem de membros (`MemberCard.tsx`, `useMembers.ts`), tópicos, comentários, participantes e denúncias do fórum (`ThreadListItem.tsx`, `ThreadView.tsx`, `ForumView.tsx`), além de iniciais e textos alternativos (`alt`) de avatares. Funcionalidades administrativas (`AdminUsers.tsx`, `AdminUserDetail.tsx`, `UserSearch.tsx`, `AdminBadgeDetail.tsx`, `AdminTitleDetail.tsx`, `useAdminUserDraft.ts`) e verificações de conta proprietária (`NavBar.tsx`, `RequireAdmin.tsx`, `src/lib/profile.ts`) também dependem diretamente de `displayName` e `email` no documento público.

### Problema de segurança identificado

As regras atuais em `firestore.rules` permitem leitura integral do documento `users/{uid}` sempre que `visibility == 'public'` (ou quando `visibility` está ausente). Como o Firestore não oferece restrição de leitura por campo individual, a presença de `displayName` e `email` em `users/{uid}` expõe esses dados pessoais a qualquer cliente que consulte o perfil público. Ocultar esses campos apenas na camada de interface é insuficiente; a proteção precisa existir na arquitetura de armazenamento (separação em coleções independentes) e nas regras de segurança do banco de dados.

Adicionalmente, o fluxo atual de identificador público (`@handle`) é opcional (via `HandleBanner` e `/conta/perfil`) e limita o usuário a uma única redefinição controlada pelo booleano `hasRedefinedHandle`, o que não atende ao modelo em que o `@handle` passa a ser a identidade pública exclusiva e obrigatória com política de até duas alterações pessoais (`handleChangeCount`).

### Justificativa de escopo (43 arquivos)

Conforme `AGENTS.md` §Scope e `PROJECT_STANDARDS.md` §Scope, alterações que excedem 5 arquivos exigem listagem explícita e justificativa por responsabilidade:

1. **Regras de segurança e documentação de schema (3 arquivos):** `firestore.rules`, `firebase-blueprint.json`, `PROJECT_STANDARDS.md` — criação das regras independentes para `users_private/{uid}`, bloqueio de reintrodução de `displayName`/`email` em `users/{uid}`, validação de `handleChangeCount` e unicidade nas regras, e atualização documental do schema.
2. **Contratos de tipo, camada de dados e migração (8 arquivos):** `src/types/profile.ts`, `src/lib/privateProfile.ts`, `src/lib/profile.ts`, `src/lib/users.ts`, `src/lib/handle.ts`, `src/lib/badges.ts`, `src/lib/titles.ts`, `src/lib/collectibleLinks.ts` — separação entre perfil público e dados privados, substituição de `hasRedefinedHandle` por `handleChangeCount`, unicidade concorrente de `@handle`, associação por UID para buscas administrativas e rotina de migração controlada e idempotente.
3. **Autenticação, provisionamento e bloqueio de onboarding (5 arquivos):** `src/context/AuthContext.tsx`, `src/pages/ProfileSetup.tsx`, `src/App.tsx`, `src/components/NavBar.tsx`, `src/components/admin/RequireAdmin.tsx` — provisionamento idempotente para os cenários A/B/C/D, distinção de estados de inicialização (carregamento, pronto, erro com retry), obrigatoriedade de definição de `@handle` antes do uso normal, leitura privada no menu da conta e identificação administrativa sem depender de `profile.email`.
4. **Interfaces públicas (8 arquivos):** `src/components/onboarding/HandleBanner.tsx`, `src/components/profile/ProfileHeader.tsx`, `src/components/profile/ProfileView.tsx`, `src/components/members/MemberCard.tsx`, `src/hooks/useMembers.ts`, `src/components/forum/ThreadListItem.tsx`, `src/components/forum/ThreadView.tsx`, `src/components/forum/ForumView.tsx` — adoção exclusiva do `@handle` (ou identificador neutro na ausência dele) em perfis, diretório de membros, fórum, iniciais e `alt` de avatares.
5. **Configurações da conta e política de `@handle` (4 arquivos):** `src/components/account/HandleSettings.tsx`, `src/components/account/ConfirmHandleModal.tsx`, `src/components/account/ProfileEditPanel.tsx`, `src/hooks/useProfileDraft.ts` — adaptação à política de até duas alterações pessoais via `handleChangeCount` e segregação de dados privados.
6. **Painel administrativo (6 arquivos):** `src/hooks/useAdminUserDraft.ts`, `src/components/admin/UserSearch.tsx`, `src/pages/admin/AdminUsers.tsx`, `src/pages/admin/AdminUserDetail.tsx`, `src/pages/admin/AdminBadgeDetail.tsx`, `src/pages/admin/AdminTitleDetail.tsx` — leitura, busca e edição administrativa de `displayName` e `email` exclusivamente via `users_private/{uid}` associados pelo UID, gestão de `handleChangeCount` e preservação da edição administrativa de `@handle` sem consumir o limite pessoal.
7. **Suíte de testes automatizados afetados pelo novo contrato tipado (9 arquivos):** `src/components/account/__tests__/ProfileEditPanel.test.tsx`, `src/components/members/__tests__/MemberCard.test.tsx`, `src/components/members/__tests__/MemberList.test.tsx`, `src/components/profile/__tests__/ProfileHeader.test.tsx`, `src/components/profile/__tests__/ProfileSidebar.test.tsx`, `src/hooks/__tests__/useMembers.test.ts`, `src/hooks/__tests__/useProfileDraft.test.ts`, `src/lib/__tests__/backfillPrimaryGroupId.test.ts`, `src/lib/__tests__/forumPermissions.test.ts` — atualização dos testes existentes ao contrato sem `displayName`/`email` em `UserProfile` e cobertura dos novos fluxos.

### Ressalvas explícitas de plataforma e convenções

1. **Arquivos de plataforma (`firestore.rules`, `firebase-blueprint.json`, `PROJECT_STANDARDS.md`):** o `AGENTS.md` §Non-negotiable mantém esses arquivos intocados por padrão. Esta spec declara uma **exceção documentada** indispensável porque a proteção real contra exposição de `displayName` e `email` e a imposição do limite `handleChangeCount` dependem diretamente de regras no Firestore, acompanhadas da atualização documental do schema.
2. **Nome da coleção privada (`users_private/{uid}`):** o `PROJECT_STANDARDS.md` §Firebase define coleções em inglês plural/camelCase. Por decisão explícita desta especificação, adota-se o caminho `users_private/{uid}` como exceção documentada para manter separação inequívoca e imediata em relação a `users/{uid}` nas regras e ferramentas de migração.

## Objetivo

Impedir a exposição pública de dados pessoais provenientes da conta Google (`displayName` e `email`) no MiningPoint por meio da separação em duas coleções independentes no Firestore (`users/{uid}` e `users_private/{uid}`) protegidas por regras de segurança, estabelecendo o `@handle` como identidade pública exclusiva e obrigatória (com política de até duas alterações pessoais) e preservando autenticação, relacionamentos e funcionalidades administrativas existentes.

## Requisitos

Progresso: `[0/11]`

- [ ] **R-01** — Separação da arquitetura de dados entre `users/{uid}` (público) e `users_private/{uid}` (privado) e atualização do contrato tipado.
      **Critério:**
      - `users/{uid}` preserva os campos públicos e estruturais existentes (`uid`, `handle`, `shortId`, `photoURL`, `bannerUrl`, `bio`, `visibility`, `primaryGroupId`, `secondaryGroupIds`, `isStaff`, `effectivePermissions`, `featuredTitleId`, `featuredBadges`, `featuredBadgesMode`, `attributes`, `isBanned`, `bannedAt`, `bannedBy`, `createdAt`), substitui `hasRedefinedHandle` por `handleChangeCount` (`number`, padrão `0`) e não contém `displayName` nem `email`.
      - `users_private/{uid}` armazena os dados pessoais mínimos `displayName` (nome obtido inicialmente da conta Google, sujeito à edição administrativa) e `email` (e-mail da conta autenticada), utilizando exatamente o mesmo UID do documento público sem criar identificador alternativo nem alterar UIDs ou relacionamentos de publicações, comentários, grupos, conquistas e títulos.
      - `src/types/profile.ts` e o módulo cliente `src/lib/privateProfile.ts` refletem essa separação de forma tipada.

- [ ] **R-02** — Regras de segurança independentes no Firestore (`firestore.rules`) e atualização documental do schema (`firebase-blueprint.json`, `PROJECT_STANDARDS.md`).
      **Critério:**
      - A visibilidade pública de `users/{uid}` nunca concede acesso a `users_private/{uid}`.
      - `users_private/{uid}` permite leitura exclusivamente ao proprietário (`isOwner(userId)`) e a administradores com permissão `manageUsers`, escrita/atualização restrita aos campos autorizados conforme permissão (criação pelo proprietário não banido no provisionamento, edição administrativa de `displayName` e demais operações autorizadas por `manageUsers`) e exclusão por `manageUsers`; acessos não autenticados e de terceiros são negados.
      - `users/{uid}` preserva as regras de visibilidade, banimento (`!isBannedUser`) e proteção contra escalação de privilégios, bloqueia expressamente a introdução ou reintrodução de `email` ou `displayName` em criação e atualização, e impõe a regra de `handleChangeCount` nas gravações do proprietário (definição inicial mantém `0`, cada alteração pessoal incrementa exatamente em `+1` até o máximo de `2`, terceira alteração e decremento/reset pelo proprietário são rejeitados).
      - A autorização administrativa permanece baseada em mecanismos confiáveis (`request.auth.token.email`, `effectivePermissions`, `isStaff`), sem utilizar `users_private` nem valores livres do cliente como fonte de privilégio.
      - `firebase-blueprint.json` e `PROJECT_STANDARDS.md` documentam a nova estrutura das duas coleções e o campo `handleChangeCount`.

- [ ] **R-03** — Provisionamento idempotente e tratamento dos quatro cenários de inicialização em `src/context/AuthContext.tsx`.
      **Critério:**
      - Integrado ao observador `onAuthStateChanged`, o provisionamento verifica de forma independente a existência de `users/{uid}` e `users_private/{uid}`, distinguindo explicitamente ausência de documento de falha de leitura.
      - Trata corretamente os quatro cenários:
        1. **Cenário A (ambos existem):** carrega e preserva os dados existentes sem sobrescrever informações válidas nem desfazer edições administrativas de `displayName`.
        2. **Cenário B (ambos ausentes):** cria `users/{uid}` (sem `displayName`/`email`, `photoURL` do Firebase Authentication, `handle: null`, `handleChangeCount: 0`) e `users_private/{uid}` (`displayName` e `email` do Firebase Authentication), vinculados pelo mesmo UID.
        3. **Cenário C (apenas `users/{uid}` existe):** verifica dados pessoais legados no documento público, transfere-os para `users_private/{uid}` antes de removê-los de `users/{uid}` (ou recorre ao Firebase Authentication caso não haja dados recuperáveis) e preserva as demais informações públicas.
        4. **Cenário D (apenas `users_private/{uid}` existe):** preserva os dados privados e reconstrói `users/{uid}` sem inventar nem atribuir automaticamente um `handle`.
      - É idempotente (novas tentativas não duplicam documentos, não sobrescrevem dados válidos e não causam perda de dados), utiliza transações/operações em lote quando apropriado sem substituir as regras do Firestore, e não sobrescreve continuamente os dados privados a cada acesso.

- [ ] **R-04** — Estados de acesso, tratamento de falhas de inicialização e proteção contra acesso incompleto (`src/context/AuthContext.tsx`, `src/App.tsx`).
      **Critério:**
      - A aplicação distingue explicitamente carregamento, inicialização concluída e falha de inicialização; enquanto a inicialização estiver em andamento ou em erro, funcionalidades dependentes do perfil permanecem bloqueadas.
      - Falhas de comunicação, leitura, gravação ou provisionamento nunca são interpretadas como ausência de cadastro ou ausência de `handle`; nessas situações, a sessão autenticada é preservada, o usuário recebe aviso claro em português de que a inicialização não foi concluída e dispõe de ação para tentar novamente, sem substituição de dados por valores presumidos.
      - A exigência de inicialização concluída e `@handle` válido é aplicada de forma consistente a todas as rotas autenticadas e operações dependentes de identidade pública, impedindo contorno por acesso direto a URL ou fora da interface.

- [ ] **R-05** — Definição obrigatória de `@handle` para novos usuários e usuários existentes sem identificador válido (`src/pages/ProfileSetup.tsx`, `src/lib/handle.ts`, `src/lib/users.ts`, `src/App.tsx`).
      **Critério:**
      - Após autenticação pelo Google e conclusão da inicialização, qualquer usuário (novo ou pré-existente) sem `handle` válido é direcionado obrigatoriamente à etapa de definição do identificador público antes de utilizar normalmente a plataforma; usuários que já possuem `handle` válido mantêm seus identificadores e não passam por essa etapa.
      - Preserva integralmente `validateHandle()` em `src/lib/handle.ts` (3 a 20 caracteres, apenas letras minúsculas, números e `_`, primeiro caractere não pode ser número ou `_`, sem caracteres especiais, bloqueio de identificadores reservados e normalização para minúsculas) e `checkHandleUniqueness()` em `src/lib/users.ts` considerando `handle` e `shortId`.
      - A definição inicial registra `handle` em `users/{uid}`, inicializa `handleChangeCount` em `0` (sem incrementar o contador) e não modifica `users_private/{uid}`.

- [ ] **R-06** — Política de até duas alterações pessoais de `@handle`, controle de concorrência e alteração administrativa (`src/lib/users.ts`, `src/components/account/HandleSettings.tsx`, `src/components/account/ConfirmHandleModal.tsx`, `src/hooks/useProfileDraft.ts`, `src/pages/admin/AdminUserDetail.tsx`).
      **Critério:**
      - `handleChangeCount` substitui `hasRedefinedHandle` com semântica estrita: `0` (nenhuma alteração pessoal), `1` (uma alteração pessoal), `2` (limite pessoal atingido). O estado persiste no Firestore e não é reiniciado por logout, novo login ou troca de dispositivo.
      - Após a definição inicial, o usuário pode realizar exatamente duas alterações pessoais (validando formato, identificadores reservados e disponibilidade), ficando bloqueado após atingir `handleChangeCount === 2`, tanto na interface quanto nas regras do Firestore.
      - A verificação de disponibilidade e a gravação impedem que dois usuários obtenham simultaneamente o mesmo `handle` em operações concorrentes, respeitando as regras de segurança do Firestore.
      - Falhas de validação, indisponibilidade ou gravação exibem feedback adequado em português, preservam o `handle` vigente e não incrementam `handleChangeCount`.
      - Administradores com permissão `manageUsers` podem alterar o `handle` de qualquer usuário independentemente de `handleChangeCount`, respeitando formato, unicidade e reservados, sem incrementar `handleChangeCount`.

- [ ] **R-07** — Uso exclusivo de `@handle` como identidade pública nas interfaces públicas (perfis, membros e fórum).
      **Critério:**
      - Cabeçalho de perfil (`ProfileHeader.tsx`), visualização de perfil (`ProfileView.tsx`), listagem e cards de membros (`MemberCard.tsx`, `useMembers.ts`), tópicos, comentários, participantes e denúncias do fórum (`ThreadListItem.tsx`, `ThreadView.tsx`, `ForumView.tsx`) identificam usuários exclusivamente no formato `@handle`.
      - `displayName` e `email` nunca aparecem como rótulo principal, secundário, fallback, iniciais ou texto alternativo (`alt`) de avatar em superfícies públicas.
      - Na ausência ou invalidade do `handle`, exibe-se um identificador neutro em português enquanto a definição obrigatória não é concluída.
      - A busca e a ordenação pública de membros (`useMembers.ts`, `listUsers` com `onlyPublic`) deixam de depender de `displayName` e operam apenas sobre campos públicos.
      - `photoURL` continua usando a URL fornecida pelo Firebase Authentication/Google e todos os registros existentes (tópicos, comentários, denúncias, grupos, conquistas e títulos) permanecem vinculados aos mesmos UIDs sem recriação.

- [ ] **R-08** — Menu da conta e identificação administrativa desacoplados de dados pessoais no documento público (`src/components/NavBar.tsx`, `src/components/admin/RequireAdmin.tsx`, `src/components/account/ProfileEditPanel.tsx`, `src/lib/profile.ts`).
      **Critério:**
      - A interface privada da própria conta (menu de conta em `NavBar.tsx` e configurações pessoais) pode exibir informações pessoais carregadas de `users_private/{uid}`, respeitando permissões e sem jamais recuperar dados pessoais a partir de `users/{uid}` em caso de falha de leitura privada.
      - Nenhuma funcionalidade de edição de `displayName` é exposta a usuários comuns.
      - Os mecanismos que reconhecem a conta proprietária/administrativa deixam de depender de `profile.email` em `users/{uid}`, baseando-se no Firebase Authentication confiável e nas permissões derivadas (`isStaff`, `effectivePermissions`).

- [ ] **R-09** — Adaptação do painel administrativo, busca privada e edição administrativa de `displayName` (`src/pages/admin/AdminUsers.tsx`, `src/pages/admin/AdminUserDetail.tsx`, `src/components/admin/UserSearch.tsx`, `src/pages/admin/AdminBadgeDetail.tsx`, `src/pages/admin/AdminTitleDetail.tsx`, `src/hooks/useAdminUserDraft.ts`, `src/lib/users.ts`, `src/lib/badges.ts`, `src/lib/titles.ts`, `src/lib/collectibleLinks.ts`).
      **Critério:**
      - Listagens, detalhes e buscas administrativas por `displayName` e `email` leem da coleção `users_private/{uid}` associada a `users/{uid}` pelo UID, preservando paginação, filtros e demais comportamentos compatíveis.
      - Administradores com `manageUsers` mantêm a edição de `displayName`, gravando exclusivamente em `users_private/{uid}`, sem modificar o nome da conta Google nem os dados do Firebase Authentication, e sem que logins posteriores desfaçam a edição administrativa.
      - `AdminUserDetail.tsx` exibe e gerencia `handleChangeCount` (0–2) em substituição a `hasRedefinedHandle`.
      - A exclusão administrativa de conta (`deleteUser`) remove `users/{uid}`, `users_private/{uid}` e os `userCollectibles` associados.

- [ ] **R-10** — Migração controlada, idempotente e rastreável dos usuários existentes (`src/lib/privateProfile.ts`, `src/lib/users.ts`).
      **Critério:**
      - Rotina de migração abrangendo os registros existentes (sem depender exclusivamente do próximo acesso individual), executando a sequência controlada: (1) inventariar documentos em `users`, (2) identificar registros com `displayName`/`email` legados, (3) verificar existência de `users_private/{uid}`, (4) transferir `displayName` e `email` para `users_private/{uid}` (e converter `hasRedefinedHandle` legado para `handleChangeCount`), (5) validar integridade da cópia privada, (6) remover campos pessoais de `users/{uid}` somente após confirmação da transferência e (7) produzir relatório rastreável para validação final.
      - Trata explicitamente as 6 situações de inconsistência:
        - Público completo e privado ausente → migrar dados pessoais;
        - Ambos existem e coincidem → validar e preservar;
        - Ambos existem com divergências → registrar conflito sem sobrescrita automática;
        - Público sem dados pessoais → recuperar de fonte confiável quando possível;
        - Privado incompleto → preservar existentes e registrar ausências;
        - Público inexistente → não criar automaticamente sem investigar referências.
      - Não sobrescreve automaticamente dados persistidos com valores atuais do Google, preserva UIDs, relacionamentos e `@handle`s válidos existentes, direciona usuários sem `handle` válido à definição obrigatória no próximo acesso e é repetível/idempotente sem duplicação ou perda de dados.

- [ ] **R-11** — Cobertura de testes funcionais, de segurança, de regras e conformidade de build/lint.
      **Critério:**
      - Testes cobrem: proteção de dados pessoais e regras do Firestore (acesso anônimo, terceiros em `users_private`, proprietário, administrador com `manageUsers`, usuário sem permissão, bloqueio de `email`/`displayName` em `users`, limite de `handleChangeCount` e edição admin sem alterar conta Google); provisionamento (cenários A/B/C/D, idempotência e recuperação de falhas); migração (integridade pré-remoção, detecção de conflitos sem sobrescrita, repetibilidade); fluxo de `@handle` (definição obrigatória, formato/reservados, unicidade concorrente, 2 alterações pessoais, rejeição da 3ª, falha sem consumo de cota, alteração admin sem incremento); compatibilidade de interfaces públicas, conta e admin; estados de acesso e bloqueio de rotas diretas.
      - `npm run check` e `npm test` passam integralmente sem erros de TypeScript, sem infrações das regras `design-tokens/*` e sem regressões nos testes existentes.

## Restrições

- **Proteção no banco de dados:** ocultar `displayName` e `email` apenas na UI não atende à spec; a restrição deve estar efetiva na estrutura das coleções e em `firestore.rules`.
- **Coordenação de transição:** a remoção de campos pessoais de `users/{uid}` só pode ocorrer após verificação da integridade da cópia em `users_private/{uid}`, sem janela em que dados pessoais permaneçam expostos após a conclusão da separação.
- **Autenticação Google-only:** preservar integralmente o provedor Google no Firebase Authentication; não adicionar e-mail/senha, magic link ou acesso anônimo.
- **Preservação de `photoURL`:** manter o mecanismo atual de obtenção de `photoURL` a partir do Firebase Authentication/Google sem alterar hospedagem, upload ou validação de imagens.
- **Integridade de UIDs e relacionamentos:** não criar identificadores alternativos para vincular `users` e `users_private` nem alterar UIDs ou referências em fóruns, comentários, grupos, conquistas e títulos.
- **Admin SDK (quando aplicável):** operações via Admin SDK ignoram `firestore.rules` e, caso utilizadas em fluxos administrativos ou migração, devem implementar suas próprias verificações explícitas de autorização; operações pelo SDK cliente devem respeitar integralmente `firestore.rules`.
- **Sem fallback inseguro:** falhas de leitura em `users_private/{uid}` nunca podem recorrer a campos pessoais em `users/{uid}` nem presumir valores para liberar funcionalidades protegidas.
- **Design tokens e idioma (`PROJECT_STANDARDS.md`):** usar apenas tokens CSS `var(--token)` e utilitários de layout Tailwind (sem utilitários de cor Tailwind nem literais de cor); interface, rótulos, mensagens, `aria-label`, `alt` e `title` 100% em português; arquivos, identificadores, tipos e comentários em inglês.
- **Dados reais apenas:** nenhuma lista fixa de registros nem termos proibidos por `PROJECT_STANDARDS.md` §Content na interface ou código da aplicação.

## Fora de escopo

- Criação de um campo opcional para nome pessoal exibível publicamente.
- Funcionalidade para o usuário comum editar seu próprio `displayName`.
- Alteração do mecanismo de autenticação pelo Google.
- Alteração do mecanismo de armazenamento, hospedagem ou validação de imagens.
- Implementação de novo fluxo de upload de imagens ou alterações no mecanismo atual de obtenção da foto de perfil (`photoURL`).
- Modificações em funcionalidades da plataforma não relacionadas à proteção da identidade pessoal, separação de dados públicos/privados ou política de `@handle`.

## Testes

> Preenchido **após** a execução no AI Studio. Cole aqui, **verbatim**, o
> bloco retornado no formato definido em `_meta/AI-STUDIO-PROMPT.md`. Esta
> seção é **append-only**: não edite o conteúdo colado — se precisar
> corrigir, gere um novo relatório no AI Studio e substitua o bloco.

<!-- BEGIN AI STUDIO REPORT -->
<!-- Cole o bloco "## Testes da Spec — SPEC-0007 — Proteção da identidade pessoal e separação de dados públicos e privados" abaixo -->
<!-- END AI STUDIO REPORT -->

## Histórico de revisões

| Data | Autor | Mudança |
|---|---|---|
| 2026-12-02 | MaiconJh | Criação da spec |
