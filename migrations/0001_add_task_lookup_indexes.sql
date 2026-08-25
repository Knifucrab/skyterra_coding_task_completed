-- Backs GET /api/tasks?area=<id>&tag=<tag>. See README (Task A) for why.
-- Also declared in models.py so a fresh checkout gets these via create_all();
-- this file is for applying them to a database that already exists, like the
-- one you seeded before reading this.

CREATE INDEX CONCURRENTLY IF NOT EXISTS ix_tasks_area_id
    ON tasks (area_id);

CREATE INDEX CONCURRENTLY IF NOT EXISTS ix_tasks_meta_tags_gin
    ON tasks USING GIN ((meta -> 'tags'));
