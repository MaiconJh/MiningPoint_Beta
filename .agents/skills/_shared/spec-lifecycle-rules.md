# Capacidade Compartilhada: Regras de Ciclo de Vida e Governança de Specs

**Papel:** centralizar a máquina de estados, regras de imutabilidade, gate de aprovação humana, matriz de permissões de escrita e fluxo de retorno pós-auditoria.
**Consumidores:** todas as 5 skills (`spec-definition`, `spec-reviewer`, `spec-fixer`, `spec-implementation`, `spec-verifier`).
**Fonte autoritativa:** `docs/specs/_meta/README.md` e `AGENTS.md`. Se houver divergência entre este resumo e `docs/specs/_meta/README.md`, o manual oficial prevalece.

---

## Sumário

1. [Estados e Transições Permitidas](#1-estados-e-transições-permitidas)
2. [Gate Humano: SPEC Approval](#2-gate-humano-spec-approval)
3. [Regra de Imutabilidade](#3-regra-de-imutabilidade)
4. [Matriz de Permissões de Escrita por Skill](#4-matriz-de-permissões-de-escrita-por-skill)
5. [Disciplina de Escopo e Arquivos Protegidos](#5-disciplina-de-escopo-e-arquivos-protegidos)
6. [Fluxo de Retorno Pós-Auditoria](#6-fluxo-de-retorno-pós-auditoria)

---

## 1. Estados e Transições Permitidas

| Estado | Significado | Quem pode produzir este estado |
|---|---|---|
| `rascunho` | Em construção, ainda não submetida para revisão formal. | `spec-definition` (criação) ou humano / `spec-fixer` (retorno de `em-leitura` reprovada com autorização) |
| `em-leitura` | Pronta para revisão formal e decisão humana. | Humano ou `spec-fixer` (somente se todos os achados de `rascunho` forem mecânicos e resolvidos) |
| `aprovado` | Autorizada para implementação. **Corpo congelado.** | **Exclusivamente o humano** (Gate `SPEC Approval`) |
| `negado` | Rejeitada com motivo registrado no corpo. | **Exclusivamente o humano** |
| `implementado` | Todos os `R-xx` entregues, `## Testes` preenchida, `INDEX.md` atualizado. | `spec-implementation` (somente após cumprir todos os critérios de fechamento) ou humano |
| `obsoleto` | Superada por nova spec (`superseded_by` preenchido). | Humano ou `spec-definition` (ao criar spec substituta com autorização) |

```text
rascunho ──► em-leitura ──► [GATE HUMANO] ──► aprovado ──► implementado ──► obsoleto
                 │                                              │
                 └──► [GATE HUMANO] ──► negado                  └──► auditoria (spec-verifier)
```

---

## 2. Gate Humano: SPEC Approval

`SPEC Approval` **não é uma skill** — é um **gate obrigatório de governança**:

- **Nenhuma skill** pode transitar uma spec para `aprovado` ou `negado`.
- `spec-fixer` pode corrigir achados e preparar a spec para nova revisão (`rascunho → em-leitura`), mas **nunca** preenche `approved_at`, `reviewer` humano ou `status: aprovado`.
- `spec-implementation` possui um *Hard Gate* absoluto: se `status !== aprovado`, **para imediatamente** e informa o bloqueio.
- Em specs já aprovadas (`status: aprovado`), nenhuma skill pode editar contexto, objetivo, requisitos (`R-xx`), restrições ou fora de escopo.

---

## 3. Regra de Imutabilidade

A partir do momento em que a spec entra em `aprovado`:

1. **Corpo congelado:** Contexto, Objetivo, Requisitos, Restrições e Fora de escopo não sofrem edição silenciosa.
2. **Únicas mutações válidas durante a execução (`spec-implementation`):**
   - Marcar checkboxes `[x]` nos `R-xx` entregues e atualizar o contador `Progresso: [n/total]`.
   - Preencher a seção `## Testes` entre os marcadores `<!-- BEGIN AI STUDIO REPORT -->` e `<!-- END AI STUDIO REPORT -->` (append-only, conforme `_shared/evidence-contract.md`).
   - Atualizar metadados de fechamento no frontmatter (`status: implementado`, `implemented_at`, `updated`, `commit`).
3. **Alteração material após aprovação:** se a execução revelar que um requisito precisa mudar, **pare**, documente a divergência e submeta ao humano para:
   - registrar uma revisão formal no `## Histórico de revisões` com nova aprovação humana, **ou**
   - criar uma nova spec que supersede a anterior (`supersedes` / `superseded_by`).

---

## 4. Matriz de Permissões de Escrita por Skill

| Skill | Pode escrever em | Proibido escrever em |
|---|---|---|
| `spec-definition` | `docs/specs/entries/SPEC-NNNN-slug.md` (nova spec em `rascunho`) e `docs/specs/INDEX.md` | Código (`src/`), `reviews/`, `audits/`, specs existentes (exceto marcar `superseded_by` se autorizado) |
| `spec-reviewer` | **Apenas** `docs/specs/reviews/SPEC-NNNN-review.md` (quando veredito ≠ `APROVADO`/`CONFORME`) | A própria SPEC, `INDEX.md`, código, `audits/` |
| `spec-fixer` | **Apenas** a SPEC-alvo em `docs/specs/entries/SPEC-NNNN-slug.md` (e `INDEX.md` se transitar `rascunho ↔ em-leitura`) | Parecer em `reviews/`, código, `PROJECT_STANDARDS.md`, `AGENTS.md`, `audits/` |
| `spec-implementation` | Arquivos listados em `files:`, checkboxes/frontmatter/`## Testes` da SPEC-alvo, `docs/specs/INDEX.md` | Arquivos fora de `files:`, corpo congelado da SPEC, arquivos protegidos (sem exceção explícita), `reviews/`, `audits/` |
| `spec-verifier` | **Apenas** `docs/specs/audits/SPEC-NNNN-YYYY-MM-DD.md` e campo `last_audit` no frontmatter da SPEC (quando autorizado a persistir o relatório) | Código (`src/`), corpo e seção `## Testes` da SPEC, `reviews/`, `INDEX.md` |

---

## 5. Disciplina de Escopo e Arquivos Protegidos

- **Contrato `files:`:** todo arquivo que será criado ou modificado precisa constar no frontmatter `files:`.
- **Limite de 5 arquivos:** specs com mais de 5 arquivos em `files:` exigem justificativa explícita de aprovação de escopo na própria spec e validação humana antes da implementação.
- **Arquivos protegidos (`AGENTS.md`):** `vite.config.ts`, `eslint.config.js`, `package.json`, `metadata.json`, `firestore.rules` e tokens de cor em `src/index.css` permanecem intocados salvo autorização explícita na spec aprovada.
- **Limites de loop:** o ciclo `spec-reviewer ↔ spec-fixer` tem teto de **2 passes**. Se ainda houver achado bloqueante após o segundo passe, escalar ao humano.

---

## 6. Fluxo de Retorno Pós-Auditoria

Quando `spec-verifier` conclui uma auditoria com resultado diferente de **Implementação confirmada**, o encerramento determina o próximo passo — a própria `spec-verifier` nunca executa a correção:

| Resultado da Auditoria | Causa identificada | Encaminhamento correto |
|---|---|---|
| `PARCIAL`, `NÃO ATENDIDO` ou `DIVERGENTE` | Código não cumpriu um `R-xx` já aprovado ou houve regressão | Voltar à `spec-implementation` com a lista de achados para corrigir dentro de `files:` e regenerar o bloco `T-NN` + nova auditoria |
| `DIVERGENTE` ou `INCONCLUSIVO` | O requisito na SPEC congelada estava ambíguo, inviável ou mudou de escopo | Abrir revisão formal ou iniciar nova SPEC via `spec-definition` (marcando a anterior como `obsoleto` quando aplicável) |
| `Cobertura de teste insuficiente` | Falta `T-NN` ou método de verificação | Completar testes na `spec-implementation` (sem fabricar relato) e reauditar |
| `Auditoria inconclusiva` | Limitação de acesso, diff truncado ou ambiente sem executor | Resolver o acesso/execução no ambiente e reexecutar `spec-verifier` |
