-- Optional extensions for the Mistral/timescale template. Plain postgres:17
-- (kalenda default) has neither; skip quietly so the container stays healthy.
DO $$ BEGIN
  CREATE EXTENSION IF NOT EXISTS vector;
EXCEPTION
  WHEN OTHERS THEN
    RAISE NOTICE 'skip extension vector: %', SQLERRM;
END $$;

DO $$ BEGIN
  CREATE EXTENSION IF NOT EXISTS pg_textsearch;
EXCEPTION
  WHEN OTHERS THEN
    RAISE NOTICE 'skip extension pg_textsearch: %', SQLERRM;
END $$;
