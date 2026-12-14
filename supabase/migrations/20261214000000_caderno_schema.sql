-- Migração inicial do Caderno. para PostgreSQL / Supabase (ADR-007)
-- Mantém autenticação própria no servidor Next.js, habilita RLS sem políticas públicas
-- (bloqueando acesso anônimo pela PostgREST API) e cria buckets privados no Storage.

CREATE TABLE IF NOT EXISTS public.users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  salt TEXT NOT NULL,
  hash BYTEA NOT NULL,
  data TEXT,
  revision INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS public.versions (
  owner TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  revision INTEGER NOT NULL,
  saved BIGINT NOT NULL,
  data TEXT NOT NULL,
  PRIMARY KEY (owner, revision)
);

CREATE TABLE IF NOT EXISTS public.recycled (
  owner TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  item TEXT NOT NULL,
  saved BIGINT NOT NULL,
  data TEXT NOT NULL,
  PRIMARY KEY (owner, kind, item)
);

CREATE TABLE IF NOT EXISTS public.sessions (
  digest TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  expires BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON public.sessions (user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires ON public.sessions (expires);

CREATE TABLE IF NOT EXISTS public.mcp_access (
  user_id TEXT PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
  digest TEXT UNIQUE NOT NULL,
  expires BIGINT NOT NULL,
  can_read INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mcp_drafts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  created BIGINT NOT NULL,
  plan TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_mcp_drafts_user_created ON public.mcp_drafts (user_id, created DESC);

CREATE TABLE IF NOT EXISTS public.attempts (
  email TEXT PRIMARY KEY,
  count INTEGER NOT NULL,
  expires BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.recovery (
  user_id TEXT PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
  digest TEXT UNIQUE NOT NULL
);

CREATE TABLE IF NOT EXISTS public.user_ai_config (
  user_id TEXT PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
  api_base_url TEXT NOT NULL DEFAULT '',
  api_key TEXT NOT NULL DEFAULT '',
  models TEXT NOT NULL DEFAULT '[]',
  image_model TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS public.chat_memory (
  owner TEXT PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
  body TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.chat_calls (
  at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_chat_calls_at ON public.chat_calls (at);

CREATE TABLE IF NOT EXISTS public.rate_limits (
  bucket TEXT NOT NULL,
  at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_rate_limits_bucket_at ON public.rate_limits (bucket, at);

CREATE TABLE IF NOT EXISTS public.push_keys (
  id INTEGER PRIMARY KEY,
  public TEXT NOT NULL,
  private TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.push_devices (
  endpoint TEXT PRIMARY KEY,
  session TEXT REFERENCES public.sessions(digest) ON DELETE CASCADE,
  subscription TEXT NOT NULL,
  last TEXT
);

CREATE TABLE IF NOT EXISTS public.library_files (
  owner TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  data BYTEA,
  size_bytes BIGINT NOT NULL DEFAULT 0,
  storage_key TEXT,
  PRIMARY KEY (owner, id)
);

CREATE TABLE IF NOT EXISTS public.diary_stickers (
  owner TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  label TEXT NOT NULL,
  style TEXT NOT NULL DEFAULT 'die-cut',
  mime TEXT NOT NULL DEFAULT 'image/webp',
  data BYTEA,
  size_bytes BIGINT NOT NULL DEFAULT 0,
  storage_key TEXT,
  created_at BIGINT NOT NULL,
  PRIMARY KEY (owner, id)
);
CREATE INDEX IF NOT EXISTS idx_diary_stickers_owner_created ON public.diary_stickers (owner, created_at DESC);

-- Bloqueia acesso direto via PostgREST/publishable key: todas as operações passam pelo servidor Next.js.
DO $$
DECLARE
  tbl TEXT;
  tables TEXT[] := ARRAY[
    'users', 'versions', 'recycled', 'sessions', 'mcp_access', 'mcp_drafts',
    'attempts', 'recovery', 'user_ai_config', 'chat_memory', 'chat_calls',
    'rate_limits', 'push_keys', 'push_devices', 'library_files', 'diary_stickers'
  ];
BEGIN
  FOREACH tbl IN ARRAY tables LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tbl);
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
      EXECUTE format('REVOKE ALL ON TABLE public.%I FROM anon', tbl);
    END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
      EXECUTE format('REVOKE ALL ON TABLE public.%I FROM authenticated', tbl);
    END IF;
  END LOOP;
END $$;

-- Cria buckets privados no Supabase Storage quando o schema storage estiver disponível.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'storage' AND table_name = 'buckets'
  ) THEN
    INSERT INTO storage.buckets (id, name, public, file_size_limit)
    VALUES
      ('caderno-library', 'caderno-library', false, 15728640),
      ('caderno-stickers', 'caderno-stickers', false, 2097152)
    ON CONFLICT (id) DO UPDATE SET
      public = EXCLUDED.public,
      file_size_limit = EXCLUDED.file_size_limit;
  END IF;
END $$;
