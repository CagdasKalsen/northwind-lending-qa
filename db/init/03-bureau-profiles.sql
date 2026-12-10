-- Credit bureau test profiles (fictional).
-- One applicant per profile. The national ID picks the outcome in the mock bureau (mock-bureau/src/server.js).
-- Every customer signs in with <firstname>@mail.com and the password Test1234 (demo only).
--   NW-800-000-001  Olive Hart    : score 700 + OFAC hit          -> MANUAL_REVIEW (never auto-approve)
--   NW-800-000-002  Marcus Bell   : score 780, clean file          -> APPROVED
--   NW-800-000-003  Ruth Keller   : score 520                      -> DECLINED
--   NW-800-000-004  Tomas Varga   : no score, thin file            -> MANUAL_REVIEW
--   NW-800-000-005  Ines Duarte   : bureau takes too long          -> MANUAL_REVIEW, no credit report

INSERT INTO applicants (id, full_name, national_id, date_of_birth, email, password_hash) VALUES
    (7,  'Olive Hart',  'NW-800-000-001', '1985-01-01', 'olive@mail.com',
     'scrypt$dc8d1e153bd48c0aaabeeadcf1fca9a9$d9373ab57b22b647858a3d1b8bc76d4e502549f5d5f559d892cebb9c7e3cd82676c5d62cd930c127cbfbdc79cc8a748ac765dacaf937260d2f508a7ce04484bd'),
    (8,  'Marcus Bell', 'NW-800-000-002', '1985-01-01', 'marcus@mail.com',
     'scrypt$dcbb4b12eba3899714e6e16fddc67103$43d7e54751b0eb3f7b7afa6de6060cb5178c882c87d88fd59e6944e32371ec66d1a31fdb5a4760277cefbf3f431c0fbc5abe55547dba220983fed8a3bc7ed150'),
    (9,  'Ruth Keller', 'NW-800-000-003', '1985-01-01', 'ruth@mail.com',
     'scrypt$eafca595da9ba0f3bf2ec61060c7f1ca$4ceed6a9b028fea2bb22d5dbdde29bc3be453c1f4b221412dc69c4036de8bd402a45888c5155e8bac3b87b01dd670a5f9bf84841c33425aad7a16e833d94a9cd'),
    (10, 'Tomas Varga', 'NW-800-000-004', '1985-01-01', 'tomas@mail.com',
     'scrypt$fa61b1762ab6a96d48ee11167b78ec1b$90b71b6970503fd6abc9b88a98c00048d7504f09129d1c00e4d591ae1331face8756949781255ddc9b6a6ea1157eee2f5ce0a601ac86b78bf60894c68678bcc1'),
    (11, 'Ines Duarte', 'NW-800-000-005', '1985-01-01', 'ines@mail.com',
     'scrypt$4107dd5d65345e19c72c90f3fae18512$d6973ebd124baa6062a718a856f558e68f2fb4cfe744fcceb2254bf4f23eb38caaeda813c996173d8fe8307dc04461ce0a425b5ac61ee636b7fee44bb42131b0');

-- Move the id sequence past the explicit ids above.
SELECT setval(pg_get_serial_sequence('applicants', 'id'), (SELECT MAX(id) FROM applicants));
