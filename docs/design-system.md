# Sistema de Design — Caderno.

**Referência visual:** `Sem título.pdf` (12 telas)

## 1. Filosofia Visual

> "Base monocromática com seis papéis semânticos. Nenhuma cor aparece por enfeite."

O Caderno. utiliza dois contextos cromáticos intencionais:
- **Contexto Editorial / Entrada (Claro):** usado na Landing Page e no painel de formulário de Autenticação (`Entrar`, `Criar conta`), combinado com blocos de papel escuro texturizado.
- **Contexto de Trabalho / App (Escuro):** usado em todo o espaço autenticado (`Hoje`, `Chat IA`, `Agenda`, `Foco do Dia`, `Hábitos`, `Ideias`, `Metas`, `Biblioteca`), reduzindo fadiga visual e destacando apenas os 6 papéis semânticos.

## 2. Paleta Monocromática (Tokens Base)

### Modo Claro (Landing & Painel de Auth)
- `--surface-light-bg`: `#FFFFFF` (fundo principal)
- `--surface-light-subtle`: `#F6F6F5` (cards e prévia)
- `--surface-light-border`: `#E4E4E2` (linhas divisórias e inputs)
- `--text-light-primary`: `#111111` (títulos e texto principal)
- `--text-light-secondary`: `#5C5C5A` (subtítulos e metadados)

### Modo Escuro (App Autenticado & Hero Editorial)
- `--surface-dark-bg`: `#121212` (fundo principal do app)
- `--surface-dark-sidebar`: `#161616` (barra lateral esquerda)
- `--surface-dark-card`: `#1A1A1A` (superfície de cards)
- `--surface-dark-elevated`: `#222222` (hover, pills inativas, sub-cards)
- `--surface-dark-border`: `#2A2A2A` (bordas sutis 1px)
- `--text-dark-primary`: `#F5F5F5` (títulos e conteúdo principal)
- `--text-dark-secondary`: `#B5B5B2` (descrições, rótulos, datas)
- `--text-dark-muted`: `#979795` (itens concluídos / placeholders)

## 3. Os 6 Papéis Semânticos

| Papel | Cor | Token sugerido | Responsabilidade exclusiva |
|---|---|---|---|
| **Âmbar** | `#E89B54` (fundo `#241B14`) | `--role-focus` | **Foco do Dia:** prioridade ativa, cronômetro `25:00`, badge `Foco`. |
| **Azul** | `#5B8DEF` (fundo `#162033`) | `--role-work` | **Trabalho:** reuniões, entregas, prazos, tag `Trabalho`, tipo `Documento`, `Projeto`. |
| **Violeta** | `#9B7EDE` (fundo `#201A2E`) | `--role-personal` | **Pessoal:** rotina da casa, compromissos pessoais, tag `Pessoal`, tipo `Livro`, `Leitura`. |
| **Celeste** | `#67B7DC` (fundo `#15232B`) | `--role-habit` | **Hábitos:** constância diária, barras de progresso de hábitos, checkboxes celeste. |
| **Grafite** | `#7A7A78` | `--role-done` | **Concluído:** itens finalizados que recuam visualmente (texto atenuado/riscado). |
| **Carmesim** | `#D95B5B` | `--role-urgent` | **Urgente:** apenas alertas reais e prazos críticos (ex.: `Hoje`). |

## 4. Tipografia

- **Família principal:** Sans-serif geométrica/grotesca limpa (`Inter` / `Geist` via `next/font/google`) para títulos, corpo e UI.
- **Números tabulares (`tabular-nums`):** obrigatório em horários (`09:30`, `14:00`, `18:30`), cronômetro (`25:00`) e percentuais (`50%`, `60%`).
- **Hierarquia:**
  - Display Hero (`CADERNO.`): `clamp(3.5rem, 11vw, 9rem)`, peso 800, tracking `-0.04em`.
  - Título de página (`Bom dia, Marina.`, `Agenda`, `Hábitos`): `2rem–2.5rem`, peso 600–700, tracking `-0.02em`.
  - Título de card (`Foco do Dia`, `Progresso de hoje`): `1.25rem–1.5rem`, peso 600.
  - Micro-rótulos / Overlines (`SEXTA-FEIRA, 11 DE DEZEMBRO`, `COMPROMISSO`, `HORÁRIO`): `0.75rem`, uppercase, tracking `+0.06em`.

## 5. Componentes e Padrões de Layout

- **Raios de borda:** cards `16px` (`rounded-2xl`), sub-cards/inputs `10px–12px` (`rounded-xl`), pills e botões principais `9999px` (`rounded-full`) no app e cantos retos/sutis (`4px–8px`) na landing/auth editorial.
- **Sombras:** mínimas ou ausentes; hierarquia construída por diferença de luminância entre fundo (`#121212`), card (`#1A1A1A`) e borda (`#2A2A2A`).
- **Estados obrigatórios:** todo módulo deve tratar estado vazio, carregamento, erro e feedback de ação sem poluir a tela.
