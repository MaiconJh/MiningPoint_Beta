# Fluxo de rastreabilidade de specs

Este diretório contém as specs do MiningPoint. Toda mudança material de
comportamento é precedida por uma spec, revisada e rastreada até o commit
que a implementou.

## Estrutura

```text
docs/specs/
├── INDEX.md               ← registro central (único arquivo na raiz)
├── entries/               ← as specs, uma por arquivo
│   └── SPEC-NNNN-slug.md
├── reviews/               ← pareceres pré-implementação (`spec-reviewer`)
│   └── SPEC-NNNN-review.md
├── audits/                ← relatórios de auditoria pós-implementação (`spec-verifier`)
│   └── SPEC-NNNN-YYYY-MM-DD.md
└── _meta/                 ← infraestrutura do fluxo (não é spec)
    ├── README.md          ← este arquivo (o manual)
    ├── _TEMPLATE.md       ← template vazio para novas specs
    └── AI-STUDIO-PROMPT.md ← prompt auxiliar para captura do bloco T-NN
```

## Estados

| Estado | Significado |
|---|---|
| `rascunho` | Em construção, ainda não submetida. |
| `em-leitura` | Submetida para revisão. |
| `aprovado` | Aprovada, pronta para implementação. Corpo congelado. |
| `negado` | Rejeitada. Motivo registrado no corpo. |
| `implementado` | Código aplicado. Requer `commit` no frontmatter. |
| `obsoleto` | Superada por outra spec. Requer `superseded_by`. |

`
rascunho ──► em-leitura ──► aprovado ──► implementado
                 │                          │
                 └──► negado                └──► obsoleto
`

**Regra de imutabilidade:** a partir de `aprovado`, o corpo da spec não é
editado silenciosamente. Alterações materiais viram uma nova linha no
Histórico de revisões ou uma nova spec que supersede.

**Exceção — seção `## Testes`:** é **append-only**. Recebe, após a execução
no AI Studio, o bloco de relatório colado verbatim. O texto de contexto,
objetivo, requisitos, restrições e fora de escopo permanece congelado.

## Como criar uma spec

1. Copie `_meta/_TEMPLATE.md` para `entries/SPEC-NNNN-slug.md`, onde `NNNN` é
   o próximo número livre (ver `INDEX.md`) e `slug` é um identificador curto
   em kebab-case.
2. Preencha o frontmatter com `status: rascunho`.
3. Escreva contexto, objetivo, requisitos (R-xx), restrições e fora de escopo.
   Deixe a seção `## Testes` vazia — ela será preenchida após a execução.
4. Atualize `INDEX.md` com a nova linha.

## Como submeter para leitura

1. Troque `status` para `em-leitura` e atualize `updated`.
2. Abra um PR (ou avise o revisor).
3. O revisor preenche `reviewer` e `approved_at`, e troca o status para
   `aprovado` ou `negado`.

## Como implementar e coletar testes

1. Cole a spec no AI Studio.
2. **Antes** da spec, cole o prompt de `_meta/AI-STUDIO-PROMPT.md`. Ele
   instrui o modelo a devolver o relatório no formato aceito pelo fluxo.
3. Commite o resultado da implementação.
4. Cole o bloco `## Testes da Spec — ...` retornado pelo AI Studio na seção
   `## Testes` da spec, entre os marcadores `<!-- BEGIN AI STUDIO REPORT -->`
   e `<!-- END AI STUDIO REPORT -->`. **Não edite o conteúdo colado** — se
   precisar corrigir, gere um novo relatório no AI Studio.
5. Marque os requisitos entregues no checklist R-xx.
6. Atualize o contador no topo dos requisitos: `[5/8]`.
7. Preencha `commit`, `implemented_at` e troque `status` para `implementado`
   (só quando todos os R-xx estiverem marcados).
8. Atualize `INDEX.md`.

## Como auditar

A skill `spec-verifier` lê o frontmatter para localizar a spec, os arquivos
declarados e o commit-alvo. Também lê a seção `## Testes` como **evidência
relatada**, sem promover `passou` a `PASSOU` — a separação entre `RELATADO` e
`PASSOU` segue o contrato compartilhado em
`.agents/skills/_shared/evidence-contract.md`. Relatórios são gravados em
`audits/SPEC-NNNN-YYYY-MM-DD.md`, e o frontmatter da spec recebe o campo
`last_audit` apontando para o relatório mais recente.

## Convenções

- `id`: SPEC-NNNN, sequencial, nunca reutilizado.
- Uma spec por arquivo. Nunca acumule várias em um arquivo.
- O `INDEX.md` é atualizado a cada transição de estado.
- Código em inglês; corpo da spec em português (PROJECT_STANDARDS.md,
  seção Language).
- A seção `## Testes` é append-only e recebe o bloco verbatim do AI Studio.
  Edições manuais quebram a rastreabilidade.
- `test_report` no frontmatter é `null` por padrão. Só é preenchido se o
  relatório for externalizado (arquivo separado); no fluxo padrão, ele vive
  na própria spec.
- O prompt `_meta/AI-STUDIO-PROMPT.md` é a **fonte canônica** do formato de
  testes. Se o formato mudar, atualize o prompt **antes** do template e
  trate a mudança como nova revisão da spec.