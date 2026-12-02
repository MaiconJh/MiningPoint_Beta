<div align="center">

# MiningPoint

**Comunidade de exploração subterrânea: materiais voláteis, expedições, eventos e uma economia própria em MP.**

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![Firebase](https://img.shields.io/badge/Firebase-Auth_%2B_Firestore_%2B_Storage-FFCA28?logo=firebase&logoColor=black)
![Status](https://img.shields.io/badge/status-beta-blue)

</div>

> Nas profundezas, cada descoberta abre novas possibilidades. Cada recurso guarda perguntas ainda sem resposta — e cada explorador decide até onde está disposto a ir.

MiningPoint é a plataforma web da comunidade de exploração subterrânea de mesmo nome. A aplicação reúne a identidade de cada membro (perfil público, `@nick`, insígnias e títulos), a governança da comunidade por grupos e permissões, e a base para fórum, eventos, loja e conteúdo editorial.

A interface é escrita em português (pt-BR); o código é escrito em inglês. Essa separação é uma regra do projeto, descrita em [PROJECT_STANDARDS.md](PROJECT_STANDARDS.md).

## Sumário

- [Status atual](#status-atual)
- [Stack](#stack)
- [Requisitos](#requisitos)
- [Como rodar](#como-rodar)
- [Variáveis de ambiente](#variáveis-de-ambiente)
- [Scripts](#scripts)
- [Estrutura de pastas](#estrutura-de-pastas)
- [Arquitetura](#arquitetura)
- [Rotas](#rotas)
- [Autenticação e perfil](#autenticação-e-perfil)
- [Grupos, permissões e banimento](#grupos-permissões-e-banimento)
- [Insígnias, títulos e ícones](#insígnias-títulos-e-ícones)
- [Modelo de dados](#modelo-de-dados)
- [Segurança](#segurança)
- [Tema e estilos](#tema-e-estilos)
- [Convenções de código](#convenções-de-código)
- [Limitações conhecidas](#limitações-conhecidas)
- [Licença](#licença)

## Status atual

O projeto está em beta: o núcleo de identidade, diretório de membros, página institucional, módulo completo de fórum configurável e os catálogos do painel administrativo estão funcionais, enquanto eventos, loja e algumas seções auxiliares do painel ainda são rotas reservadas.

| Área | Estado |
| --- | --- |
| Login com Google e provisionamento automático de perfil | Implementado |
| Perfil próprio e público, com abas, bio, avatar/banner (Firebase Storage), atributos e visibilidade | Implementado |
| `@nick` único, com validação, reserva de nomes, redefinição única e onboarding | Implementado |
| Grupos, permissões derivadas, cargo e banimento | Implementado |
| Insígnias, títulos, ícones SVG customizados e Effect Stack (`/admin`) | Implementado |
| Catálogos de colecionáveis: raridades, categorias, origens e coleções (`/admin`) | Implementado |
| Diretório de membros (`/membros`) com busca, filtros e ordenação | Implementado |
| Página institucional (`/sobre`) e Home (`/`) com contadores reais | Implementado |
| Fórum configurável (`/forum` e `/admin/forum`): tópicos, comentários, revisões, reações e denúncias | Implementado |
| Tema escuro (padrão) e claro | Implementado |
| Suíte de qualidade: ESLint + regras de design tokens + TypeScript + Vitest (22 arquivos, 154 testes) | Implementado |
| Páginas Eventos e Loja (`/eventos`, `/loja`) | Rota criada, conteúdo pendente |
| Admin: Visão geral, Conteúdo e Logs (`/admin/visao-geral`, `/admin/conteudo`, `/admin/logs`) | Rota criada, conteúdo pendente |
| Economia própria em MP, eventos e loja funcionais | Planejado |

## Stack

- **React 19** com **TypeScript 6** — aplicação de página única, sem framework de metadados.
- **Vite 8** — servidor de desenvolvimento e build; plugin `@tailwindcss/vite`.
- **Tailwind CSS 4** + `@tailwindcss/typography` — utilitários de layout e tipografia, complementados por CSS custom properties para cores.
- **React Router 7** — rotas públicas, de conta e do painel administrativo.
- **Framer Motion** (`framer-motion`) — transições de página e microinterações.
  > **Divergência atual no código:** `package.json` mantém tanto `framer-motion` quanto `motion`, embora `src/` importe apenas `framer-motion`.
- **Firebase 12** — Firebase Auth (provedor Google), Cloud Firestore como banco único e Firebase Storage para avatar e banner de perfil.
- **lucide-react**, **react-markdown** + **remark-gfm** e **@dnd-kit** — ícones curados, renderização de Markdown no fórum e reordenação drag-and-drop.
- **ESLint 10** (com regras customizadas em `eslint-rules/`) e **Vitest 5** + **Testing Library** — lint, enforcement de design tokens e testes automatizados.

Os pacotes `@google/genai`, `express` e `dotenv` estão declarados nas dependências, mas não são usados pelo código atual em `src/`: a aplicação é hoje totalmente cliente. `GEMINI_API_KEY` e `APP_URL` em [.env.example](.env.example) existem para uma futura camada de servidor, assim como o script `clean`, que remove o `server.js` gerado.

## Requisitos

- **Node.js** 20 ou superior (o projeto foi verificado em Node 24).
- Um gerenciador de pacotes. O repositório versiona `bun.lock`, então o **bun** é a referência; `npm` e `pnpm` também funcionam, mas ignoram esse lockfile.

## Como rodar

```bash
# 1. Instalar as dependências
bun install
# ou: npm install / pnpm install

# 2. Configurar o ambiente (opcional — veja a seção seguinte)
cp .env.example .env

# 3. Subir o servidor de desenvolvimento
bun run dev
```

O servidor sobe em `http://localhost:3000`, com bind em `0.0.0.0` (acessível pela rede local). Para gerar e conferir o build de produção:

```bash
bun run build     # gera dist/
bun run preview   # serve o dist/ localmente
bun run check     # ESLint (inclui regras de design tokens) + tsc --noEmit
bun run test      # suíte de testes Vitest
```

## Variáveis de ambiente

O arquivo [.env.example](.env.example) lista todas as chaves esperadas. As variáveis abaixo sobrescrevem os valores de [firebase-applet-config.json](firebase-applet-config.json), que serve como fallback versionado para o projeto Firebase atual.

| Variável | Descrição |
| --- | --- |
| `VITE_FIREBASE_API_KEY` | Chave web do projeto Firebase. |
| `VITE_FIREBASE_AUTH_DOMAIN` | Domínio de autenticação (`*.firebaseapp.com`). |
| `VITE_FIREBASE_PROJECT_ID` | Identificador do projeto Firebase. |
| `VITE_FIREBASE_STORAGE_BUCKET` | Bucket de armazenamento. |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Sender ID do projeto. |
| `VITE_FIREBASE_APP_ID` | App ID do aplicativo web. |
| `VITE_FIREBASE_FIRESTORE_DATABASE_ID` | Nome do banco Firestore nomeado usado pela aplicação. |
| `GEMINI_API_KEY` | Reservada para a futura camada de servidor (Gemini). Não usada hoje. |
| `APP_URL` | URL pública da aplicação. Reservada para a futura camada de servidor. |

A configuração do Firebase é pública por natureza — a proteção real dos dados vem de [firestore.rules](firestore.rules), não do sigilo dessas chaves. Nunca coloque segredos (chaves de serviço, tokens de Admin SDK) em variáveis `VITE_*`: tudo com esse prefixo é embutido no bundle do cliente.

## Scripts

| Script | Comando | O que faz |
| --- | --- | --- |
| `dev` | `vite --port=3000 --host=0.0.0.0` | Servidor de desenvolvimento com HMR. |
| `build` | `vite build` | Build de produção em `dist/`. |
| `preview` | `vite preview` | Serve o build de produção. |
| `lint` | `eslint .` | Lint do projeto e regras customizadas de design tokens (`design-tokens/*`). |
| `typecheck` | `tsc --noEmit` | Checagem de tipos em todo o projeto. |
| `check` | `npm run lint && npm run typecheck` | Verificação completa de lint + tipagem (obrigatória antes de concluir mudanças). |
| `test` | `vitest run` | Executa a suíte de testes automatizados (22 arquivos, 154 testes). |
| `test:watch` | `vitest` | Executa Vitest em modo interativo. |
| `clean` | `rm -rf dist server.js` | Remove artefatos de build (requer shell Unix, como Git Bash ou WSL). |

O HMR pode ser desligado definindo `DISABLE_HMR=true`, usado em ambientes automatizados para evitar recarregamentos durante edições ([vite.config.ts](vite.config.ts)).

## Estrutura de pastas

```
MiningPoint_Beta/
├── index.html                    # Shell HTML, meta tags pt-BR e tema inicial
├── vite.config.ts                # Plugins, alias @ e servidor de desenvolvimento
├── vitest.config.ts              # Configuração da suíte Vitest (jsdom)
├── eslint.config.js              # ESLint + plugin local de design tokens
├── eslint-rules/                 # Regras customizadas (no-raw-color-literals, no-tailwind-color-utilities)
├── tsconfig.json                 # Configuração TypeScript (noEmit)
├── firebase-applet-config.json   # Configuração pública do projeto Firebase (fallback)
├── firebase-blueprint.json       # Blueprint das entidades do Firestore
├── firestore.rules               # Regras de segurança do Firestore
├── metadata.json                 # Metadados do applet (nome, descrição, capacidades)
├── AGENTS.md                     # Regras operacionais de processo
├── PROJECT_STANDARDS.md          # Padrões obrigatórios de domínio — leia antes de alterar código
├── docs/specs/                   # Fluxo de specs (INDEX.md, entries/, reviews/, audits/, _meta/)
├── .agents/skills/               # Camada de skills orientada por SPEC e contratos em _shared/
└── src/
    ├── index.tsx                 # Bootstrap ativo do React (referenciado por index.html)
    ├── index.css                 # Tokens de cor, temas, tipografia do fórum e transições
    ├── styles/effects.css        # Efeitos GPU do Effect Stack (tilt, holo, aurora, ember, etc.)
    ├── App.tsx                   # Providers, rotas públicas e rotas do painel
    ├── components/               # Componentes de UI agrupados por domínio
    │   ├── account/              # Painel de conta (perfil, @nick, título, visibilidade)
    │   ├── admin/                # Formulários, editores de fórum, chips, efeitos e utilitários admin
    │   ├── chip/                 # Componente único <Chip> para grupos e títulos
    │   ├── effects/              # <EffectSurface> e <ParticleLayer>
    │   ├── forum/                # ForumIndex, ForumView, ThreadView, ThreadListItem, MarkdownBody
    │   ├── members/              # Diretório de membros (lista, cards, busca e filtros)
    │   ├── onboarding/           # Aviso de definição do @nick
    │   ├── profile/              # Cabeçalho, banner, abas, carrossel ordenável e visão de perfil
    │   └── skeleton/             # Estados de carregamento
    ├── context/                  # AuthContext, ThemeContext, ToastContext e ProfileDraftContext
    ├── data/                     # Navegação e registro curado de ícones Lucide
    ├── hooks/                    # Hooks de leitura e edição (perfil, fórum, membros, catálogos)
    ├── layouts/                  # AdminLayout (sidebar de 240px com drawer no mobile)
    ├── lib/                      # Regras de domínio, efeitos e acesso ao Firebase/Storage
    ├── pages/                    # Páginas públicas, de conta e de perfil
    │   └── admin/                # Páginas do painel administrativo
    └── types/                    # Tipos compartilhados do domínio
```

> **Divergência atual no código:** `src/main.tsx` também existe na pasta `src/` sem ser referenciado por `index.html`, coexistindo como arquivo órfão ao lado de `src/index.tsx`.

## Arquitetura

O fluxo de dados é unidirecional e em camadas, sempre no mesmo sentido:

```
pages/  →  components/  →  hooks/  →  lib/  →  Firebase
```

> **Divergência atual no código:** `src/pages/admin/AdminUserDetail.tsx` (`handleResetRedefinedFlag`) ainda chama `updateDoc(doc(db, 'users', uid), ...)` diretamente em vez de delegar a um helper em `src/lib/users.ts`.

- **`pages/`** — apenas composição de tela e roteamento. Cada página é uma rota declarada em [App.tsx](src/App.tsx).
- **`components/`** — blocos de interface reutilizáveis, agrupados pelo domínio a que servem, nunca pela tela que os usa.
- **`hooks/`** — estado de leitura e edição (`useProfile`, `useProfileDraft`, `useAdminUserDraft`, `useGroups`, `useBadges`, `useTitles`, `useRarities`, `useCatalogCategories`, `useOrigins`, `useCollections`, `useCustomIcons`, `useIconSearch`, `useGlobalForumIcon`, `useMembers`, `useForums`, `useForumThreads`).
- **`lib/`** — o coração do domínio. Concentra as operações de cada entidade no Firestore/Storage (`users.ts`, `groups.ts`, `badges.ts`, `titles.ts`, `icons.ts`, `profile.ts`, `storage.ts`, `collectibles.ts`, `collectibleLinks.ts`, `rarities.ts`, `catalogCategories.ts`, `origins.ts`, `collections.ts`, `forums.ts`, `forumThreads.ts`, `forumReactions.ts`, `forumReports.ts`), além de regras puras (`permissions.ts`, `forumPermissions.ts`, `handle.ts`, `shortId.ts`, `chipStyle.ts`, `svgSanitizer.ts`, `featuredBadges.ts`, `collectibleFilters.ts`, `effects/*`).
- **`context/`** — estado global de sessão e apresentação: `AuthContext` (usuário, perfil, login e logout), `ThemeContext` (tema claro/escuro), `ToastContext` (notificações) e `ProfileDraftContext`.
- **`types/`** — contratos de dados compartilhados entre camadas.

Três decisões estruturais merecem destaque:

1. **Perfil derivado, não duplicado.** `isStaff` e `effectivePermissions` nunca são editados à mão: são recalculados a partir dos grupos do usuário por `unionUserPermissions` e `deriveIsStaff` ([permissions.ts](src/lib/permissions.ts)).
   > **Divergência atual no código:** há um bypass hardcoded para o e-mail do proprietário em `firestore.rules` (`has`, `isStaffUser`), `src/context/AuthContext.tsx`, `src/lib/profile.ts`, `src/components/NavBar.tsx` e `src/components/admin/RequireAdmin.tsx`, concedendo privilégios administrativos independentemente da derivação de grupos.
2. **Leituras resilientes.** Nenhuma leitura lança exceção por campo ausente: `normalizeUserProfile` preenche os padrões documentados em [PROJECT_STANDARDS.md](PROJECT_STANDARDS.md).
3. **Componentização de identidade visual.** Grupos e títulos compartilham o mesmo componente `<Chip>` e o mesmo resolvedor de estilo ([chipStyle.ts](src/lib/chipStyle.ts)); não existem classes CSS por variante.

## Rotas

### Site

| Rota | Página | Acesso |
| --- | --- | --- |
| `/` | Home — pilares, lore dos materiais voláteis, contadores reais e chamadas para ação | Público |
| `/sobre` | Página institucional com lore dos materiais voláteis e pilares da comunidade | Público |
| `/eventos` | Eventos (rota criada, conteúdo pendente) | Público |
| `/membros` | Diretório de membros com busca, filtros por grupo/insígnia e ordenação | Público |
| `/forum`, `/forum/:forumSlug`, `/forum/:forumSlug/:threadId` | Índice de fóruns, lista de tópicos e visualização de tópico com comentários, revisões, reações e denúncias | Conforme permissão do fórum |
| `/loja` | Loja (rota criada, conteúdo pendente) | Público |
| `/entrar`, `/login` | Entrada com Google | Público |
| `/perfil` | Perfil próprio, com abas Feed, Sobre, Qualidades e Histórico | Autenticado |
| `/perfil/:slug` | Perfil público, resolvido por UID, `@nick` ou `shortId` | Público (respeita a visibilidade) |
| `*` | Página não encontrada | Público |

### Conta

| Rota | Conteúdo |
| --- | --- |
| `/conta` | Redireciona para `/conta/visao-geral` |
| `/conta/visao-geral` | Grupo, cargo, data de entrada e contagem de insígnias |
| `/conta/perfil` | `@nick`, imagens (avatar e banner), bio, título exibido, visibilidade e insígnias destacadas (`manual`/`auto`) |
| `/conta/preferencias` | Seletor de tema (Claro/Escuro) |

### Painel administrativo

Todas as rotas sob `/admin` são protegidas por `RequireAdmin`, que exige `effectivePermissions.accessPanel === true` (e usuário não banido).

| Rota | Conteúdo |
| --- | --- |
| `/admin` | Redireciona para `/admin/visao-geral` |
| `/admin/visao-geral` | Visão geral (conteúdo pendente) |
| `/admin/usuarios` | Busca e listagem de usuários |
| `/admin/usuarios/:uid` | Detalhe do usuário: grupos, atributos, `@nick`, banimento e exclusão |
| `/admin/grupos` | Grupos, prioridade, cor, `chipStyle` e permissões |
| `/admin/insignias` e `/admin/insignias/:badgeId` | Catálogo de insígnias e concessão/revogação por usuário |
| `/admin/icones` | Ícones SVG customizados, com sanitização |
| `/admin/titulos` e `/admin/titulos/:titleId` | Catálogo de títulos e concessão/revogação por usuário |
| `/admin/raridades` | Níveis de raridade e temas visuais (`EffectStack`) |
| `/admin/categorias`, `/admin/origens`, `/admin/colecoes` | Catálogos auxiliares de colecionáveis |
| `/admin/forum` | Criação, ordenação, ícones SVG, categorias, recursos e permissões de fóruns |
| `/admin/conteudo`, `/admin/logs` | Conteúdo pendente |
| `/admin/configuracao` | Manutenção: backfill de `shortId` e `primaryGroupId` |

## Autenticação e perfil

O login é exclusivamente via **Google**, por popup (`signInWithPopup`), sem e-mail/senha, magic link ou acesso anônimo. Toda a sessão vive no `AuthContext`.

No primeiro login, um documento é criado automaticamente em `users/{uid}` com `shortId` aleatório e único, `handle: null`, `primaryGroupId: 'visitante'`, `visibility: 'public'` e os atributos padrão zerados. Contas sem `handle` veem o aviso de onboarding para definir o `@nick`.

O `@nick` ([handle.ts](src/lib/handle.ts)) tem regras próprias: 3 a 20 caracteres, apenas minúsculas, números e `_`, não pode começar com número ou `_`, não pode colidir com nomes reservados do sistema (`admin`, `conta`, `perfil`, `eventos`, `loja` etc.) e deve ser único. O perfil público é acessível tanto pelo `@nick` quanto pelo `shortId`, então o link de um membro continua funcionando mesmo que ele altere o `@nick`.

A visibilidade do perfil é `public` ou `private`; perfis privados só são acessíveis ao próprio dono, a quem tem `manageUsers` e à staff.

## Grupos, permissões e banimento

Cada usuário tem um grupo primário (`primaryGroupId`, que define a cor e a insígnia exibidas) e grupos secundários opcionais. O conjunto de permissões é a **união** das permissões de todos os seus grupos.

Grupos semeados em [groups.ts](src/lib/groups.ts):

| Grupo | Prioridade | Staff | Permissões |
| --- | --- | --- | --- |
| `visitante` | 10 | Não | Padrão de novos usuários, sem acesso ao painel |
| `membro` | 40 | Não | Sem acesso ao painel |
| `vip` | 70 | Não | Sem acesso ao painel |
| `admin` | 100 | Sim | Todas as permissões |

As permissões administrativas são independentes entre si: `accessPanel`, `manageUsers`, `manageGroups`, `manageBadges`, `manageForum`, `manageContent` e `manageCatalogs`. O ícone de engrenagem no menu aparece apenas com `accessPanel` (ou staff/admin), mas cada ação no painel é verificada pela sua própria chave, tanto na interface quanto nas regras do Firestore.

Banimento:

- Um usuário banido **continua lendo** tudo o que lia antes.
- Um usuário banido **não escreve em lugar nenhum**, e um admin banido perde o acesso ao painel.
- Na edição do próprio perfil, o usuário só pode alterar bio, título exibido, visibilidade e insígnias destacadas; grupos, permissões, atributos e status de banimento exigem `manageUsers`.
- Excluir uma conta pelo painel remove o documento do usuário e seus vínculos em `userCollectibles`. A remoção da conta no Firebase Auth exige Admin SDK ou Cloud Functions e está fora do escopo do cliente.

## Insígnias, títulos e ícones

**Insígnias** são definidas em `badges/{badgeId}` e concedidas por vínculos em `userCollectibles/{userId_badge_badgeId}`. O membro escolhe até 4 insígnias destacadas em `/conta/perfil`, exibidas no carrossel do cabeçalho do perfil.

**Títulos** seguem o mesmo desenho, com `titles/{titleId}` e vínculos em `userCollectibles/{userId_title_titleId}`. O título exibido é renderizado acima do nome no cabeçalho do perfil, com a cor definida no próprio título.

**Ícones** vêm de duas origens: um registro curado de cerca de 300 ícones Lucide em 8 categorias (Geral, Comunidade, Exploração, Progresso, Itens, Conquistas, Tempo e Documentos) e ícones SVG customizados criados pela administração em `/admin/icones`. A referência aceita três formatos — `"shield"` (slug), `"lucide:shield"` (explícito) e `"custom:iconId"` (personalizado) — resolvidos centralizadamente, com fallback para o ícone `award`.

Todo SVG customizado passa pelo sanitizador em [svgSanitizer.ts](src/lib/svgSanitizer.ts): whitelist de tags e atributos, limite de 20 KB, 200 elementos e 4000 caracteres por atributo, com rejeição absoluta de `<script>`, `<foreignObject>`, `<iframe>`, manipuladores `on*`, atributos `style`, protocolos `javascript:` e `href` externos.

Grupos e títulos podem ainda carregar um `chipStyle` (cores, gradiente, brilho, shimmer, pulso). Quando ausente, aplica-se o estilo padrão. Efeitos de brilho e animação são permitidos **somente** em chips; no resto da interface a regra continua sendo sombras discretas, sem neon.

## Modelo de dados

Firestore é o único banco (sem Realtime Database) e usa um banco nomeado, indicado por `VITE_FIREBASE_FIRESTORE_DATABASE_ID`. Imagens de avatar e banner do perfil são armazenadas no **Firebase Storage** (`src/lib/storage.ts`).

| Coleção | Papel |
| --- | --- |
| `users/{uid}` | Perfil, grupos, permissões derivadas, atributos, visibilidade e banimento |
| `groups/{groupId}` | Grupos de autoridade, cor, prioridade, `chipStyle` e permissões |
| `badges/{badgeId}` | Definições de insígnias |
| `titles/{titleId}` | Definições de títulos |
| `icons/{iconId}` | Ícones SVG customizados, já sanitizados |
| `userCollectibles/{userId_kind_itemId}` | Vínculos de insígnias e títulos concedidos a usuários |
| `rarities/{rarityId}` | Níveis de raridade de colecionáveis (rótulo, cor, ordem, tema `EffectStack`) |
| `catalogCategories/{categoryId}` | Categorias temáticas de colecionáveis |
| `origins/{originId}` | Origens de obtenção (evento, conquista, lore, etc.) |
| `collections/{collectionId}` | Conjuntos temáticos de colecionáveis |
| `forums/{forumId}` | Fóruns configuráveis, categorias internas, ícone SVG, recursos e permissões |
| `threads/{threadId}` | Tópicos de fórum, com subcoleções `comments/{commentId}` e `revisions/{revisionId}` |
| `forumReactions/{userId_kind_itemId}` | Reações em tópicos e comentários |
| `forumReports/{reportId}` | Denúncias com `targetSnapshot` para auditoria de moderação |

Coleções usam substantivos em inglês, minúsculos e no plural (ou `camelCase` para nomes compostos), e os campos são `camelCase` em inglês. O esquema completo de cada documento, incluindo padrões de campos ausentes e regras de migração, está em [PROJECT_STANDARDS.md](PROJECT_STANDARDS.md); o resumo de entidades está em [firebase-blueprint.json](firebase-blueprint.json).

## Segurança

As regras de [firestore.rules](firestore.rules) partem de uma negação global (`allow read, write: if false`) e liberam apenas o necessário:

- **Leitura** — catálogos (`groups`, `badges`, `titles`, `icons`, `userCollectibles`, `rarities`, `catalogCategories`, `origins`, `collections`) e dados públicos do fórum (`forums`, `threads`, `comments`, `forumReactions`) são legíveis publicamente; `forumReports` exige `manageForum`; `users` é legível pelo próprio dono, por quem tem `manageUsers` e para perfis com `visibility: 'public'`.
  > **Divergência atual no código:** `firestore.rules` (`match /users/{userId}`) ainda permite leitura pública do documento completo de `users/{uid}` (incluindo `email`) para perfis com `visibility: 'public'`. A separação entre dados públicos e privados já está aprovada em `SPEC-0007`, pendente de implementação.
- **Escrita** — sempre condicionada à permissão correspondente, e todo usuário banido é bloqueado por `!isBannedUser(uid)`.
- **Autoedição** — o dono do perfil só altera campos de perfil, verificado por `onlyTouchesProfileFields()` *(ver nota de divergência em `PROJECT_STANDARDS.md` sobre denylist vs. allowlist)*.

Nenhuma coleção pode ficar com permissão padrão: leitura e escrita são sempre explícitas.

Como a aplicação usa um banco Firestore **nomeado**, confirme no console do Firebase que as regras estão publicadas no banco correto antes de qualquer implantação.

## Tema e estilos

Os tokens de cor ficam em [index.css](src/index.css), em `:root` para o tema escuro (padrão) e em `[data-theme="light"]` para o claro. As superfícies, textos, bordas, cores de marca e feedback são sempre consumidos por CSS custom properties — **nunca** por utilitários de cor do Tailwind (regra validada automaticamente por `eslint-rules/`).

O tema é aplicado no `<html>` por `data-theme`, persistido em `localStorage` sob a chave `mp.theme` e restaurado por um script inline em [index.html](index.html) para evitar o flash de tema incorreto no carregamento.

## Convenções de código

O documento [PROJECT_STANDARDS.md](PROJECT_STANDARDS.md) é a fonte da verdade de domínio e [AGENTS.md](AGENTS.md) rege o processo; ambos devem ser lidos antes de qualquer alteração. Em resumo:

- Código em inglês, interface em português. Nunca traduza um identificador nem escreva texto visível em inglês.
- Tailwind para layout e estrutura; CSS custom properties apenas para cores e temas.
- Uma página mostra conteúdo real ou não mostra nada — nada de textos que anunciam o que a página será.
- Antes de criar um componente, verifique se já existe um que resolva o problema. Não reformate arquivos vizinhos nem recrie arquivos que não foram pedidos.
- Alterações que tocam mais de 5 arquivos devem ter a lista completa apresentada antes de começar.

O alias `@` aponta para a raiz do projeto em [vite.config.ts](vite.config.ts) e [tsconfig.json](tsconfig.json), mas o padrão adotado no código é o uso de imports relativos.

## Limitações conhecidas

- A aplicação é totalmente cliente: não existe `server.js` no repositório, apesar das dependências de servidor declaradas (`express`, `dotenv`, `@google/genai`).
- A exclusão de conta remove apenas os dados do Firestore; a conta no Firebase Auth permanece.
- Páginas e seções marcadas como pendentes na tabela de [status atual](#status-atual) (`/eventos`, `/loja`, `/admin/visao-geral`, `/admin/conteudo`, `/admin/logs`) ainda possuem apenas estrutura mínima.
- A separação entre dados públicos e privados de usuário (`SPEC-0007`) está aprovada, mas ainda pendente de implementação.
- O script `clean` depende de `rm -rf` e não roda no `cmd`/PowerShell sem um shell Unix.

## Licença

Não há arquivo de licença no repositório. Todos os direitos são reservados aos autores do projeto até que uma licença seja definida.
