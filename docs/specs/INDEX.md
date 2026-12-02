# Índice de Specs

Total: 7 · rascunho: 0 · em-leitura: 0 · aprovado: 3 · negado: 0 · implementado: 4 · obsoleto: 0

| ID | Título | Status | Criada | Implementada | Commit | Arquivos |
|---|---|---|---|---|---|---|
| <a href="./entries/SPEC-0001-reintegrar-nick.md">SPEC-0001</a> | Reintegrar interface de @nick | implementado | 2026-10-14 | 2026-10-16 | 419c58a | 2 |
| <a href="./entries/SPEC-0002-foruns-configuraveis.md">SPEC-0002</a> | Módulo de fóruns configuráveis | aprovado | 2026-10-16 | — | — | 23 |
| <a href="./entries/SPEC-0003-redesign-forum-ui.md">SPEC-0003</a> | Redesign visual e de interação do fórum | aprovado | 2026-10-16 | — | — | 8 |
| <a href="./entries/SPEC-0004-edicao-post-forum-modal.md">SPEC-0004</a> | Edição de post no fórum com modal fixo, feedback responsável e transições suaves | implementado | 2026-10-19 | 2026-10-19 | — | 5 |
| <a href="./entries/SPEC-0005-camadas-card-topico.md">SPEC-0005</a> | Camadas de responsabilidade no card de tópico do fórum | implementado | 2026-10-19 | 2026-10-19 | — | 1 |
| <a href="./entries/SPEC-0006-icone-svg-global-foruns.md">SPEC-0006</a> | Ícone SVG individual por fórum | implementado | 2026-11-02 | 2026-11-02 | — | 9 |
| <a href="./entries/SPEC-0007-protecao-identidade-dados-privados.md">SPEC-0007</a> | Proteção da identidade pessoal e separação de dados públicos e privados | aprovado | 2026-12-02 | — | — | 49 |

> **Divergência atual de rastreabilidade:** `SPEC-0002` e `SPEC-0003` permanecem em `status: aprovado` no frontmatter apesar de já registrarem `implemented_at: 2026-10-17` e terem implementação ativa no código; pendente de reconciliação de status, `## Testes` e commit.

---

## Estrutura

- `entries/` — as specs, uma por arquivo.
- `reviews/` — pareceres pré-implementação gerados por `spec-reviewer`.
- `audits/` — relatórios pós-implementação gerados por `spec-verifier`.
- `_meta/` — README, template e prompt auxiliar do fluxo.

## Como ler esta tabela

- **Status:** um dos seis estados definidos em _meta/README.md.
- **Implementada:** data em que status virou implementado.
- **Commit:** SHA do commit que implementou a spec.
- **Arquivos:** quantidade de arquivos declarados no frontmatter (files).

Atualize esta tabela a cada transição de estado de uma spec.
