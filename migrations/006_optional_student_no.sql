-- Students may be imported before their Student ID is known. A NULL student number is provisional:
-- the importer upgrades that row in place when a later CSV supplies the real Student ID.
-- The unique index on student_no allows multiple NULLs, so these provisional rows are fine.
ALTER TABLE students ALTER COLUMN student_no DROP NOT NULL;
