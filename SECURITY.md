# Política de Segurança — Caderno.

A segurança e a privacidade dos usuários são pilares centrais do **Caderno.** Levamos qualquer relato de vulnerabilidade a sério e agradecemos a colaboração responsável da comunidade.

## Versões Suportadas

| Versão / Branch | Suportada |
|---|---|
| `main` (último release) | Sim |
| `develop` (desenvolvimento ativo) | Sim |
| Releases antigos | Não |

## Como Reportar uma Vulnerabilidade

**Por favor, não abra issues públicas para relatar falhas de segurança.**

Caso encontre uma vulnerabilidade (por exemplo: falha de autenticação, vazamento entre contas/RLS, XSS, SSRF, exposição de anexos ou bypass de isolamento do Diário):

1. Utilize o recurso **Report a vulnerability** (GitHub Security Advisories) na aba **Security** deste repositório, **ou** entre em contato diretamente com o mantenedor pelo canal privado do perfil no GitHub.
2. Inclua no relato:
   - Descrição clara do problema e impacto potencial
   - Passos mínimos para reprodução (PoC, se aplicável)
   - Versão, commit ou ambiente afetado (`SQLite` ou `Supabase/PostgreSQL`)

### Prazos Esperados

- **Confirmação de recebimento:** até 72 horas
- **Análise inicial e classificação:** até 7 dias úteis
- **Correção e divulgação coordenada:** alinhada com o pesquisador após validação do patch

## Garantias e Controles de Segurança do Projeto

O Caderno. implementa por padrão:

- **Isolamento por usuário:** políticas RLS nas tabelas PostgreSQL (`supabase/migrations/`) e buckets privados no Supabase Storage.
- **Recuperação de conta segura:** código de 160 bits de uso único com revogação de sessões anteriores.
- **Privacidade do Diário:** capas e folhas do Diário pessoal são cifradas em repouso e isoladas do contexto automático da IA.
- **Área offline cifrada:** persistência offline local com `AES-GCM` no `IndexedDB`.
- **Segredos fora do repositório:** arquivos `.env`, `.env*.local`, `.data/` e bancos `.sqlite` são ignorados pelo Git; configure credenciais sempre via variáveis de ambiente.

Consulte também [docs/operacao.md](docs/operacao.md) e [docs/regras-de-negocio.md](docs/regras-de-negocio.md) para detalhes operacionais.
