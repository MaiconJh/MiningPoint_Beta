---
id: SPEC-0007
spec: docs/specs/entries/SPEC-0007-protecao-identidade-dados-privados.md
verdict: APROVADO
status_at_review: em-leitura
reviewed_at: 2026-12-02T19:28:03Z
reviewer_version: 1.1.0
axes_executed: [A, B, C, D, E]
blocking_findings: 0
non_blocking_findings: 0
---

# Parecer de Review — SPEC-0007 — Proteção da identidade pessoal e separação de dados públicos e privados

## 1. Resumo
- **Veredito:** APROVADO
- **Spec:** SPEC-0007 — Proteção da identidade pessoal e separação de dados públicos e privados
- **Status no momento da revisão:** `em-leitura`
- **Eixos executados:** A, B, C, D, E
- **Achados bloqueantes:** 0
- **Achados não-bloqueantes:** 0
- **Limitação principal:** Revisão estática pré-implementação (3ª passagem, primeira em `em-leitura`, após aplicação das correções da `miningpoint-spec-fixer` e confirmação explícita do autor sobre os fallbacks). Não foram executados testes, lint, build nem emulador do Firestore; a validação em tempo de execução das regras de transição e endurecimento final permanece condicionada ao checklist manual de rollout em 3 etapas (`R-02` e `R-11`).

### Resolução das ressalvas do parecer anterior (`B-01` e `E-01`)
- **`B-01` (resolvido):** O autor confirmou explicitamente a entrega unificada em 49 arquivos (linhas 107–109), e a spec incorporou a ordem recomendada de implementação e revisão por camadas (linha 102) para mitigar o risco operacional do volume concentrado.
- **`E-01` (resolvido):** (1) Confirmado explicitamente o mapeamento legado `hasRedefinedHandle === true` → `handleChangeCount: 1` (linha 108) e a manutenção de `RequireAuth.tsx`, `Login.tsx`, `forumPermissions.ts` e `package.json` fora de `files:` (linha 110); (2) adicionado checklist objetivo de validação manual em ambiente Firebase real com três portões entre as Etapas 1, 2 e 3 do rollout em `R-02` (linhas 135–138) e vinculado em `R-11` (linha 231).

## 2. Eixo A — Estrutura
- **Estado:** CONFORME
- **Achados:** Nenhum achado bloqueante ou não-bloqueante. Frontmatter completo e coerente com `status: em-leitura` (`updated: 2026-12-02`, `reviewer: null`, `approved_at: null`, `implemented_at: null`, `commit: null`, `supersedes: null` justificado nas linhas 83–88), sincronizado com `docs/specs/INDEX.md` (`em-leitura`, `49` arquivos). `## Requisitos` mantém `Progresso: [0/11]` com critérios observáveis em `R-01`–`R-11`; `## Testes` permanece vazia com os marcadores canônicos preservados (linhas 258–267); `## Histórico de revisões` registra todas as passagens (linhas 269–276).

## 3. Eixo B — Escopo
- **Estado:** CONFORME
- **Achados:** Nenhum achado bloqueante ou não-bloqueante. Todos os 49 arquivos declarados em `files:` (linhas 16–65) correspondem aos arquivos referenciados nos requisitos `R-01`–`R-11` e estão justificados por responsabilidade em `### Justificativa de escopo (49 arquivos)` (linhas 90–100), com ordem de execução por camadas (linha 102) e confirmação explícita do autor pela entrega unificada (linha 109). `### Relação com specs anteriores` (linhas 83–88) preserva a integridade de `SPEC-0001` e `SPEC-0005`, e `## Fora de escopo` (linhas 248–256) delimita claramente o que não entra na entrega.

## 4. Eixo C — Normas duras
- **Estado:** CONFORME
- **Checks executados:** 15 de 15
- **Achados:**
  | ID | Check | Estado | Evidência | Regra |
  |---|---|---|---|---|
  | C-01 | Escopo >5 arquivos | CONFORME | `### Justificativa de escopo (49 arquivos)` (linhas 90–102) justifica os 49 arquivos de `files:` (linhas 16–65) com confirmação do autor (linha 109) | AGENTS.md §Scope |
  | C-02 | Arquivos não nomeados | CONFORME | Todos os arquivos alterados/criados em `R-01`–`R-11` constam em `files:`; `RequireAuth.tsx`, `Login.tsx`, `forumPermissions.ts` e `package.json` estão explicitamente preservados (linhas 110, 155, 244) | AGENTS.md §Scope |
  | C-03 | Termos proibidos | CONFORME | Nenhuma ocorrência de termos proibidos para UI ou dados; `## Restrições` (linha 246) reforça a regra | AGENTS.md §Non-negotiable / PROJECT_STANDARDS.md §Content |
  | C-04 | Strings em inglês | CONFORME | Mensagens de erro, estados vazios, `alt` e identificador neutro (`membro-<prefixo>` / `Membro`) especificados em português (linhas 156, 177, 185, 205, 245) | PROJECT_STANDARDS.md §Language |
  | C-05 | Utilitário de cor Tailwind | CONFORME | Nenhum utilitário de cor Tailwind proposto; `## Restrições` (linha 245) proíbe expressamente | PROJECT_STANDARDS.md §Styling |
  | C-06 | Cor literal sem exceção | CONFORME | Nenhuma cor literal proposta; `## Restrições` (linha 245) exige uso exclusivo de `var(--token)` | PROJECT_STANDARDS.md §Styling |
  | C-07 | Auth não-Google | CONFORME | `## Restrições` (linha 239) e `## Fora de escopo` (linha 252) preservam Google provider only | PROJECT_STANDARDS.md §Firebase |
  | C-08 | Coleção sem regra | CONFORME | `R-02` (linhas 127–140) define regras explícitas de read/write para `privateUsers/{uid}`, `userHandles/{handle}`, `users/{uid}` e escrita no fórum condicionada a `@handle` válido, com plano de rollout em 3 etapas e checklist manual | PROJECT_STANDARDS.md §Firebase / §Security rules |
  | C-09 | Nomenclatura de schema | CONFORME | Coleções novas em `camelCase` plural em inglês (`privateUsers`, `userHandles`) e campos em `camelCase` (`handleChangeCount`, `displayName`, `email`, `uid`, `createdAt`, `updatedAt`) (linhas 114, 120–125, 237) | PROJECT_STANDARDS.md §Firebase |
  | C-10 | Arquivo protegido | CONFORME | Exceção justificada para `firestore.rules`, `firebase-blueprint.json` e `PROJECT_STANDARDS.md` (linha 106); `package.json`, `vite.config.ts`, `eslint.config.js` e `metadata.json` intocados (linhas 110, 244) | AGENTS.md §Non-negotiable |
  | C-11 | Segredo no cliente | CONFORME | Nenhum segredo no cliente; autorização administrativa permanece em `request.auth.token.email` e permissões derivadas (`R-02` linha 139, `R-08` linha 195) | AGENTS.md §Non-negotiable |
  | C-12 | Derivação editada à mão | CONFORME | `isStaff` e `effectivePermissions` permanecem derivados de grupos com bloqueio contra escalação (`R-02` linha 132, `R-08` linha 195) | PROJECT_STANDARDS.md §Derivation |
  | C-13 | SVG sem sanitização | NÃO APLICÁVEL | A spec não cria nem altera fluxos de ícones SVG customizados | PROJECT_STANDARDS.md §Badges & Icons |
  | C-14 | Chip por variante | NÃO APLICÁVEL | A spec não altera `<Chip>` nem propõe classes CSS por variante | PROJECT_STANDARDS.md §Chip system |
  | C-15 | Motion fora de superfície | NÃO APLICÁVEL | A spec não introduz efeitos visuais da `Effect Stack` | PROJECT_STANDARDS.md §Effect Stack |

## 5. Eixo D — Coerência com codebase
- **Estado:** CONFORME
- **Arquivos lidos:** `firestore.rules`, `src/App.tsx`, `src/context/AuthContext.tsx`, `src/lib/users.ts`, `src/pages/admin/AdminConfig.tsx`, `docs/specs/entries/SPEC-0001-reintegrar-nick.md`, `docs/specs/entries/SPEC-0005-camadas-card-topico.md`, `docs/specs/INDEX.md`
- **Achados:** Nenhum achado bloqueante ou não-bloqueante. A arquitetura especificada é coerente com o codebase atual:
  - `firestore.rules` hoje expõe todo `users/{uid}` quando `visibility == 'public'` (ou ausente) e já ancora privilégio em `request.auth.token.email` + `effectivePermissions`, alinhando-se a `R-02`.
  - `src/context/AuthContext.tsx` contém o provisionamento legado com `displayName`/`email`/`hasRedefinedHandle` e o fallback sintético em memória para `isOwner` no `catch`, ambos endereçados diretamente por `R-03` e `R-04`.
  - `src/lib/users.ts` utiliza `orderBy('displayName', 'asc')`, busca por `displayName`/`email` e verificação TOCTOU (`getDocs` + `updateDoc`) em `setHandle`/`redefineHandle`, sendo substituídos de forma consistente por `orderBy('createdAt', 'desc')`, `userHandles/{handle}` transacional e `handleChangeCount` (`R-06`, `R-07`, `R-09`).
  - `src/pages/admin/AdminConfig.tsx` já implementa o padrão `canManageUsers` + barra de progresso + resumo de `backfillShortIds`/`backfillPrimaryGroupId`, aderente ao disparo da migração em `R-10`.
  - `src/App.tsx` centraliza as rotas autenticadas e `/admin/*`, viabilizando a matriz de rotas de `R-04` sem alterar `RequireAuth.tsx` ou `Login.tsx`.

## 6. Eixo E — Riscos e lacunas
- **Estado:** CONFORME
- **Achados:** Nenhum achado bloqueante ou não-bloqueante. Permissões (`manageUsers` vs `manageBadges`, `!isBannedUser`, exigência de `handle` válido no fórum), concorrência (`runTransaction` em `userHandles/{handle}`), falhas de inicialização (`initStatus: 'error'` com retry/logout sem fallback sintético), estados vazios em português, migração idempotente com tratamento das 6 inconsistências (`R-10`), execução incremental por camadas (`B-01`) e validação manual em runtime entre as Etapas 1, 2 e 3 do rollout (`R-02`/`R-11`) estão integralmente especificados.

## 7. Próximos passos
1. **Aprovação humana formal:** preencher `reviewer` e `approved_at` no frontmatter de `SPEC-0007`, transitar `status` de `em-leitura` para `aprovado` e atualizar `docs/specs/INDEX.md` (congelando o corpo da spec conforme `docs/specs/_meta/README.md`).
2. **Executar a implementação por camadas:** seguir a sequência registrada na linha 102 (camadas 1–2 → camada 3 → camadas 4–5 → camada 6 → camada 7) respeitando os 49 arquivos declarados em `files:`.
3. **Cumprir o rollout em 3 etapas com validação manual:** executar os portões do checklist de `R-02` no ambiente Firebase real entre as Etapas 1, 2 e 3 antes de ativar o endurecimento final de `firestore.rules`.

**Limite do parecer:** Esta revisão valida estaticamente a conformidade estrutural, de escopo, normativa (`PROJECT_STANDARDS.md` + `AGENTS.md`), de coerência arquitetural com o codebase atual e de cobertura de riscos da `SPEC-0007` em `em-leitura`; não audita implementação concluída e não executa testes, lint, build ou emulador do Firestore. Parecer `APROVADO` persistido em `docs/specs/reviews/SPEC-0007-review.md` por solicitação explícita do usuário (substituindo o parecer anterior da 2ª passagem).
