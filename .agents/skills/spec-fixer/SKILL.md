---
name: spec-fixer
description: >
  Corrige uma spec em `docs/specs/entries/` aplicando exclusivamente os achados
  registrados em um parecer persistido em `docs/specs/reviews/SPEC-NNNN-review.md`
  (gerado por `spec-reviewer`). Aplica correções mecânicas de forma autônoma e
  usa escolha conservadora documentada quando houver opções que alteram escopo,
  sem jamais aprovar a spec. Ative quando o usuário pedir para "corrigir a spec",
  "aplicar correções do parecer", "resolver achados da review" ou "ajustar
  SPEC-NNNN conforme o parecer". NÃO use para criar specs (`spec-definition`),
  revisar specs (`spec-reviewer`), implementar código (`spec-implementation`) ou
  auditar entrega (`spec-verifier`).
license: Proprietary
metadata:
  author: MiningPoint
  version: "2.0.0"
  phase: definition
  tags: [spec, fix, review-resolution, governance, pre-implementation]
---

# Skill: spec-fixer

## 0. Propósito e Limites

Esta skill é o **corretor de spec** da Fase 01. Ela consome **exclusivamente** um parecer persistido em `docs/specs/reviews/SPEC-NNNN-review.md`, aplica as correções autorizadas na spec e prepara o documento para nova revisão ou avaliação humana.

**Contratos e referências obrigatórios:**
- `../_shared/project-intelligence.md` (fontes da verdade)
- `../_shared/spec-lifecycle-rules.md` (estados, imutabilidade e Gate Humano `SPEC Approval`)
- `references/corrections.md` (mapeamento achado → correção — carregar ao planejar as correções)

**Esta skill NUNCA:**
- Corrige uma spec sem parecer persistido em `docs/specs/reviews/SPEC-NNNN-review.md`.
- Inventa achados fora do parecer ou cria uma spec do zero.
- **Transita `status` para `aprovado` ou `negado`** (aprovação é gate humano exclusivo).
- Amplia escopo sem autorização explícita do usuário.
- Altera o parecer em `reviews/`, arquivos de código (`src/`), `PROJECT_STANDARDS.md` ou `AGENTS.md`.
- Roda testes, lê commits ou audita implementação.

---

## 1. Hard Gates e Autonomia

<HARD-GATE>
1. **Sem parecer, sem correção:** se `docs/specs/reviews/SPEC-NNNN-review.md` não existir, **pare** e oriente a execução da `spec-reviewer` primeiro.
2. **Sem aprovação automática:** `spec-fixer` **jamais** preenche `status: aprovado`, `approved_at` ou `reviewer` humano.
3. **Corpo congelado intocável:** se a spec já estiver em `aprovado`, `implementado`, `negado` ou `obsoleto`, **pare** (em `aprovado` com parecer `NÃO CONFORME`, escale ao humano para decidir revisão formal ou nova spec).
</HARD-GATE>

### Classificação dos Achados

- **Mecanicamente determinável:** correção única que preserva o escopo pretendido (ex.: `approved_at` em `rascunho` → `null`, string visível em inglês → português, substituição de cor Tailwind por `var(--token)`). A skill corrige de forma autônoma.
- **Fallback documentado (múltiplas opções que mudam escopo):** quando o parecer oferece caminhos mutuamente exclusivos:
  1. Se houver opção que **mantém ou reduz** o escopo, escolha a mais conservadora, registre a escolha e a alternativa descartada no relatório e **trave a transição de status** até o usuário confirmar.
  2. Se **todas** as opções ampliarem escopo, **pare** e pergunte ao usuário antes de editar.

---

## 2. Fluxo Operacional

1. **Validar parecer e estado da spec:**
   - Localizar `docs/specs/entries/SPEC-NNNN-*.md` e `docs/specs/reviews/SPEC-NNNN-review.md`.
   - Ler o frontmatter do parecer (`verdict`, `status_at_review`, `blocking_findings`).
   - Se o veredito for `APROVADO` ou `CONFORME`: encerrar (nada a corrigir).
   - Se a spec estiver em `implementado`: encerrar e redirecionar para `spec-verifier`.
   - Se a spec estiver em `aprovado`, `negado` ou `obsoleto`: encerrar e escalar ao humano conforme `../_shared/spec-lifecycle-rules.md`.
2. **Ler fontes da verdade e a spec integral:**
   - Ler `PROJECT_STANDARDS.md`, `AGENTS.md`, `docs/specs/_meta/README.md`, o parecer completo e a spec integral.
   - Confirmar que as linhas/seções citadas no parecer ainda correspondem à spec atual. Se a spec divergir materialmente do parecer, **pare** e pergunte antes de editar.
3. **Planejar correções:**
   - Carregar `references/corrections.md`.
   - Classificar cada achado em `mecânica` ou `fallback` e verificar se nenhuma correção viola `PROJECT_STANDARDS.md` ou `AGENTS.md`.
   - Se houver qualquer achado de `fallback` que exija decisão do usuário (todas as opções ampliam escopo), apresentar o plano e aguardar resposta antes de editar.
4. **Aplicar correções com segurança:**
   - Aplicar edições cirúrgicas apenas na spec-alvo, preservando a consistência entre frontmatter (`files:`) e corpo (`R-xx` / `Fora de escopo`).
   - Atualizar o campo `updated` no frontmatter e registrar a linha correspondente em `## Histórico de revisões` se pertinente.
   - Reler a spec modificada para confirmar que o resultado está íntegro e sem contradições internas.
5. **Decidir transição de status (respeitando o Gate Humano):**

| Status atual | Veredito do parecer | Transição permitida após correções |
|---|---|---|
| `rascunho` | `REPROVADO` | Permanecer em `rascunho` (recomendar novo passe de `spec-reviewer`) |
| `rascunho` | `COM RESSALVAS` | `em-leitura` **somente** se todos os achados forem mecânicos e resolvidos sem fallback pendente (atualizar `INDEX.md`) |
| `em-leitura` | `REPROVADO` | Permanecer em `em-leitura` (ou voltar para `rascunho` se o usuário autorizar) e reexecutar `spec-reviewer` |
| `em-leitura` | `COM RESSALVAS` | Permanecer em `em-leitura` — **nunca** promover para `aprovado`; orientar nova revisão ou aprovação humana |

6. **Emitir o relatório de correção** no formato da Seção 3 e recomendar o próximo passo (`spec-reviewer` para validar as correções ou confirmação humana de fallback).

---

## 3. Formato do Relatório de Correção

```markdown
# Relatório de Correção — SPEC-NNNN — <título>

## 1. Resumo
- **Parecer de origem:** `docs/specs/reviews/SPEC-NNNN-review.md`
- **Veredito do parecer:** [REPROVADO / COM RESSALVAS / INCONCLUSIVO]
- **Status antes:** [rascunho / em-leitura]
- **Status depois:** [rascunho / em-leitura / inalterado (aguardando confirmação)]
- **Achados corrigidos:** [n]
- **Achados com fallback documentado:** [n]
- **Achados não corrigidos:** [n]
- **Limitação principal:** [ou "Nenhuma relevante"]

## 2. Correções aplicadas
| ID | Achado | Tipo | Correção aplicada | Evidência | Resultado |
|---|---|---|---|---|---|
| A-01 | [descrição] | mecânica | [o que mudou] | [linha/seção] | APLICADO |

## 3. Escolhas de fallback documentado
| ID | Achado | Opções do parecer | Escolha | Alternativa descartada | Motivo |
|---|---|---|---|---|---|
| B-01 | [descrição] | [Opção A / Opção B] | [escolhida] | [descartada] | [mais conservadora] |

**Status travado:** [sim/não]

## 4. Achados não corrigidos
| ID | Achado | Motivo | Sugestão |
|---|---|---|---|
| D-01 | [descrição] | [motivo] | [próximo passo] |

## 5. Próximo passo
- [rodar `spec-reviewer` novamente / confirmar escolha de fallback / submeter para aprovação humana]
```

---

## 4. Checklist Antes de Emitir

- [ ] Parecer persistido em `docs/specs/reviews/SPEC-NNNN-review.md` existe e foi lido integralmente.
- [ ] Spec não está em `aprovado`, `implementado`, `negado` ou `obsoleto`.
- [ ] Cada achado classificado (`mecânica` vs `fallback`) com evidência confirmada na spec.
- [ ] Fallbacks registram escolha conservadora, alternativa descartada e travam transição de status.
- [ ] Status **não** foi transitado para `aprovado` em nenhuma hipótese.
- [ ] Parecer em `reviews/` e arquivos fora da spec (exceto `INDEX.md` se `rascunho → em-leitura`) permaneceram intactos.
- [ ] Spec relida após edição para confirmar integridade.
