-- Up Migration

CREATE TYPE work_item_state AS ENUM ('pending', 'running', 'completed', 'failed');

CREATE TABLE work_items (
  id                  bigserial PRIMARY KEY,
  type                text NOT NULL,
  -- Null in this slice: the Project entity arrives in Slice 1, which adds the
  -- foreign key to projects(identifier) without altering this column.
  project             text NULL,
  state               work_item_state NOT NULL DEFAULT 'pending',
  attempts            integer NOT NULL DEFAULT 0,
  last_failure_reason text NULL,
  payload             jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now(),
  started_at          timestamptz NULL,
  finished_at         timestamptz NULL,
  -- Moment from which the item becomes eligible again. Supports the backoff
  -- between attempts without a separate scheduling table.
  available_at        timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT reason_cleared_on_completion
    CHECK (state <> 'completed' OR last_failure_reason IS NULL)
);

CREATE INDEX work_items_eligible
  ON work_items (available_at)
  WHERE state IN ('pending', 'failed');

CREATE INDEX work_items_by_project ON work_items (project, state);

-- Down Migration

DROP TABLE work_items;
DROP TYPE work_item_state;
