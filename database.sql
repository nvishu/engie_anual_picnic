-- The app creates this automatically on first use.
-- Keep this file only if you prefer to run it by hand in the Neon SQL editor.

CREATE TABLE IF NOT EXISTS picnic_registrations (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  emp_id      VARCHAR(40)  NOT NULL,
  full_name   VARCHAR(120) NOT NULL,
  mobile      VARCHAR(10)  NOT NULL,
  gender      VARCHAR(40)  NOT NULL,
  route       VARCHAR(80)  NOT NULL,
  pickup      VARCHAR(160) NOT NULL,
  food        VARCHAR(40)  NOT NULL,
  shift       VARCHAR(80)  NOT NULL,
  travel_days VARCHAR(80)  NOT NULL,
  CONSTRAINT picnic_emp_id_not_empty CHECK (length(trim(emp_id)) > 0),
  CONSTRAINT picnic_mobile_format    CHECK (mobile ~ '^[6-9][0-9]{9}$')
);

-- One registration per Employee ID, even if two people submit at the same instant.
CREATE UNIQUE INDEX IF NOT EXISTS picnic_unique_employee_id
  ON picnic_registrations (lower(emp_id));
