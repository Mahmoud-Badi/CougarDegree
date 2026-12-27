CREATE EXTENSION IF NOT EXISTS vector;

-- Every passage the site can quote: courses, program pages and degree maps
CREATE TABLE IF NOT EXISTS passages (
  id        text PRIMARY KEY,
  code      text,                 -- the course a passage is about, if any
  title     text NOT NULL,
  section   text NOT NULL,
  year      text NOT NULL,        -- catalog year
  url       text NOT NULL,
  mentions  text[] NOT NULL,      -- other courses named in the text
  content   text NOT NULL,
  embedding vector(768),          -- filled in as the Gemini quota allows
  words     tsvector GENERATED ALWAYS AS (
              setweight(to_tsvector('english', title), 'A') || to_tsvector('english', content)
            ) STORED
);
CREATE INDEX IF NOT EXISTS passages_code ON passages (code);
CREATE INDEX IF NOT EXISTS passages_mentions ON passages USING gin (mentions);
CREATE INDEX IF NOT EXISTS passages_words ON passages USING gin (words);
CREATE INDEX IF NOT EXISTS passages_embedding ON passages USING hnsw (embedding vector_cosine_ops);

-- Answers are kept, so a question asked twice costs one Gemini call
CREATE TABLE IF NOT EXISTS answers (
  question   text PRIMARY KEY,    -- lower case, single spaces
  answer     jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Questions per visitor and hour. The visitor is a salted hash, never an address.
CREATE TABLE IF NOT EXISTS usage (
  visitor text NOT NULL,
  hour    timestamptz NOT NULL,
  count   integer NOT NULL DEFAULT 1,
  PRIMARY KEY (visitor, hour)
);

-- Mistakes students report on the site. No name and no address.
CREATE TABLE IF NOT EXISTS reports (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  page       text,
  message    text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
