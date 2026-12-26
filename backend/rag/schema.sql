CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS catalog_chunks (
  id           text PRIMARY KEY,
  course_code  text,              -- null for program pages
  title        text NOT NULL,
  section      text NOT NULL,
  catalog_year text NOT NULL,
  url          text NOT NULL,
  mentions     text[] NOT NULL,   -- other courses named in the text
  content      text NOT NULL,
  embedding    vector(768) NOT NULL
);
