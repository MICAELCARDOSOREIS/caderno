# Changelog

Todas as mudanças relevantes deste projeto são documentadas neste arquivo.

O formato segue o padrão [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e o versionamento adota [Semantic Versioning](https://semver.org/lang/pt-BR/).

## [Unreleased]

### Adicionado
- Documentação pública completa (`LICENSE`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md`, `CHANGELOG.md`).
- Templates de Issues e Pull Request e workflow de CI no GitHub Actions (`.github/`).
- Quadro interativo expandido na Biblioteca com documentos, modos de visualização, organização automática, paleta de comandos, exportação e assets da landing page.
- Suporte a streaming SSE, visão multimodal, busca global e novos recursos no Chat IA.

## [0.1.0] - 2026-12-15

### Adicionado
- Arquitetura modular em MVVM por feature (`src/features/*` e `src/shared/*`) com script de verificação `check:arch`.
- Módulos completos: Landing Editorial, Autenticação com código de recuperação de 160 bits, Hoje, Foco do Dia (25:00 resiliente), Agenda, Hábitos, Ideias, Metas, Espaços, Biblioteca/Quadro, Diário Pessoal isolado e Configurações.
- Persistência dual: PostgreSQL (Supabase + RLS + Storage privado) com fallback automático em SQLite (`node:sqlite`), além de modo offline cifrado (`AES-GCM` no `IndexedDB`) e Web Push opt-in.
- Suíte de testes unitários/integração (Jest + Testing Library), testes SQL com PGlite (`test:sql`) e testes E2E em Chromium.
