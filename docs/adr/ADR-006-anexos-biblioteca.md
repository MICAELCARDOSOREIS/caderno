# ADR 006 — Anexos da Biblioteca

Decisão de 12/12/2026. Armazenar o binário na tabela SQLite library_files com chave composta de conta e SHA-256. A sessão determina a conta em cada leitura. A gravação confere também o e-mail da aba. Cada arquivo admite até 15 MiB e cada conta até 150 MiB. Arquivos em lixeira continuam recuperáveis e ocupam espaço.

Evitar base64 no estado global porque o Caderno envia o estado a cada alteração e limita o corpo a 5 MB. O navegador extrai até 60 mil caracteres por material, com limite de 200 páginas para indexação de PDF. PDFs digitalizados sem camada de texto precisam de OCR externo. O catálogo JSON carrega metadados e texto, mas os binários continuam no banco original. Uma cópia completa exige backup consistente do SQLite.

O envio de arquivo antecede a sincronização do catálogo. Se esta falhar, o arquivo pode permanecer sem referência. Reenviar os mesmos bytes na mesma conta reutiliza a cópia existente.

A consulta de estudo envia trechos ao provedor do Chat por ação explícita, sem consultar URLs contidas no texto. A busca por significado usa classificação pelo modelo sobre até 30 fontes filtradas. A janela é limitada e as citações geradas precisam de conferência.
