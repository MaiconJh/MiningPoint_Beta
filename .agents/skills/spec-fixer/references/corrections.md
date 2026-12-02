# Mapeamento Achado → Correção

Carregue este arquivo ao planejar as correções (Passo 3 da skill `spec-fixer`).

Cada tipo de achado classifica-se em **mecânico** (correção única que preserva o escopo pretendido) ou **fallback** (múltiplas opções válidas que alteram escopo). No fallback, escolha sempre a opção mais conservadora, documente a alternativa descartada e **trave a transição de status** até confirmação humana.

---

## Sumário

- [Eixo A — Estrutura (`A-01` a `A-03`)](#eixo-a--estrutura)
- [Eixo B — Escopo (`B-01` a `B-02`)](#eixo-b--escopo)
- [Eixo C — Normas duras (`C-03` a `C-15`)](#eixo-c--normas-duras)
- [Eixo D — Coerência com codebase (`D-01` a `D-02`)](#eixo-d--coerência-com-codebase)
- [Eixo E — Riscos e lacunas (`E-01` a `E-02`)](#eixo-e--riscos-e-lacunas)
- [Tabela-resumo](#tabela-resumo)

---

## Eixo A — Estrutura

### A-01 — Incongruência de ciclo de vida no frontmatter
- **Achado típico:** `status: rascunho` com `approved_at` ou `reviewer` preenchido.
- **Tipo:** mecânico.
- **Correção:** redefinir `approved_at: null` (e `reviewer: null`, se indevido).
- **Risco:** baixo.

### A-02 — Seção `## Testes` preenchida em spec não-implementado
- **Achado típico:** spec em `rascunho` ou `em-leitura` com blocos `T-NN` preenchidos.
- **Tipo:** mecânico.
- **Correção:** limpar o conteúdo entre `<!-- BEGIN AI STUDIO REPORT -->` e `<!-- END AI STUDIO REPORT -->`, mantendo os marcadores intactos.
- **Risco:** baixo.

### A-03 — Frontmatter incompleto
- **Achado típico:** falta campo obrigatório (`id`, `title`, `files`, etc.).
- **Tipo:** mecânico se derivável do corpo/template; caso contrário, fallback (perguntar ao usuário).
- **Correção:** adicionar o campo ausente com valor fiel ao template oficial.
- **Risco:** médio quando o valor não é óbvio.

---

## Eixo B — Escopo

### B-01 — Contradição de escopo (`R-xx` exige algo fora de `files:`)
- **Achado típico:** requisito exige alterar camada de dados ou arquivo listado fora de `files:`.
- **Tipo:** fallback.
- **Opções:** (A) mover o `R-xx` para `## Fora de escopo` (reduz escopo) vs. (B) adicionar arquivos a `files:` (aumenta escopo).
- **Escolha padrão:** **Opção A** (mais conservadora). Status travado até confirmação humana.

### B-02 — Escopo > 5 arquivos sem justificativa
- **Achado típico:** `files:` lista mais de 5 arquivos sem seção de justificativa.
- **Tipo:** mecânico se o parecer apontar arquivos redundantes a remover; caso contrário, fallback.
- **Correção:** remover arquivos redundantes ou adicionar seção explícita de aprovação de escopo listando todos os arquivos e o motivo.

---

## Eixo C — Normas duras

### C-03 — Termo proibido no corpo
- **Tipo:** mecânico.
- **Correção:** substituir termos proibidos (`mock`, `placeholder`, `em breve`, etc.) por comportamento real em português (ex.: estado vazio em português).

### C-04 — String visível em inglês
- **Tipo:** mecânico.
- **Correção:** traduzir textos visíveis (`label`, `aria-label`, `alt`, `title`) para português, mantendo identificadores de código em inglês.

### C-05 — Utilitário de cor Tailwind
- **Tipo:** mecânico.
- **Correção:** substituir utilitários de cor Tailwind por `var(--token)` correspondente de `PROJECT_STANDARDS.md`.

### C-06 — Cor literal sem `TOKEN-EXCEPTION`
- **Tipo:** mecânico.
- **Correção:** substituir por `var(--token)`, ou explicitar a necessidade de `TOKEN-EXCEPTION` justificada.

### C-07 — Auth não-Google
- **Tipo:** mecânico.
- **Correção:** remover qualquer menção a provedor não-Google e alinhar com autenticação Google exclusiva.

### C-08 — Coleção sem regra explícita
- **Tipo:** mecânico se o parecer especificar as regras; caso contrário, fallback.
- **Correção:** adicionar aos requisitos a exigência de regras explícitas de `read`/`write` e proteção contra usuários banidos.

### C-09 — Nomenclatura de schema
- **Tipo:** mecânico.
- **Correção:** ajustar coleção para plural em inglês minúsculo (ou `camelCase` composto) e campos para `camelCase`.

### C-10 — Arquivo protegido no escopo
- **Tipo:** mecânico se redundante; fallback se indispensável.
- **Correção:** remover arquivo protegido de `files:` quando desnecessário, ou documentar exceção explícita para aprovação humana.

### C-11 — Segredo no cliente
- **Tipo:** mecânico.
- **Correção:** remover qualquer menção a segredo em `VITE_*`, `import.meta.env`, `src/` ou UI, movendo para camada server-side ou fora de escopo.

### C-12 — `isStaff` / `effectivePermissions` editados à mão
- **Tipo:** mecânico.
- **Correção:** substituir por derivação automática a partir dos grupos do usuário.

### C-13 — SVG sem sanitização
- **Tipo:** mecânico.
- **Correção:** exigir validação obrigatória via `src/lib/svgSanitizer.ts`.

### C-14 — Chip por variante
- **Tipo:** mecânico.
- **Correção:** substituir classes CSS por variante pelo uso do componente único `<Chip>` com `chipStyle`.

### C-15 — Motion fora de superfície permitida
- **Tipo:** mecânico.
- **Correção:** restringir efeitos visuais a `<EffectSurface>`, chips ou banners, ou remover o efeito da especificação.

---

## Eixo D — Coerência com codebase

### D-01 — Dependência de comportamento inexistente no codebase
- **Tipo:** fallback.
- **Escolha padrão:** opção que preserva o escopo e respeita as proibições da spec, sem criar arquivos extras nem alterar módulos proibidos. Status travado até confirmação humana.

### D-02 — Arquivo redundante em `files:`
- **Tipo:** mecânico.
- **Correção:** remover o arquivo redundante de `files:` e ajustar referências associadas no corpo no mesmo ciclo de edição.

---

## Eixo E — Riscos e lacunas

### E-01 — Risco de dados fictícios por ausência da camada de dados
- **Tipo:** fallback.
- **Escolha padrão:** mover o requisito dependente para `## Fora de escopo` (evita violação de "Real data only"). Status travado até confirmação humana.

### E-02 — Concorrência ou comportamento de borda não especificado
- **Tipo:** fallback.
- **Escolha padrão:** abordagem mais simples que preserva o escopo atual (ex.: validação no envio em vez de novo listener em tempo real). Status travado até confirmação humana.

---

## Tabela-resumo

| ID | Tipo | Correção padrão | Trava status? |
|---|---|---|---|
| A-01 | mecânico | Zerar `approved_at` / `reviewer` | Não |
| A-02 | mecânico | Limpar `## Testes` mantendo marcadores | Não |
| A-03 | mecânico/fallback | Completar campo obrigatório | Depende |
| B-01 | fallback | Mover `R-xx` para `## Fora de escopo` | Sim |
| B-02 | mecânico/fallback | Remover excedente ou justificar escopo | Depende |
| C-03 | mecânico | Substituir termo proibido | Não |
| C-04 | mecânico | Traduzir string visível para PT-BR | Não |
| C-05 | mecânico | Substituir por `var(--token)` | Não |
| C-06 | mecânico | Substituir por token ou `TOKEN-EXCEPTION` | Não |
| C-07 | mecânico | Restringir a Google Auth | Não |
| C-08 | mecânico/fallback | Explicitar regras de segurança | Depende |
| C-09 | mecânico | Ajustar nomenclatura de schema | Não |
| C-10 | mecânico/fallback | Remover arquivo protegido ou justificar | Depende |
| C-11 | mecânico | Remover segredo do cliente | Não |
| C-12 | mecânico | Derivar dos grupos | Não |
| C-13 | mecânico | Exigir `svgSanitizer.ts` | Não |
| C-14 | mecânico | Usar componente único `<Chip>` | Não |
| C-15 | mecânico | Restringir superfície do efeito | Não |
| D-01 | fallback | Solução conservadora dentro do escopo | Sim |
| D-02 | mecânico | Remover arquivo redundante | Não |
| E-01 | fallback | Mover requisito para `## Fora de escopo` | Sim |
| E-02 | fallback | Opção simples dentro do escopo | Sim |
