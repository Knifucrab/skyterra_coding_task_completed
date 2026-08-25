# SkyTerra screening scaffold

A miniature task board: Flask, SQLAlchemy 2.0, PostgreSQL with a JSONB column,
and a vanilla-JavaScript front end with no build step. It is the same shape as
the app you would be maintaining, just very much smaller.

Nothing here is SkyTerra source code and there is no real customer data. All
50,000-plus rows are generated.

**Please read the whole of this file before you start.** Two of the four tasks
are about noticing something, and rushing costs more time than it saves.

---

## Time

- The work is scoped to **four hours**. You have a 24-hour window, and we grade
  what is committed when it closes.
- **Please record your actual hours per task at the bottom of this file.** We
  would much rather see four honest hours with a gap you did not get to than a
  suspiciously complete submission. An honest gap costs you nothing.
- Tasks A, B and C are the ones we score. **Task D is optional** and skipping
  it does not count against you. If you are short on time, skip D first, then
  the optional parts of A. Do not skip B.
- Please stop at four hours. We are not measuring stamina, and going long tells
  us less than a clear note saying what you would have done next.

## Using AI

Use it. We expect you to, and this is a seat where you would be directing
coding agents every day. Task B asks you to say which parts you generated and
how you checked them. That question is not a trap; answering it well is worth
more than pretending you wrote everything by hand.

---

## Setup

Requires Python 3.12 and Docker.

```bash
docker compose up -d                 # Postgres 16 on localhost:55432
python -m venv .venv && . .venv/bin/activate
pip install -r requirements.txt

python seed.py                       # ~40 seconds, loads 250,000 tasks
python app.py                        # http://localhost:5057

pytest tests -q                      # 9 passed, on a clean checkout
```

The suite runs against a **separate** `screen_test` database, so `pytest` will
not wipe the rows you seeded. If you are not using the bundled compose file,
point `TEST_DATABASE_URL` somewhere disposable.

`seed.py` is deterministic, so a timing you take now is comparable with one you
take after your change.

---

## Task A — make the slow endpoint fast, and prove it *(~60 min)*

`GET /api/tasks?area=<id>&tag=<tag>` filters on a tag held inside the `meta`
JSONB column. Against the seeded data it takes roughly **three seconds**, which
is not acceptable for a list endpoint.

It also **returns the wrong count** when a task carries the same tag twice.
About four percent of the seeded rows do, because tags arrive from more than one
source and nothing de-duplicates them. No existing test catches this.

1. Fix the performance. Put the **`EXPLAIN ANALYZE` output from before and
   after** in this file. A number, not an adjective.
2. Fix the count, and **add a test that fails on the original code and passes on
   yours**.
3. Write the **migration** for any index you add, rather than only creating it
   by hand in psql.
4. In two or three sentences, say **what you chose not to do**. We are as
   interested in the restraint as in the fix.

## Task B — review the agent's diff *(~75 min)*

This is the closest thing here to the actual job, and it is the task we weight
most heavily.

`agent_patch.diff` was produced by an AI coding agent against a real-sounding
ticket: *"when a task is added it lands under the existing area instead of the
one selected."* Its own write-up is in `agent_report.md`.

The patch applies cleanly. The full suite passes with it applied. The agent says
the bug is fixed. **It is not.** The patch fixes the reported symptom in one
path and introduces a second, quieter defect.

```bash
git apply agent_patch.diff
pytest tests -q          # still 9 passed
```

1. **Find it.** Describe what the patch actually does versus what it claims, in
   plain language.
2. **Prove it.** Write a test that *fails* with the patch applied. This is the
   deliverable that matters most.
3. **Fix it properly**, and explain why your fix belongs where you put it.
4. **Write the prompt you would have given the agent** so it would not have made
   this mistake. In full, not a description of one.
5. **Declare your own AI use** on this task: what you generated, and how you
   satisfied yourself it was right.

A green test suite is not evidence that a change is correct. That is the whole
point of this task.

## Task C — turn a real ticket into a working prompt *(~45 min)*

This is a real, unedited ticket from the SkyTerra board:

> **Agent Tracker — Make Kanban "Sort: Status" meaningful.** The Kanban toolbar
> offers Sort: Status, but the board is already split into fixed workflow-status
> columns. Sorting by status therefore does not visibly change card order: every
> card in a column already shares that status.

You are not implementing it. You are briefing an agent to.

1. **The prompt** you would hand a coding agent. Complete and copy-pasteable,
   not a sketch.
2. **The acceptance check**: what you would run or look at to know the agent
   actually did it, rather than reported that it did.
3. **Three questions** you would want answered before starting, and what you
   would assume if nobody answered them today.

This ticket has no obviously correct fix. Removing the option, redefining what
it sorts and leaving it alone are all defensible. We are reading the reasoning,
not grading the choice.

## Task D — the frontend, with no framework *(optional, ~30 min)*

In `static/app.js`, the task list rebuilds every card on each poll, so an open
status dropdown snaps shut about once a second while you are trying to use it.
Open the app, click a dropdown and wait, and you will see it.

There is no framework, no virtual DOM and no build step. That is also true of
the real SPA, so please do not add one.

1. Fix it so an open dropdown survives a refresh.
2. One paragraph on why you fixed it where you did.

---

## What to send back

A git repository with **real commit history**. The commits are evidence of how
you work; a single squashed "final" commit tells us nothing. Include this file
with the sections below filled in.

### Hours spent

| Task | Hours | Notes |
|---|---|---|
| A | 1 |  |
| B | 0.8 |  |
| C | 0.6 |  |
| D (optional) | 0.4 | Left 5 tasks tagged `uitest` in area 1 (Platform) for manual testing — the local DB has the 250k rows seeded for Task A, which made the UI too sluggish to test the dropdown by hand otherwise. |

### Task A — EXPLAIN ANALYZE, before and after

The endpoint never pushed the tag filter into SQL — it fetched every task in
the area and filtered in Python. So "before" is the query the app actually
ran (`area_id` only), and "after" is the query it runs now (`area_id` + tag,
via JSONB containment), each backed by a real end-to-end timing of
`GET /api/tasks?area=1&tag=backend` against the seeded 250,000 rows.

**Before** — no tag in SQL, no index on `area_id`. Postgres walks the primary
key in `id` order and filters `area_id` row by row, returning all 62,626 rows
in the area (the tag filter happens after this, in Python):

```
Index Scan using tasks_pkey on tasks  (cost=0.42..11815.38 rows=62942 width=118) (actual time=0.062..43.426 rows=62626 loops=1)
   Filter: (area_id = 1)
   Rows Removed by Filter: 187374
Planning Time: 0.305 ms
Execution Time: 45.184 ms
```

End-to-end (curl, 3 runs): **1.67s / 1.87s / 1.69s**. The 45ms above is only
the SQL — the rest is transferring and deserializing 62,626 full JSONB rows
into Python objects, then filtering and re-summing them there.

**After** — migration applied (`migrations/0001_add_task_lookup_indexes.sql`,
also below), tag filter moved into the `WHERE` clause. The planner combines
both new indexes with a `BitmapAnd` and returns only the 12,655 rows that
actually match:

```
Sort  (cost=2518.59..2520.16 rows=629 width=118) (actual time=16.345..16.813 rows=12655 loops=1)
   Sort Key: id
   Sort Method: quicksort  Memory: 2247kB
   ->  Bitmap Heap Scan on tasks  (cost=747.07..2489.35 rows=629 width=118) (actual time=5.336..14.187 rows=12655 loops=1)
         Recheck Cond: (((meta -> 'tags'::text) @> '["backend"]'::jsonb) AND (area_id = 1))
         Heap Blocks: exact=4399
         ->  BitmapAnd  (cost=747.07..747.07 rows=629 width=0) (actual time=4.875..4.875 rows=0 loops=1)
               ->  Bitmap Index Scan on ix_tasks_meta_tags_gin  (cost=0.00..54.02 rows=2500 width=0) (actual time=3.059..3.059 rows=49754 loops=1)
                     Index Cond: ((meta -> 'tags'::text) @> '["backend"]'::jsonb)
               ->  Bitmap Index Scan on ix_tasks_area_id  (cost=0.00..692.49 rows=62942 width=0) (actual time=1.704..1.704 rows=62626 loops=1)
                     Index Cond: (area_id = 1)
Planning Time: 0.516 ms
Execution Time: 17.271 ms
```

End-to-end (curl, 3 runs): **0.63s / 0.59s / 0.59s**. SQL time: 45ms → 17ms.
Endpoint time: ~1.7-1.9s → ~0.6s — the remaining ~0.6s is now genuinely spent
serializing the 12,655 rows that match, not discarding 50,000 that don't.

**Migration** (`migrations/0001_add_task_lookup_indexes.sql`) — `area_id` is
a foreign key, and Postgres does not index foreign keys by itself, so every
call to this endpoint was a full scan of the area regardless of the tag. The
second index is a GIN index over just the `tags` expression (not the whole
`meta` column) since that's the only JSONB path this endpoint reads, backing
the `meta -> 'tags' @> '[...]'` containment check the fixed query now uses.
It's also declared in `models.py` via SQLAlchemy `Index(...)`, so a fresh
checkout gets both automatically through `create_all()` — this `.sql` file
is for applying them to a database that already exists, like the one you
seed before reading this, since `create_all()` only emits DDL for tables it
doesn't find yet and won't retrofit an index onto `tasks` once it exists.

```sql
CREATE INDEX CONCURRENTLY IF NOT EXISTS ix_tasks_area_id
    ON tasks (area_id);

CREATE INDEX CONCURRENTLY IF NOT EXISTS ix_tasks_meta_tags_gin
    ON tasks USING GIN ((meta -> 'tags'));
```

`CONCURRENTLY` so the build doesn't hold a write lock on `tasks`; it can't
run inside a transaction block, which is fine for a plain `psql -f`.

### Task A — what I chose not to do

I didn't install Alembic just for this one index — a raw, versioned `.sql`
migration plus the matching `Index(...)` in `models.py` covers a fresh
checkout and an existing database without adding a migration framework the
rest of the app doesn't have yet. I also left the endpoint unpaginated: it
now returns only the rows that match instead of the whole area, which is the
actual fix, but a tag common enough to match tens of thousands of rows would
still be slow to serialize — that's a separate, bigger change (pagination
touches the response shape and the frontend) and out of scope for a
targeted performance fix. And I used the default GIN operator class instead
of `jsonb_path_ops`: the latter would make the index somewhat smaller, but
only supports `@>`, and the default keeps the index usable if a future query
needs `?`/key-existence lookups on `tags` too.

### Task B — what the patch actually does

**What it claims:** fixes tasks landing in the wrong area, because the
frontend posts the selected area as `areaId` while the backend read
`payload.get("area_id")` — always `None` from the UI, so it fell through to
`_last_used_area_id()` (the most recently used area). That diagnosis is
correct, and accepting both field spellings does fix it.

**What it actually does, beyond that:** the original guard was
`if area is None or area.archived: return ... 400`. The patch rewrites it to
`if area is None: return ... 400` — the `or area.archived` half is gone. An
`area_id` that names a real but archived area (`Legacy import` in the seed
data) now passes straight through and creates the task, where it used to be
rejected. It's not that the agent set out to change that check; it rewrote
the whole condition to add the `areaId` lookup and dropped a clause on the
way that had nothing to do with the ticket. Confirmed live: with the patch
applied, `POST /api/tasks {"area_id": 5}` (the archived area's id in the
seeded DB) returns `201`; with my fix, `400`. Neither of the 9 original
tests posts to an archived area, only to one that doesn't exist at all
(`test_an_area_that_does_not_exist_is_rejected`), which is a different
branch of the same `if` — so the suite staying green proves nothing about
this path.

**Why the fix belongs where I put it:** same function, same `if`, restoring
the exact clause the patch dropped — this is a guard the endpoint already
enforced and the ticket never asked to change, so the fix is "put the
behavior back," not a redesign. I kept the field-name lookup the patch added
(`payload.get("area_id", payload.get("areaId"))`, that part was correct and
is the real fix for the ticket) but left out its `int(area_id)` coercion:
nothing in the ticket calls for accepting stringly-typed ids, no test covers
it, and it introduces its own edge case (a `TypeError` if `area_id` and the
fallback are both `None`) that isn't worth taking on unrelated to what was
asked.

### Task B — the prompt I would have given the agent

```
Ticket: When a task is added, it lands under the existing area instead of the area selected by the user.

Please investigate and fix this issue in the existing codebase.

Start by checking create_task in app.py and the relevant code in static/app.js to see how the selected area is sent by the frontend and read by the backend. Also check the Area model and the existing tests before making changes.

Before editing, explain what create_task currently does and what validations/guards it has. The fix should be as small as possible and should only address the cause of this ticket. Do not add unrelated changes such as type coercion, new fallbacks, or refactoring.

Add a regression test showing that a task created with the field used by the UI is assigned to the selected area. Also add a test for an archived area to make sure the existing archived-area behavior is not accidentally changed.

Run the new test against the current implementation first and make sure it fails for the expected reason. Then implement the fix and run the full test suite.

In the final report, explain the root cause, what you changed, what behavior you intentionally preserved, and how you verified the fix.
```

### Task B — my own AI use on this task

I used Claude Code throughout this task as a coding assistant. I asked it to analyze the patch, reproduce the bug, write the regression test, and implement the fix.

I reviewed each step and the changes it proposed instead of simply accepting the result. For example, I checked the diff myself and confirmed that `area.archived` was being dropped, and I also reproduced the issue with a request to the running application before relying on the tests.

For the regression test, I had Claude run it against the original patch first and confirmed that it failed as expected (`assert 201 == 400`). After the fix, I ran the full test suite and also re-ran the same reproduction to verify the behavior independently.

I also questioned changes that were outside the scope of the ticket, such as the `int()` coercion, and made sure they were not included in the final fix.

Claude did most of the coding work, but I reviewed the reasoning, checked the changes against the existing code, and verified the behavior myself rather than treating a passing test suite as proof that the solution was correct.

### Task C — prompt, acceptance check, and my three questions

**Decision:** remove the "Status" sort option entirely, everywhere it's
implemented. Within a column every card already shares that column's status
by definition, so "sort by status" can never reorder anything — this isn't a
feature with a broken implementation, it's a control that cannot do
anything useful given how the board is already structured. Redefining what
it sorts would be solving a different problem nobody asked for; leaving it
in just keeps a control that visibly does nothing, which is worse than not
having it.

**The prompt:**

```
Ticket (verbatim): Agent Tracker — Make Kanban "Sort: Status" meaningful.
The Kanban toolbar offers Sort: Status, but the board is already split into
fixed workflow-status columns. Sorting by status therefore does not visibly
change card order: every card in a column already shares that status.

Decision: remove the "Status" sort option entirely, everywhere it's
implemented — the toolbar UI, and the backend too if it accepts/validates a
sort parameter for it. Reasoning: every card in a column already shares
that column's status, so this option can never reorder anything; it's not
broken, it's structurally incapable of doing anything. I'm not asking you
to redefine what it sorts — that's a different, bigger decision I'm not
making here.

Before touching anything: find every place "Status" appears as a sort
option and report back what you find. I have not confirmed the current file
layout — my best guess is something like a KanbanToolbar component on the
frontend, but treat that as an example of what it might look like, not a
fact, and tell me if it's wrong. Also check whether the frontend passes a
sort value the backend actually reads/validates, or whether sorting is
purely client-side.

Scope:
- Remove "Status" from the sort dropdown/list. Whatever option is currently
  next after it becomes the new default — tell me explicitly which one that
  ends up being, don't leave me to infer it from the diff.
- If the backend accepts a sort=status (or equivalent) parameter, handle it
  the same way this codebase already handles an unrecognized or removed
  parameter elsewhere — match the existing convention (reject vs. silently
  ignore), don't invent a new error-handling pattern for this one case.
- Don't touch the other sort options, don't refactor the toolbar beyond
  what this requires, and don't introduce a test framework or build step
  the frontend doesn't already have.

Proof: for the backend, add a test in whichever suite already exists,
proving sort=status no longer changes anything (or is rejected — depends on
what you find above). For the frontend, don't assume there's an automated
test harness for it — give me exact manual steps to verify instead (what to
open, what to click, what I should see before and after).

Before you report done: tell me explicitly which existing tests you
re-read, not just ran, to confirm they still cover what they did before
your change.
```

**Acceptance check:** I wouldn't take the agent's "done" report at face
value. I'd read the proof it generated — the tests it added and the manual
steps it gave me for the frontend — run the tests it points me to myself,
and, since this ticket touches UI, verify visually in the browser rather
than trust a description of what changed.

**Three questions I'd want answered, and what I'd assume if nobody does:**

1. Is showing the board grouped by status, with no sort doing anything
   inside a column, actually intentional design — or is the column grouping
   itself up for debate too? *Assumption:* yes, intentional — the whole
   board is already built around fixed status columns, so I'd treat that
   grouping as a settled decision and scope this ticket to the sort control
   alone, not the board's structure.
2. Besides removing it, do they want "Status" replaced with a different,
   currently-missing sort option? *Assumption:* no — adding a new sort
   criterion is a separate product decision (which field, which direction)
   that nobody asked for here, so I'd keep this ticket to removal only.
3. As the one deciding this, should the toolbar end up with more sort
   options or fewer — would a non-technical user actually use more of them,
   or would it just add UX complexity? *Assumption:* fewer — this ticket is
   about removing an option that does nothing, not adding new ones, so I'd
   default to the smaller, safer change rather than use this as a chance to
   expand the menu.

### Task D — why I fixed it where I did

I put the fix inside `renderTasks()` because it's the only function that
already has, for each task, both the new data from the server and the
current DOM state — it's the natural place to decide, per task, whether an
existing node can be left alone. Keeping that decision anywhere else (the
poll interval, or `loadTasks()`) would mean either guessing whether a
`<select>` is currently open, which the browser doesn't expose, or comparing
the whole list at once and re-rendering everything on any change. Diffing
per task id inside `renderTasks()` keeps the right granularity without
adding a new mechanism to the file.

### Anything that got in your way

Genuinely useful to us, and it does not count against you. If part of this was
unclear, badly specified or broken, say so.
