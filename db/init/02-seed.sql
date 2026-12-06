-- Demo data for the Northwind Lending site (fictional).
-- Loads once, after 01-schema.sql, when the PostgreSQL volume is first created.
-- One demo customer (Alex Morgan) with loans in every status, so each page has data to show.

INSERT INTO applicants (id, full_name, national_id, date_of_birth) VALUES
    (1, 'Alex Morgan', 'NW-900-123-456', '1988-04-12');

INSERT INTO loan_applications (id, applicant_id, amount_requested, term_months, status, created_at) VALUES
    (1, 1, 5000.00, 36, 'APPROVED',       '2026-11-28 10:15:00+00'),
    (2, 1, 2500.00, 24, 'MANUAL_REVIEW',  '2026-12-03 09:40:00+00'),
    (3, 1, 1200.00, 12, 'DECLINED',       '2026-11-20 14:05:00+00'),
    (4, 1, 2000.00, 24, 'APPROVED',       '2026-10-02 11:30:00+00');

INSERT INTO credit_report_summary (application_id, bureau, score, ofac_hit, exceptions, created_at) VALUES
    (1, 'Mock Bureau', 742, FALSE, NULL,                          '2026-11-28 10:16:00+00'),
    (2, 'Mock Bureau', 690, FALSE, 'Recent late payment on file', '2026-12-03 09:41:00+00'),
    (3, 'Mock Bureau', 540, FALSE, 'High credit utilisation',     '2026-11-20 14:06:00+00'),
    (4, 'Mock Bureau', 655, FALSE, NULL,                          '2026-10-02 11:31:00+00');

INSERT INTO payments (application_id, amount, paid_at) VALUES
    (1, 310.00, '2026-11-15 08:00:00+00'),
    (1, 310.00, '2026-12-01 08:00:00+00'),
    (4, 200.00, '2026-11-02 08:00:00+00');

INSERT INTO collection_accounts (application_id, status, balance, opened_at) VALUES
    (4, 'OPEN', 1640.00, '2026-12-01 09:00:00+00');

-- Move each id sequence past the explicit ids above, so new rows do not clash.
SELECT setval(pg_get_serial_sequence('applicants', 'id'), (SELECT MAX(id) FROM applicants));
SELECT setval(pg_get_serial_sequence('loan_applications', 'id'), (SELECT MAX(id) FROM loan_applications));
SELECT setval(pg_get_serial_sequence('credit_report_summary', 'id'), (SELECT MAX(id) FROM credit_report_summary));
SELECT setval(pg_get_serial_sequence('payments', 'id'), (SELECT MAX(id) FROM payments));
SELECT setval(pg_get_serial_sequence('collection_accounts', 'id'), (SELECT MAX(id) FROM collection_accounts));
