# ADR 005 — Sessão e persistência do Caderno por conta

**Decisão de 12/12/2026.** Substitui a persistência do ADR 004. A verificação de isolamento segue as notas `brain/Regras de Engenharia.md` e `brain/Gotchas.md` do Obsidian Mind. Os testes usam SQLite em memória com workers limitados.

A chave única do navegador permitia que uma troca de login mantivesse dados de outra pessoa. O servidor Next.js agora mantém contas, sessões e uma revisão do Caderno por conta em SQLite. Use Node.js 24 e disco persistente. O arquivo padrão é `.data/caderno.sqlite`. Para mudar o local, configure `CADERNO_DB_PATH` fora da pasta pública. A implantação deve manter uma instância com o disco protegido, cópias de segurança e HTTPS.

O cadastro começa vazio. O servidor deriva a senha com [scrypt](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html), salt aleatório e parâmetros N=32768, r=8 e p=3. O cookie HttpOnly expira em sete dias, usa SameSite=Lax e recebe Secure em HTTPS. A saída revoga a sessão. A recuperação de senha por e-mail e a confirmação de titularidade do e-mail ainda estão pendentes.

O servidor escolhe a conta pelo cookie e rejeita alterações com e-mail divergente ou revisão antiga. O cliente enfileira gravações e mostra falhas de sincronização. Cada atualização envia o estado completo, incluindo as anotações dos espaços. O limite é de 5 MB por requisição. Em caso de conflito, copie as alterações locais antes de recarregar.

Dados do protótipo em localStorage permanecem no navegador de origem, sem importação automática. O protótipo não comprovava a titularidade desses dados. O conjunto de exemplo permanece disponível para testes de componentes.

O armazenamento local por e-mail foi descartado porque qualquer pessoa com acesso ao mesmo perfil do navegador poderia consultar os outros registros. Um banco externo exigiria provisionamento adicional. A arquitetura escolhida não atende a réplicas com discos independentes ou a hospedagem com sistema de arquivos efêmero.

## Recuperação por código

O usuário autenticado confirma a senha para gerar um código aleatório de 160 bits em `POST /api/recovery`. O banco guarda apenas o resumo criptográfico. A emissão substitui o código anterior. Uma transação consome o código, altera a senha e revoga as sessões da conta. O usuário precisa guardar o código antes de perder o acesso. Este fluxo dispensa um serviço externo de e-mail.
