-- Demo data for the Northwind Lending site (fictional).
-- Loads once, after 01-schema.sql, when the PostgreSQL volume is first created.
-- Customers cover the different situations a loan portfolio has:
--   Alex Morgan   : several loans (approved, in review, declined), with payments and a collection account
--   Priya Shah    : one approved loan, paying on time
--   Daniel Brooks : only a declined application, so no loans at all
--   Mei Tanaka    : applications still in progress (in review and just submitted)
--   Samuel Ortiz  : no applications yet
--   Lena Novak    : one approved loan in a payment plan, plus a declined application

-- Every customer signs in with <firstname>@mail.com and the password Test1234 (demo only).
-- Password hashes are scrypt$<salt>$<hash>, the format server.js verifies.
INSERT INTO applicants (id, full_name, national_id, date_of_birth, email, password_hash) VALUES
    (1, 'Alex Morgan',   'NW-900-123-456', '1988-04-12', 'alex@mail.com',
     'scrypt$31b1bad4c5c005d9c3f4d70e81378073$09eddb2a1bb0ce8d8b369099aa786ef545ef828e543ac5372fbb4b2bf34d2e473c9acf4ebb60356bce5815c63815f187537337871273da7656553ec91dadeab0'),
    (2, 'Priya Shah',    'NW-900-222-333', '1991-07-30', 'priya@mail.com',
     'scrypt$de996d341d2cd475ba771b068cae68ac$e1ca82f9b84e0e334b94925b147b1d36e9d27d9a0ab033dae4c3a4b78defba93ed4867940fa5391803fe8926a43fcda2b6cab1d8b684cebba56ba1f7a533a53c'),
    (3, 'Daniel Brooks', 'NW-900-333-444', '1979-01-15', 'daniel@mail.com',
     'scrypt$ffcb2438057caba953dd246ff52ffee1$c46a93b3d578eb2eb562329c2061813b45050f435e952ddfe155664a4c9ec9a3097d65b5cf30160950a99d2a20c21843983aa45ec3312b3207ab73227e30436f'),
    (4, 'Mei Tanaka',    'NW-900-444-555', '1995-11-02', 'mei@mail.com',
     'scrypt$9057dd674d40cd91e06ce27d2f42cd01$d523e119b1d36c0c3ba4d811a532552d552f9838d23f555f62ac8b6c5d3c8e6e51a3ee507241716e7c221c36080fbeb14a4fe629853318624203292ed702eaa4'),
    (5, 'Samuel Ortiz',  'NW-900-555-666', '1984-09-21', 'samuel@mail.com',
     'scrypt$3e589f689a95be9e5791998f672a0b07$f2bc5ac050926e397b654669e8663711d7f0ac2e4818aaedb90a74747eac9ca44d906e5b0440792f6c7167296781e5733f78fc3a6985d7eda1646f5f355192b7'),
    (6, 'Lena Novak',    'NW-900-666-777', '1990-03-08', 'lena@mail.com',
     'scrypt$7770357093a8cd7cf2b9666c3a81767c$dd56881c9e861684acdae665cef7c0702fe53f765eaeb8879e65015b75bcc64bd5e9591b292088de5dc4cfb00c54a86b4f57f636206f9bf0a61583a2f8fd0d22');

INSERT INTO loan_applications (id, applicant_id, amount_requested, term_months, status, created_at) VALUES
    -- Alex Morgan
    (1,  1, 5000.00,  36, 'APPROVED',      '2026-11-28 10:15:00+00'),
    (2,  1, 2500.00,  24, 'MANUAL_REVIEW', '2026-12-03 09:40:00+00'),
    (3,  1, 1200.00,  12, 'DECLINED',      '2026-11-20 14:05:00+00'),
    (4,  1, 2000.00,  24, 'APPROVED',      '2026-10-02 11:30:00+00'),
    -- Priya Shah: one approved loan
    (5,  2, 8000.00,  36, 'APPROVED',      '2026-09-15 16:20:00+00'),
    -- Daniel Brooks: declined only
    (6,  3, 15000.00, 48, 'DECLINED',      '2026-11-05 12:00:00+00'),
    -- Mei Tanaka: in progress
    (7,  4, 25000.00, 48, 'MANUAL_REVIEW', '2026-12-04 08:45:00+00'),
    (8,  4,  500.00,  12, 'SUBMITTED',     '2026-12-05 18:10:00+00'),
    -- Lena Novak: approved loan in a payment plan, plus a declined application
    (9,  6, 1000.00,  12, 'APPROVED',      '2026-08-01 09:00:00+00'),
    (10, 6, 4000.00,  24, 'DECLINED',      '2026-10-20 15:30:00+00');

INSERT INTO credit_report_summary (application_id, bureau, score, ofac_hit, exceptions, created_at) VALUES
    (1,  'Mock Bureau', 742, FALSE, NULL,                           '2026-11-28 10:16:00+00'),
    (2,  'Mock Bureau', 690, FALSE, 'Recent late payment on file',  '2026-12-03 09:41:00+00'),
    (3,  'Mock Bureau', 540, FALSE, 'High credit utilisation',      '2026-11-20 14:06:00+00'),
    (4,  'Mock Bureau', 655, FALSE, NULL,                           '2026-10-02 11:31:00+00'),
    (5,  'Mock Bureau', 760, FALSE, NULL,                           '2026-09-15 16:21:00+00'),
    (6,  'Mock Bureau', 580, FALSE, 'Thin credit file',             '2026-11-05 12:01:00+00'),
    (7,  'Mock Bureau', 705, FALSE, 'Income verification pending',  '2026-12-04 08:46:00+00'),
    -- Application 8 has no credit check yet: it was just submitted.
    (9,  'Mock Bureau', 610, FALSE, NULL,                           '2026-08-01 09:01:00+00'),
    (10, 'Mock Bureau', 590, FALSE, 'Recent late payment on file',  '2026-10-20 15:31:00+00');

INSERT INTO payments (application_id, amount, paid_at) VALUES
    -- Alex Morgan
    (1, 310.00, '2026-11-15 08:00:00+00'),
    (1, 310.00, '2026-12-01 08:00:00+00'),
    (4, 200.00, '2026-11-02 08:00:00+00'),
    -- Priya Shah: three monthly payments on an 8000 loan over 36 months
    (5, 222.22, '2026-10-15 08:00:00+00'),
    (5, 222.22, '2026-11-15 08:00:00+00'),
    (5, 222.22, '2026-12-15 08:00:00+00'),
    -- Lena Novak: three payments of 100 on the 1000 loan
    (9, 100.00, '2026-08-15 08:00:00+00'),
    (9, 100.00, '2026-09-15 08:00:00+00'),
    (9, 100.00, '2026-10-15 08:00:00+00');

INSERT INTO collection_accounts (application_id, status, balance, opened_at) VALUES
    (4, 'OPEN',         1640.00, '2026-12-01 09:00:00+00'),
    (9, 'PAYMENT_PLAN',  700.00, '2026-11-01 09:00:00+00');

-- Move each id sequence past the explicit ids above, so new rows do not clash.
SELECT setval(pg_get_serial_sequence('applicants', 'id'), (SELECT MAX(id) FROM applicants));
SELECT setval(pg_get_serial_sequence('loan_applications', 'id'), (SELECT MAX(id) FROM loan_applications));
SELECT setval(pg_get_serial_sequence('credit_report_summary', 'id'), (SELECT MAX(id) FROM credit_report_summary));
SELECT setval(pg_get_serial_sequence('payments', 'id'), (SELECT MAX(id) FROM payments));
SELECT setval(pg_get_serial_sequence('collection_accounts', 'id'), (SELECT MAX(id) FROM collection_accounts));
