# Constituição do Projeto — Caderno.

Este documento estabelece os princípios inegociáveis de engenharia, design e entrega do **Caderno.** (Organizador pessoal), alinhados às diretrizes do cofre `obsidian-mind` (`Regras de Engenharia.md` e `Blueprint de Novo Projeto.md`).

## 1. Idioma e Nomenclatura

- Toda a interface do usuário, documentação, especificações, ADRs, planos e mensagens de commit devem ser escritos em **português (pt-BR)**.
- Identificadores de código (componentes, tipos, funções, rotas de API e tokens CSS) seguem inglês técnico padrão da stack Next.js/TypeScript.

## 2. Princípios de Produto e Design

- **Base monocromática estrita:** nenhuma cor aparece por enfeite. A interface usa superfícies neutras (claro na Landing/Auth; escuro no App) com alto contraste.
- **Seis papéis semânticos exclusivos:**
  - **Âmbar:** Foco do Dia (prioridade ativa e cronômetro).
  - **Azul:** Trabalho (compromissos profissionais, projetos, documentos).
  - **Violeta:** Pessoal (rotina fora do trabalho, livros, metas pessoais).
  - **Celeste:** Hábitos (constância diária e barras de progresso de rotina).
  - **Grafite:** Concluído (itens finalizados que recuam visualmente da vista).
  - **Carmesim:** Urgente (apenas alertas reais e prazos críticos).
- **Calma e foco único:** uma única prioridade ativa no Foco do Dia por vez; zero ruído visual, zero gamificação agressiva.

## 3. Princípios de Arquitetura e Código

- **Arquitetura modular por features (`src/features/*`):** cada funcionalidade (Hoje, Agenda, Foco, Hábitos, Ideias, Metas, Biblioteca, Chat IA, Espaços, Auth, Landing) encapsula seus próprios componentes, hooks, tipos e serviços, comunicando-se apenas por contratos públicos (`index.ts`).
- **TypeScript estrito:** `"strict": true`, sem `any` implícito ou explícito injustificado; validação de fronteiras com esquemas tipados.
- **Componentização limpa:** componentes apresentacionais desacoplados da camada de estado/persistência.

## 4. Processo de Entrega por Fatias Verticais

- O desenvolvimento ocorre **feature por feature** (fatias verticais entregáveis), onde cada fatia inclui UI, estado/regras de negócio, testes e verificação de build/tipos antes de avançar para a próxima.
- Nenhum código de feature é escrito sem especificação e plano aprovados.
- Verificações obrigatórias por fatia: `typecheck`, `lint`, testes automatizados e `build`.

## 5. Git e Qualidade

- Branch `main` protegida para releases estáveis; desenvolvimento contínuo em `develop` e branches por feature (`feat/<nome>`).
- Nunca commitar segredos, tokens ou arquivos `.env`.
- Evidência antes de afirmação: toda entrega deve ser validada com saída real dos comandos de verificação.
