-- Northwind Lending schema (fictional).
-- Runs once, when the PostgreSQL container first starts with an empty data volume.

CREATE TABLE applicants (
    id            SERIAL PRIMARY KEY,
    full_name     TEXT        NOT NULL,
    national_id   TEXT        NOT NULL UNIQUE,
    date_of_birth DATE        NOT NULL,
    email         TEXT        NOT NULL UNIQUE,
    password_hash TEXT        NOT NULL,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE loan_applications (
    id                 SERIAL PRIMARY KEY,
    applicant_id       INTEGER       NOT NULL REFERENCES applicants (id),
    amount_requested   NUMERIC(12,2) NOT NULL CHECK (amount_requested > 0),
    term_months        INTEGER       NOT NULL CHECK (term_months > 0),
    status             TEXT          NOT NULL DEFAULT 'SUBMITTED'
                       CHECK (status IN ('SUBMITTED', 'APPROVED', 'DECLINED', 'MANUAL_REVIEW')),
    created_at         TIMESTAMPTZ   NOT NULL DEFAULT now()
);

-- One credit check summary per application.
CREATE TABLE credit_report_summary (
    id             SERIAL PRIMARY KEY,
    application_id INTEGER     NOT NULL UNIQUE REFERENCES loan_applications (id),
    bureau         TEXT        NOT NULL,
    score          INTEGER     CHECK (score BETWEEN 300 AND 850),
    ofac_hit       BOOLEAN     NOT NULL DEFAULT FALSE,
    exceptions     TEXT,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE payments (
    id             SERIAL PRIMARY KEY,
    application_id INTEGER       NOT NULL REFERENCES loan_applications (id),
    amount         NUMERIC(12,2) NOT NULL CHECK (amount > 0),
    paid_at        TIMESTAMPTZ   NOT NULL DEFAULT now()
);

CREATE TABLE collection_accounts (
    id             SERIAL PRIMARY KEY,
    application_id INTEGER       NOT NULL REFERENCES loan_applications (id),
    status         TEXT          NOT NULL DEFAULT 'OPEN'
                   CHECK (status IN ('OPEN', 'PAYMENT_PLAN', 'CLOSED')),
    balance        NUMERIC(12,2) NOT NULL CHECK (balance >= 0),
    opened_at      TIMESTAMPTZ   NOT NULL DEFAULT now()
);
