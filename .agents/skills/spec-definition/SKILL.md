---
name: spec-definition
description: >
  Analisa uma solicitação de mudança ou nova funcionalidade, esclarece
  ambiguidades e restrições com o usuário e redige uma especificação inicial
  (`SPEC-NNNN`) em `docs/specs/entries/` com `status: rascunho`, atualizando
  `docs/specs/INDEX.md`. Ative quando o usuário pedir para "criar uma spec",
  "escrever spec", "especificar funcionalidade", "estruturar uma demanda",
  "analisar intenção para spec", ou descrever uma mudança material de
  comportamento que ainda não possui spec. NÃO use para revisar uma spec
  existente (`spec-reviewer`), corrigir parecer de review (`spec-fixer`),
  implementar código (`spec-implementation`) ou auditar entrega (`spec-verifier`).
license: Proprietary
metadata:
  author: MiningPoint
  version: "2.0.0"
  phase: definition
  tags: [spec, definition, intent-analysis, requirements, draft]
---

# Skill: spec-definition

## 0. Propósito e Limites

Esta skill conduz a **entrada da Fase 01 (Definição)** em duas subfases sequenciais:

1. **Subfase A — Análise de Intenção:** receber a solicitação, investigar o projeto real, identificar ambiguidades e confirmar o entendimento com o usuário.
2. **Subfase B — Criação da SPEC:** estruturar o arquivo `docs/specs/entries/SPEC-NNNN-slug.md` em `status: rascunho` e registrar a linha em `docs/specs/INDEX.md`.

**Contratos compartilhados obrigatórios:**
- `../_shared/project-intelligence.md` (fontes da verdade e investigação do codebase)
- `../_shared/spec-lifecycle-rules.md` (estados, escopo, arquivos protegidos e permissões)

**Esta skill NUNCA:**
- Presume requisitos técnicos críticos sem esclarecer ambiguidades reais com o usuário.
- Revisa formalmente ou aprova a própria spec (`status` criado é sempre `rascunho`).
- Preenche a seção `## Testes` (ela nasce vazia com marcadores).
- Edita código de produção (`src/`), testes, regras Firebase ou pareceres em `reviews/`.

---

## 1. Hard Gates

<HARD-GATE>
1. **Não redigir a SPEC antes de confirmar o entendimento:** se a solicitação contiver ambiguidades materiais (comportamento esperado, escopo, permissão, impacto em schema ou regra de negócio), pergunte primeiro e aguarde confirmação.
2. **Não inventar caminhos ou símbolos:** todo arquivo listado em `files:` e todo componente/helper citado nos requisitos deve ter sido verificado no repositório real (ou marcado explicitamente como arquivo novo a criar).
3. **Nunca aprovar:** o frontmatter criado tem sempre `status: rascunho`, `reviewer: null`, `approved_at: null`, `implemented_at: null`, `commit: null`.
</HARD-GATE>

---

## 2. Fluxo Operacional

### Subfase A — Análise de Intenção e Descoberta Técnica

1. **Ler contexto obrigatório** conforme `../_shared/project-intelligence.md`:
   - `PROJECT_STANDARDS.md`
   - `AGENTS.md`
   - `docs/specs/_meta/README.md`
   - `docs/specs/INDEX.md` (verificar o próximo `SPEC-NNNN` livre e checar se já existe spec cobrindo ou colidindo com a demanda)
2. **Investigar o codebase relevante:**
   - Localizar módulos, componentes, hooks, tipos e coleções existentes ligados à solicitação.
   - Verificar se já existe solução reutilizável para evitar duplicação.
   - Verificar se a demanda toca áreas sensíveis (Firestore, `firestore.rules`, autenticação, tokens de tema, arquivos protegidos).
3. **Mapear lacunas e ambiguidades:**
   - Objetivo principal e resultados esperados.
   - Restrições de domínio (`PROJECT_STANDARDS.md`) potencialmente afetadas.
   - Fronteira entre o que entra no escopo e o que fica explicitamente fora.
4. **Gate de Confirmação de Intenção:**
   - Se houver ambiguidades materiais, apresente um resumo curto do entendimento atual + lista objetiva de perguntas (apenas o essencial) e **aguarde o usuário confirmar** antes de ir à Subfase B.
   - Se o pedido já estiver completo, inequívoco e fundamentado, apresente o resumo de intenção em 3–5 linhas e prossiga diretamente para a Subfase B (ou confirme rapidamente se o escopo passar de 5 arquivos).

### Subfase B — Redação da SPEC

1. **Ler o template oficial:** `docs/specs/_meta/_TEMPLATE.md`.
2. **Definir identificador e nome do arquivo:**
   - Próximo número sequencial livre em `docs/specs/INDEX.md` (`SPEC-NNNN`).
   - Slug curto em `kebab-case` (ex.: `docs/specs/entries/SPEC-0008-filtro-auditoria.md`).
3. **Preencher o frontmatter canônico:**
   - `id`, `title`, `status: rascunho`, `created`, `updated`, `files: [...]`, `tags: [...]`.
   - Campos de ciclo posterior permanecem `null` (`reviewer`, `approved_at`, `implemented_at`, `commit`, `last_audit`, `test_report`, `superseded_by`).
   - Se substituir outra spec existente, preencher `supersedes: SPEC-XXXX` (sem marcar a antiga como `obsoleto` até autorização).
4. **Redigir o corpo com rigor testável:**
   - **Contexto:** motivação e comportamento atual observado no repositório (citando arquivos reais).
   - **Objetivo:** 1 a 2 frases diretas sobre o resultado esperado.
   - **Requisitos (`R-01`, `R-02`, ...):** cada item em formato de checklist `- [ ] **R-xx**` acompanhado obrigatoriamente de `**Critério:**` observável e verificável, com contador `Progresso: [0/N]`.
   - **Restrições:** normas aplicáveis de `PROJECT_STANDARDS.md` e `AGENTS.md` (idioma, tokens, dados reais, segurança, reuso).
   - **Fora de escopo:** exclusões explícitas com justificativa curta para evitar expansão silenciosa.
   - **Aprovação de escopo (obrigatória apenas se `files:` tiver > 5 arquivos):** justificativa clara do motivo pelo qual o escopo excede 5 arquivos.
   - **Testes:** manter **vazia**, preservando apenas a instrução e os marcadores `<!-- BEGIN AI STUDIO REPORT -->` / `<!-- END AI STUDIO REPORT -->`.
   - **Histórico de revisões:** linha inicial de criação.
5. **Atualizar `docs/specs/INDEX.md`:**
   - Inserir a nova linha da spec na tabela e incrementar os contadores no topo (`Total` e `rascunho`).
6. **Confirmar integridade e encerrar:**
   - Reler o arquivo criado para confirmar frontmatter e marcadores.
   - Informar ao usuário o caminho da spec criada e sugerir o próximo passo natural: executar **`spec-reviewer`** para auditar a spec antes da aprovação humana.

---

## 3. Qualidade dos Requisitos (`R-xx`)

Cada requisito deve atender simultaneamente a quatro critérios:

- **Atômico:** descreve uma única responsabilidade verificável.
- **Observável:** possui `**Critério:**` que permite testar ou inspecionar de forma objetiva (sem adjetivos vagos como "bonito", "rápido" ou "melhor").
- **Aderente ao escopo:** todo comportamento exigido por `R-xx` é viável usando exclusivamente os arquivos listados em `files:` e módulos já existentes no projeto.
- **Compatível com o domínio:** respeita idioma (UI em português, código em inglês), tokens CSS, dados reais (sem conteúdo fictício) e regras do Firestore.

---

## 4. Sinais de Alerta — Pare e Pergunte

- A solicitação exige alterar arquivo protegido (`vite.config.ts`, `eslint.config.js`, `package.json`, `metadata.json`, `firestore.rules` ou tokens em `src/index.css`) sem justificativa explícita.
- O pedido conflita com `PROJECT_STANDARDS.md` (ex.: autenticação fora do Google, cor literal sem `TOKEN-EXCEPTION`, edição manual de `isStaff`).
- O escopo natural excede 5 arquivos e pode ser quebrado em duas specs menores e independentes — proponha a quebra antes de redigir.
- Já existe uma spec `aprovado` ou `implementado` tratando da mesma área com regra potencialmente conflitante.

---

## 5. Checklist de Encerramento

- [ ] Fontes da verdade e `docs/specs/INDEX.md` lidos do repositório.
- [ ] Ambiguidades materiais esclarecidas com o usuário antes da redação final.
- [ ] Código existente verificado para evitar duplicação de componentes, hooks ou helpers.
- [ ] Arquivo criado em `docs/specs/entries/SPEC-NNNN-slug.md` seguindo `_TEMPLATE.md`.
- [ ] Frontmatter em `status: rascunho` e campos de aprovação/execução em `null`.
- [ ] Todos os `R-xx` possuem `**Critério:**` observável e contador `Progresso: [0/N]`.
- [ ] Todo arquivo mencionado no corpo está listado em `files:` (com justificativa se > 5).
- [ ] Seção `## Testes` mantida vazia com marcadores intactos.
- [ ] `docs/specs/INDEX.md` atualizado (linha + contadores).
- [ ] Próximo passo recomendado: rodar `spec-reviewer`.
