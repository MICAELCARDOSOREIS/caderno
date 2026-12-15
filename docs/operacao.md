# Operação, Implantação, Offline e Push — Caderno.

Alinhado a `brain/Regras de Engenharia.md`, `brain/Gotchas.md` e `reference/Guia de Stacks e Arquiteturas.md` do Obsidian Mind, e aos ADRs [005](adr/ADR-005-autenticacao-sqlite.md), [006](adr/ADR-006-anexos-biblioteca.md) e [007](adr/ADR-007-supabase-postgres-storage.md). Regras detalhadas em [regras-de-negocio.md](regras-de-negocio.md).

## 1. Modos de Persistência e Variáveis de Ambiente

O servidor escolhe o backend automaticamente conforme as variáveis configuradas (veja `.env.example`):

| Modo | Variáveis principais | Quando usar |
|---|---|---|
| **SQLite local (padrão)** | `CADERNO_DB_PATH` (opcional, padrão `.data/caderno.sqlite`) | Desenvolvimento local, testes e VPS única com volume persistente |
| **PostgreSQL + Storage (Supabase)** | `DATABASE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` | Produção, deploy serverless ou múltiplas réplicas (`ADR-007`) |

Variáveis adicionais de segurança e recursos:
- `CADERNO_DATA_KEY`: chave hexadecimal de **32 bytes** para cifrar em repouso (`AES-256-GCM`) estado estruturado, memória de IA, credenciais de provedor, assinaturas push e figurinhas do Diário. **Nunca substitua a chave de um banco já em uso** nem a exponha em `NEXT_PUBLIC_` ou no Git.
- `CADERNO_PUSH_SUBJECT`: URL HTTPS pública ou endereço `mailto:` do operador para Web Push.

### Preparação no Supabase (PostgreSQL + Storage)
1. Aplique `supabase/migrations/20261214000000_caderno_schema.sql` no projeto Supabase. A migração cria as 16 tabelas em `public` com **RLS ativo** e privilégios revogados para `anon`/`authenticated` (bloqueando leitura/escrita via PostgREST) e cria os buckets privados `caderno-library` (15 MiB/arquivo) e `caderno-stickers` (2 MiB/arquivo).
2. Configure `DATABASE_URL` e `SUPABASE_SECRET_KEY` exclusivamente no ambiente privado do servidor.
3. Valide o contrato SQL localmente com `npm run test:sql` (executa contra PostgreSQL real via PGlite).

## 2. Instalação Local com Docker (SQLite + Cópias)

O ambiente de desenvolvimento e o Docker Compose usam bases separadas. A porta padrão do Compose é `3420` em loopback (`127.0.0.1`). O volume `database` guarda o SQLite e o volume `copies` recebe uma cópia verificada a cada 24 horas após o serviço ficar saudável. Monitore o disco e defina política de retenção/backup externo antes de expor publicamente.

Guarde `CADERNO_DATA_KEY` em `.data/compose.env` com permissão restrita ao operador (e cópia segura fora do servidor). O arquivo `.env` não precisa de chaves de IA embutidas — cada conta configura seu próprio provedor em **Configurações → API e chaves**.

```sh
docker compose --project-name caderno-local --env-file .env --env-file .data/compose.env up -d --build --wait
docker compose --project-name caderno-local --env-file .env --env-file .data/compose.env ps
curl --fail http://127.0.0.1:3420/api/health
```

Para exposição pública, aponte o DNS ao servidor autorizado, configure `CADERNO_DOMAIN` no Caddyfile do projeto com HTTP/HTTPS e defina `CADERNO_PUSH_SUBJECT`. Nunca exponha a porta do banco diretamente.

## 3. Área Offline Cifrada e Sincronização

- **Preparação:** em **Configurações → Abrir área offline**, crie a cópia local com senha própria. Os dados ficam cifrados com `AES-GCM` no `IndexedDB` do navegador (uma cópia por perfil). Bloqueie ao terminar.
- **Edição sem rede:** desbloqueie a cópia para editar tarefas, hábitos, ideias, metas e documentos de texto integrais (PDFs e prévias truncadas ficam de fora). Edições offline não geram recorrências nem recalculam metas vinculadas até sincronizar.
- **Sincronização:** ao reconectar, entre na mesma conta e use **Sincronizar agora**. Campos independentes são mesclados automaticamente; conflitos no mesmo campo exigem escolha explícita da origem (local ou servidor) antes de confirmar.

## 4. Memória da IA e Web Push

- **Chat → Memória:** explícita, editável e opt-in por conversa. Trocar de conversa ou modelo desativa o envio. Apagar não remove respostas anteriores já salvas no histórico de conversas. Memória e assinaturas push ficam fora do backup JSON exportado.
- **Configurações → Ativar push:** exige permissão do navegador. O agendador verifica a cada 30 segundos (fuso `America/Sao_Paulo`) para tarefas no horário, hábitos às 19h e metas às segundas às 9h. Os alertas omitem títulos sensíveis, têm `TTL` de 300 s e expiram com a sessão.

## 5. Checklist de Validação Operacional

```sh
npm run typecheck
npm run lint
npm test
npm run test:sql
npm run build
npm run test:e2e
```
