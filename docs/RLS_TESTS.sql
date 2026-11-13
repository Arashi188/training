-- ============================================================================
-- CCTSRC RLS / role-permission test suite (per-role coverage)
--
-- HOW TO RUN:
--   Supabase Dashboard -> SQL Editor -> paste THIS WHOLE FILE -> Run.
--   Requires supabase/setup.sql to have been run first (001 + 002).
--   Run the entire file in one go (role/JWT switches are session-level).
--
-- EXPECTED OUTPUT: a series of "NOTICE: PASS: ..." lines and no exception.
-- On the first failed check the script aborts with "FAIL: <label>".
--
-- WHAT IT COVERS: anon, student, admissions, registrar, lecturer (assigned
-- units only), finance, content_editor, super_admin - including:
--   * applications (incl. faith_tradition) visible only to admissions/super_admin
--   * money (invoices/payments/ledger) visible only to finance/super_admin
--   * grades: student own+published, lecturer assigned-unit draft-only,
--     registrar publishes, GPA/CGPA view math (4.0 scale)
--   * attendance late=0.5 summary, lecturer unit scoping
--   * requests submit/withdraw/decide + hold blocks transcript
--   * holds block registration (3.5)
--   * roles cannot be self-assigned; only super_admin assigns
--   * audit log scoping, announcements audience/scheduling, settings counters
--
-- Fixtures use fixed UUIDs, are recreated on every run, and are removed again
-- at the end. If the script aborts on a FAIL, re-running is safe.
-- ============================================================================

create or replace function public.rls_test(p_label text, p_ok boolean)
returns void language plpgsql as $$
begin
  if coalesce(p_ok, false) then
    raise notice 'PASS: %', p_label;
  else
    raise exception 'FAIL: %', p_label;
  end if;
end; $$;
grant execute on function public.rls_test(text, boolean) to anon, authenticated;

-- Fixture IDs (fixed so re-runs are deterministic)
-- users:   SUPER ..101  ADMISSIONS ..102  REGISTRAR ..103  LEC1 ..104
--          LEC2 ..105   FINANCE ..106     EDITOR ..107     ST1 ..108  ST2 ..109
-- content: PGM ..201  SESS ..301/302  UNIT1 ..401  UNIT2 ..402
--          G1 ..501 G2 ..502 G3 ..503 G4 ..504  ATT1-5 ..6xx  APP1 ..701
--          INV1/INV2 ..801/802  PAY1/PAY2 ..901/902  REQ1-3 ..a01-a03
--          ANN1-3/ANNX ..b01-b04  NEWS1-3 ..c01-c03

-- ============================================================================
-- 1) CLEANUP FROM ANY PREVIOUS RUN (as SQL Editor / postgres)
-- ============================================================================
delete from public.grades where unit_id in ('44444444-4444-4444-4444-444444444401','44444444-4444-4444-4444-444444444402');
delete from public.attendance_records where unit_id in ('44444444-4444-4444-4444-444444444401','44444444-4444-4444-4444-444444444402');
delete from public.registrations where user_id in ('11111111-1111-1111-1111-111111111108','11111111-1111-1111-1111-111111111109');
delete from public.student_requests where user_id in ('11111111-1111-1111-1111-111111111108','11111111-1111-1111-1111-111111111109');
delete from public.payments where user_id in ('11111111-1111-1111-1111-111111111108','11111111-1111-1111-1111-111111111109');
delete from public.invoices where id in ('88888888-8888-8888-8888-888888888801','88888888-8888-8888-8888-888888888802');
delete from public.ledger_entries where user_id in ('11111111-1111-1111-1111-111111111108','11111111-1111-1111-1111-111111111109');
delete from public.student_holds where user_id in ('11111111-1111-1111-1111-111111111108','11111111-1111-1111-1111-111111111109');
delete from public.installment_plans where invoice_id in ('88888888-8888-8888-8888-888888888801','88888888-8888-8888-8888-888888888802');
delete from public.scholarship_awards where user_id in ('11111111-1111-1111-1111-111111111108','11111111-1111-1111-1111-111111111109');
delete from public.scholarships where name = 'RLS Test Scholarship';
delete from public.application_checklist where application_id = '77777777-7777-7777-7777-777777777701';
delete from public.application_events where application_id = '77777777-7777-7777-7777-777777777701';
delete from public.applications where id = '77777777-7777-7777-7777-777777777701' or email = 'rls-anon-submit@cct.test';
delete from public.announcements where id in ('bbbbbbbb-bbbb-bbbb-bbbb-bbbb-bbbb-bbbb-bbbb01','bbbbbbbb-bbbb-bbbb-bbbb-bbbb-bbbb-bbbb-bbbb02','bbbbbbbb-bbbb-bbbb-bbbb-bbbb-bbbb-bbbb-bbbb03','bbbbbbbb-bbbb-bbbb-bbbb-bbbb-bbbb-bbbb-bbbb04') or title like 'RLS %';
delete from public.news_posts where slug like 'rls-test%';
delete from public.messages where email in ('rls-anon@test');
delete from public.unit_lecturers where unit_id in ('44444444-4444-4444-4444-444444444401','44444444-4444-4444-4444-444444444402');
delete from public.student_status_history where user_id in ('11111111-1111-1111-1111-111111111108','11111111-1111-1111-1111-111111111109');
delete from public.site_settings where key = 'rls_test_flag';
delete from public.units where id in ('44444444-4444-4444-4444-444444444401','44444444-4444-4444-4444-444444444402');
delete from public.academic_sessions where id in ('33333333-3333-3333-3333-333333333301','33333333-3333-3333-3333-333333333302');
delete from public.programmes where id = '22222222-2222-2222-2222-222222222201';
delete from auth.users where id in (
  '11111111-1111-1111-1111-111111111101','11111111-1111-1111-1111-111111111102',
  '11111111-1111-1111-1111-111111111103','11111111-1111-1111-1111-111111111104',
  '11111111-1111-1111-1111-111111111105','11111111-1111-1111-1111-111111111106',
  '11111111-1111-1111-1111-111111111107','11111111-1111-1111-1111-111111111108',
  '11111111-1111-1111-1111-111111111109');

-- ============================================================================
-- 2) FIXTURES (as SQL Editor / postgres)
-- ============================================================================
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values
 ('00000000-0000-0000-0000-000000000000','11111111-1111-1111-1111-111111111101','authenticated','authenticated','rls-super@cct.test', crypt('RLS-Test-Pass1!', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"full_name":"RLS Super"}', now(), now()),
 ('00000000-0000-0000-0000-000000000000','11111111-1111-1111-1111-111111111102','authenticated','authenticated','rls-admissions@cct.test', crypt('RLS-Test-Pass1!', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"full_name":"RLS Admissions"}', now(), now()),
 ('00000000-0000-0000-0000-000000000000','11111111-1111-1111-1111-111111111103','authenticated','authenticated','rls-registrar@cct.test', crypt('RLS-Test-Pass1!', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"full_name":"RLS Registrar"}', now(), now()),
 ('00000000-0000-0000-0000-000000000000','11111111-1111-1111-1111-111111111104','authenticated','authenticated','rls-lecturer1@cct.test', crypt('RLS-Test-Pass1!', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"full_name":"RLS Lecturer One"}', now(), now()),
 ('00000000-0000-0000-0000-000000000000','11111111-1111-1111-1111-111111111105','authenticated','authenticated','rls-lecturer2@cct.test', crypt('RLS-Test-Pass1!', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"full_name":"RLS Lecturer Two"}', now(), now()),
 ('00000000-0000-0000-0000-000000000000','11111111-1111-1111-1111-111111111106','authenticated','authenticated','rls-finance@cct.test', crypt('RLS-Test-Pass1!', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"full_name":"RLS Finance"}', now(), now()),
 ('00000000-0000-0000-0000-000000000000','11111111-1111-1111-1111-111111111107','authenticated','authenticated','rls-editor@cct.test', crypt('RLS-Test-Pass1!', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"full_name":"RLS Editor"}', now(), now()),
 ('00000000-0000-0000-0000-000000000000','11111111-1111-1111-1111-111111111108','authenticated','authenticated','rls-st1@cct.test', crypt('RLS-Test-Pass1!', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"full_name":"RLS Student One"}', now(), now()),
 ('00000000-0000-0000-0000-000000000000','11111111-1111-1111-1111-111111111109','authenticated','authenticated','rls-st2@cct.test', crypt('RLS-Test-Pass1!', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"full_name":"RLS Student Two"}', now(), now())
on conflict (id) do nothing;

-- Roles + student profile fields (SQL Editor has auth.uid() = null -> trigger allows)
update public.profiles set role = 'super_admin'   where id = '11111111-1111-1111-1111-111111111101';
update public.profiles set role = 'admissions'    where id = '11111111-1111-1111-1111-111111111102';
update public.profiles set role = 'registrar'     where id = '11111111-1111-1111-1111-111111111103';
update public.profiles set role = 'lecturer'      where id = '11111111-1111-1111-1111-111111111104';
update public.profiles set role = 'lecturer'      where id = '11111111-1111-1111-1111-111111111105';
update public.profiles set role = 'finance'       where id = '11111111-1111-1111-1111-111111111106';
update public.profiles set role = 'content_editor' where id = '11111111-1111-1111-1111-111111111107';
update public.profiles
   set role = 'student',
       programme_id = '22222222-2222-2222-2222-222222222201',
       level = '300', track = 'residential', study_mode = 'full_time',
       academic_status = 'active', academic_status_reason = null,
       student_id = null, advisor = null
 where id in ('11111111-1111-1111-1111-111111111108','11111111-1111-1111-1111-111111111109');

insert into public.programmes (id, slug, name, level, semesters, mode)
values ('22222222-2222-2222-2222-222222222201','rls-test-bachelor','RLS Test Bachelor','bachelor',8,'full_time')
on conflict (id) do nothing;

insert into public.academic_sessions (id, name, semester, start_date, end_date, is_current)
values ('33333333-3333-3333-3333-333333333301','RLS Test Session A',1,date '2026-01-01',date '2026-06-30',false),
       ('33333333-3333-3333-3333-333333333302','RLS Test Session B',2,date '2026-07-01',date '2026-12-31',false)
on conflict (id) do nothing;

insert into public.units (id, code, title, programme_id, level, semester, credit_units)
values ('44444444-4444-4444-4444-444444444401','RLS101','RLS Test Unit One','22222222-2222-2222-2222-222222222201','100',1,3),
       ('44444444-4444-4444-4444-444444444402','RLS102','RLS Test Unit Two','22222222-2222-2222-2222-222222222201','100',1,3)
on conflict (id) do nothing;

-- LEC1 assigned to UNIT1 only (LEC2 is assigned later, inside the super_admin test)
insert into public.unit_lecturers (unit_id, lecturer_id)
values ('44444444-4444-4444-4444-444444444401','11111111-1111-1111-1111-111111111104');

-- Registration must happen before invoices (no hold yet) - 3.5 hold rule tested below
insert into public.registrations (user_id, unit_id, session_id, status)
values ('11111111-1111-1111-1111-111111111108','44444444-4444-4444-4444-444444444401','33333333-3333-3333-3333-333333333301','registered');

-- Grades: G1 draft (LEC1's unit), G2/G3 published (totals trigger letter+points)
insert into public.grades (id, unit_id, user_id, session_id, status, total)
values ('55555555-5555-5555-5555-555555555501','44444444-4444-4444-4444-444444444401','11111111-1111-1111-1111-111111111108','33333333-3333-3333-3333-333333333301','draft',82),
       ('55555555-5555-5555-5555-555555555502','44444444-4444-4444-4444-444444444402','11111111-1111-1111-1111-111111111108','33333333-3333-3333-3333-333333333301','published',75),
       ('55555555-5555-5555-5555-555555555503','44444444-4444-4444-4444-444444444401','11111111-1111-1111-1111-111111111109','33333333-3333-3333-3333-333333333301','published',65);

-- Attendance: ST1 = present + absent + late (late counts 0.5 -> 1.5 unexcused), ST2 present
insert into public.attendance_records (id, unit_id, user_id, session_id, date, status)
values ('66666666-6666-6666-6666-666666666601','44444444-4444-4444-4444-444444444401','11111111-1111-1111-1111-111111111108','33333333-3333-3333-3333-333333333301',date '2026-02-02','present'),
       ('66666666-6666-6666-6666-666666666602','44444444-4444-4444-4444-444444444401','11111111-1111-1111-1111-111111111108','33333333-3333-3333-3333-333333333301',date '2026-02-03','absent'),
       ('66666666-6666-6666-6666-666666666603','44444444-4444-4444-4444-444444444401','11111111-1111-1111-1111-111111111108','33333333-3333-3333-3333-333333333301',date '2026-02-04','late'),
       ('66666666-6666-6666-6666-666666666604','44444444-4444-4444-4444-444444444401','11111111-1111-1111-1111-111111111109','33333333-3333-3333-3333-333333333301',date '2026-02-02','present');

-- Application with faith_tradition (email matches ST2 for the admit/link test)
insert into public.applications (id, reference, status, programme_level, mode, name, email, phone, location, faith_tradition, education, background, document_paths, notice_acknowledged_at, valid_until)
values ('77777777-7777-7777-7777-777777777701','RLS-TEST-001','received','bachelor','Online','RLS Test Applicant','rls-st2@cct.test','08000000000','Test City','Christian','{}','RLS background','[]', now(), now() + interval '1 year')
on conflict (id) do nothing;
update public.applications
   set status = 'received', admission_classification = null, classification_notes = null,
       decided_at = null, decided_by = null, linked_user_id = null
 where id = '77777777-7777-7777-7777-777777777701';
insert into public.application_events (application_id, to_status, note)
values ('77777777-7777-7777-7777-777777777701','received','Application submitted');

-- Internal counters (student_id_format deliberately left unset -> tests the
-- documented default CCT/{YYYY}/{SEQ} fallback in generate_student_id)
insert into public.site_settings (key, value)
values ('student_id_seq','{"seq":1}'), ('invoice_seq','{"seq":1}')
on conflict (key) do nothing;

-- Finance: two invoices; INV1 paid in full (releases ST1 hold), INV2 outstanding (ST2 hold)
insert into public.invoices (id, number, user_id, session_id, title, subtotal, total, due_date, status, created_by)
values ('88888888-8888-8888-8888-888888888801','RLS-INV-001','11111111-1111-1111-1111-111111111108','33333333-3333-3333-3333-333333333301','RLS Test Tuition A',50000,50000,date '2026-03-01','unpaid','11111111-1111-1111-1111-111111111106'),
       ('88888888-8888-8888-8888-888888888802','RLS-INV-002','11111111-1111-1111-1111-111111111109','33333333-3333-3333-3333-333333333301','RLS Test Tuition B',30000,30000,date '2026-03-01','unpaid','11111111-1111-1111-1111-111111111106')
on conflict (id) do nothing;

insert into public.payments (id, invoice_id, user_id, amount, paid_at, reference, receipt_number, method, recorded_by)
values ('99999999-9999-9999-9999-999999999901','88888888-8888-8888-8888-888888888801','11111111-1111-1111-1111-111111111108',50000,date '2026-02-15','RLS-REF-001','RLS-RCPT-001','bank_transfer','11111111-1111-1111-1111-111111111106')
on conflict (id) do nothing;

-- Requests: appeal for ST1 (unit-linked, decided by registrar in-section)
insert into public.student_requests (id, user_id, request_type, unit_id, subject, details, status, submitted_at, due_at)
values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa01','11111111-1111-1111-1111-111111111108','appeal','44444444-4444-4444-4444-444444444401','RLS Test Appeal','Please regrade','submitted', now() - interval '2 days', now() + interval '13 days')
on conflict (id) do nothing;

-- Announcements (published + scheduled) and news (published + draft)
insert into public.announcements (id, title, body, audience, pinned, published_at)
values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbb-bbbb-bbbb-bbbb01','RLS Test Published','Body','all',true, now() - interval '1 day'),
       ('bbbbbbbb-bbbb-bbbb-bbbb-bbbb-bbbb-bbbb-bbbb02','RLS Test Scheduled','Body','all',false, now() + interval '1 day')
on conflict (id) do nothing;

insert into public.news_posts (id, slug, title, excerpt, body, is_published, published_at)
values ('cccccccc-cccc-cccc-cccc-cccccccccccc01','rls-test-news','RLS Test News','ex','body',true, now() - interval '1 day'),
       ('cccccccc-cccc-cccc-cccc-cccccccccccc02','rls-test-news-draft','RLS Test Draft','ex','body',false,null)
on conflict (id) do nothing;

-- History table starts clean for deterministic counts
delete from public.student_status_history where user_id in ('11111111-1111-1111-1111-111111111108','11111111-1111-1111-1111-111111111109');

-- Fixture sanity (as postgres - exercises the finance automation end to end)
do $$
declare v numeric; s text; n int;
begin
  select paid, status into v, s from public.invoices where id = '88888888-8888-8888-8888-888888888801';
  perform public.rls_test('fixture: INV1 paid in full by trigger', v = 50000 and s = 'paid');
  select count(*) into n from public.student_holds where user_id = '11111111-1111-1111-1111-111111111108' and active;
  perform public.rls_test('fixture: ST1 balance hold released after payment', n = 0);
  select count(*) into n from public.student_holds where user_id = '11111111-1111-1111-1111-111111111109' and active;
  perform public.rls_test('fixture: ST2 balance hold active while unpaid', n = 1);
  select count(*) into n from public.ledger_entries where user_id = '11111111-1111-1111-1111-111111111108';
  perform public.rls_test('fixture: ST1 ledger has charge + payment', n = 2);
end $$;

-- Hold blocks registration (prospectus 3.5) - ST2 has an active hold
do $$
declare ok boolean := false;
begin
  begin
    insert into public.registrations (user_id, unit_id, session_id, status)
    values ('11111111-1111-1111-1111-111111111109','44444444-4444-4444-4444-444444444401','33333333-3333-3333-3333-333333333301','registered');
  exception when others then
    ok := sqlerrm like 'Registration blocked%';
  end;
  perform public.rls_test('hold blocks registration (3.5)', ok);
end $$;

-- ============================================================================
-- 3) ANON
-- ============================================================================
set role anon;
do $$
declare n int; j jsonb;
begin
  select count(*) into n from public.applications;
  perform public.rls_test('anon sees no applications', n = 0);
  select count(*) into n from public.grades;
  perform public.rls_test('anon sees no grades', n = 0);
  select count(*) into n from public.audit_log;
  perform public.rls_test('anon sees no audit rows', n = 0);
  select count(*) into n from public.site_settings where key in ('student_id_seq','invoice_seq');
  perform public.rls_test('anon cannot see internal counters', n = 0);
  select count(*) into n from public.news_posts where slug like 'rls-test%';
  perform public.rls_test('anon sees only published news (1 of 2)', n = 1);
  select count(*) into n from public.announcements where title like 'RLS Test%';
  perform public.rls_test('anon sees only due announcements (1 of 2)', n = 1);

  j := public.submit_application(jsonb_build_object(
    'acknowledged','true','programmeLevel','Bachelor','mode','Online','name','RLS Anon',
    'email','rls-anon-submit@cct.test','phone','0800','location','Lagos',
    'education','{}','background','bg','faith','','docs','[]'));
  perform public.rls_test('anon submit_application RPC works (honeypot kept)',
    j->>'status' = 'received' and (j->>'reference') like 'CCT-%');

  j := public.application_status('RLS-TEST-001', 'wrong@cct.test');
  perform public.rls_test('application_status wrong email -> not found', (j->>'found') = 'false');
  j := public.application_status('RLS-TEST-001', 'rls-st2@cct.test');
  perform public.rls_test('application_status matching email -> found', (j->>'found') = 'true');

  insert into public.messages (type, name, email, subject, body, status)
  values ('contact','RLS Anon','rls-anon@test','hello','hi','new');
  perform public.rls_test('anon contact message insert allowed', true);
  select count(*) into n from public.messages where email = 'rls-anon@test';
  perform public.rls_test('anon cannot read messages', n = 0);
end $$;
reset role;

-- ============================================================================
-- 4) STUDENT (ST1)
-- ============================================================================
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111108';
set request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111108","role":"authenticated"}';
set role authenticated;
do $$
declare n int; v numeric; ok boolean; vr text;
begin
  select count(*) into n from public.grades where user_id = '11111111-1111-1111-1111-111111111108';
  perform public.rls_test('student sees own published grades only (1)', n = 1);
  select count(*) into n from public.grades where user_id = '11111111-1111-1111-1111-111111111109';
  perform public.rls_test('student sees no other students grades', n = 0);
  select count(*) into n from public.grades where status = 'draft';
  perform public.rls_test('student sees no draft grades', n = 0);

  v := -1;
  select gpa into v from public.student_gpa
   where session_id = '33333333-3333-3333-3333-333333333301'
     and user_id = '11111111-1111-1111-1111-111111111108';
  perform public.rls_test('student GPA view = 3.0 (B, 3 credits, 4.0 scale)', v = 3.0);
  select count(*) into n from public.student_gpa where user_id = '11111111-1111-1111-1111-111111111109';
  perform public.rls_test('student GPA view hides other students', n = 0);

  select count(*) into n from public.attendance_records where user_id = '11111111-1111-1111-1111-111111111108';
  perform public.rls_test('student sees own attendance only (3)', n = 3);
  select count(*) into n from public.attendance_records where user_id = '11111111-1111-1111-1111-111111111109';
  perform public.rls_test('student sees no other attendance', n = 0);

  select count(*) into n from public.applications;
  perform public.rls_test('student cannot see applications (faith isolation)', n = 0);

  select count(*) into n from public.invoices;
  perform public.rls_test('student sees own invoices only (1)', n = 1);
  select count(*) into n from public.payments;
  perform public.rls_test('student sees own payments only (1)', n = 1);
  select count(*) into n from public.student_holds where active;
  perform public.rls_test('student sees no active hold of own', n = 0);

  select count(*) into n from public.student_requests;
  perform public.rls_test('student sees own requests only', n = 1);
  select count(*) into n from public.audit_log;
  perform public.rls_test('student cannot read audit log', n = 0);

  -- self-assignment must be rejected by trigger
  ok := false;
  begin
    update public.profiles set role = 'super_admin' where id = '11111111-1111-1111-1111-111111111108';
  exception when others then
    ok := sqlerrm like 'Roles can only be assigned%';
  end;
  perform public.rls_test('student cannot self-assign role (trigger)', ok);
  select role into vr from public.profiles where id = '11111111-1111-1111-1111-111111111108';
  perform public.rls_test('role still student after attempt', vr = 'student');

  -- student cannot insert grades (RLS)
  ok := false;
  begin
    insert into public.grades (unit_id, user_id, session_id, status, total)
    values ('44444444-4444-4444-4444-444444444401','11111111-1111-1111-1111-111111111108','33333333-3333-3333-3333-333333333301','draft',50);
  exception when others then
    ok := sqlerrm like '%row-level security%' or sqlerrm like 'permission denied%';
  end;
  perform public.rls_test('student cannot insert grades (RLS)', ok);

  -- submit + withdraw own request
  insert into public.student_requests (id, user_id, request_type, subject, details, status)
  values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa02','11111111-1111-1111-1111-111111111108','excused_absence','RLS Excused','Flu','submitted')
  on conflict (id) do nothing;
  update public.student_requests set status = 'withdrawn'
   where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa02';
  select status into vr from public.student_requests where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa02';
  perform public.rls_test('student can withdraw own submitted request', vr = 'withdrawn');

  -- transcript allowed only without hold (ST1 paid up)
  insert into public.student_requests (id, user_id, request_type, subject, details, status)
  values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa03','11111111-1111-1111-1111-111111111108','transcript','RLS Transcript','Please issue','submitted')
  on conflict (id) do nothing;
  perform public.rls_test('student without hold can request transcript', true);
end $$;
reset role;

-- ST2 has an active balance hold -> transcript request must be blocked (3.5)
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111109';
set request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111109","role":"authenticated"}';
set role authenticated;
do $$
declare ok boolean := false;
begin
  begin
    insert into public.student_requests (id, user_id, request_type, subject, details, status)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa04','11111111-1111-1111-1111-111111111109','transcript','RLS Blocked','Should fail','submitted');
  exception when others then
    ok := sqlerrm like 'Transcript request blocked%';
  end;
  perform public.rls_test('hold blocks transcript request (3.5)', ok);
end $$;
reset role;

-- ============================================================================
-- 5) ADMISSIONS
-- ============================================================================
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111102';
set request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111102","role":"authenticated"}';
set role authenticated;
do $$
declare n int; j jsonb; vf text; sid text; ok boolean;
begin
  select count(*) into n from public.applications;
  perform public.rls_test('admissions sees applications', n >= 1);
  select faith_tradition into vf from public.applications where id = '77777777-7777-7777-7777-777777777701';
  perform public.rls_test('admissions sees faith_tradition', vf = 'Christian');

  insert into public.application_checklist (application_id, item_key, label)
  values ('77777777-7777-7777-7777-777777777701','form','Completed application form')
  on conflict (application_id, item_key) do nothing;
  update public.application_checklist set done = true
   where application_id = '77777777-7777-7777-7777-777777777701' and item_key = 'form';
  select count(*) into n from public.application_checklist where done;
  perform public.rls_test('admissions manages checklist (2.1)', n >= 1);

  update public.applications set status = 'interview' where id = '77777777-7777-7777-7777-777777777701';
  select count(*) into n from public.applications where status = 'interview';
  perform public.rls_test('admissions runs status workflow', n = 1);

  -- set_application_status RPC (003): display label -> stored value
  j := public.set_application_status('RLS-TEST-001', 'Documents needed', 'missing transcript');
  perform public.rls_test('set_application_status normalises display label (003)',
    (j->>'status') = 'documents_needed' and (j->>'from_status') = 'interview');
  select count(*) into n from public.applications
   where id = '77777777-7777-7777-7777-777777777701' and status = 'documents_needed';
  perform public.rls_test('status persisted by set_application_status', n = 1);
  select count(*) into n from public.application_events
   where application_id = '77777777-7777-7777-7777-777777777701' and to_status = 'documents_needed';
  perform public.rls_test('status change writes application_events', n >= 1);

  -- admitting must go through admit_application (it creates the student record)
  ok := false;
  begin
    j := public.set_application_status('RLS-TEST-001', 'admitted', null);
  exception when others then
    ok := sqlerrm like 'Use admit_application%';
  end;
  perform public.rls_test('set_application_status refuses admitted (003)', ok);

  -- denial (2.2): classification + one-year re-application bar
  j := public.set_application_status('RLS-TEST-001', 'Denied', 'requirements not met');
  perform public.rls_test('set_application_status accepts Denied (003)', (j->>'status') = 'denied');
  select count(*) into n from public.applications
   where id = '77777777-7777-7777-7777-777777777701'
     and status = 'denied' and admission_classification = 'denied'
     and denied_until > now() + interval '300 days' and decided_at is not null;
  perform public.rls_test('denial records classification + 1-year bar (2.2)', n = 1);
  j := public.set_application_status('RLS-TEST-001', 'Under review', null);
  perform public.rls_test('status can move back after denial (003)', (j->>'status') = 'under_review');

  -- Admit -> student ID with configurable format (default CCT/{YYYY}/{SEQ})
  j := public.admit_application('77777777-7777-7777-7777-777777777701','unconditional','RLS test admit');
  perform public.rls_test('admit_application issues student id (2.2)',
    (j->>'student_id') ~ '^CCT/[0-9]{4}/[0-9]{4}$');
  select student_id into sid from public.profiles where id = '11111111-1111-1111-1111-111111111109';
  perform public.rls_test('admitted applicant profile linked with student id',
    sid ~ '^CCT/[0-9]{4}/[0-9]{4}$');
  select count(*) into n from public.applications
   where id = '77777777-7777-7777-7777-777777777701' and status = 'admitted'
     and admission_classification = 'unconditional' and decided_by is not null;
  perform public.rls_test('application marked admitted + classified', n = 1);

  -- no money, no grades for admissions
  select count(*) into n from public.invoices;
  perform public.rls_test('admissions cannot see invoices', n = 0);
  select count(*) into n from public.payments;
  perform public.rls_test('admissions cannot see payments', n = 0);
  select count(*) into n from public.grades;
  perform public.rls_test('admissions cannot see grades', n = 0);

  -- grades publish attempt: no matching policy -> 0 rows
  update public.grades set status = 'published' where id = '55555555-5555-5555-5555-555555555501';
  get diagnostics n = row_count;
  perform public.rls_test('admissions cannot publish grades', n = 0);
end $$;
reset role;

-- ============================================================================
-- 6) REGISTRAR
-- ============================================================================
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111103';
set request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111103","role":"authenticated"}';
set role authenticated;
do $$
declare n int; v numeric; ok boolean; vr text; j jsonb;
begin
  select count(*) into n from public.grades;
  perform public.rls_test('registrar sees all grades incl. drafts (3)', n = 3);

  update public.grades set status = 'published'
   where id = '55555555-5555-5555-5555-555555555501';
  get diagnostics n = row_count;
  perform public.rls_test('registrar can publish drafts', n = 1);

  v := -1;
  select gpa into v from public.student_gpa
   where session_id = '33333333-3333-3333-3333-333333333301'
     and user_id = '11111111-1111-1111-1111-111111111108';
  perform public.rls_test('GPA recomputes after publish (A 4.0 + B 3.0 = 3.5)', v = 3.5);
  v := -1;
  select cgpa into v from public.student_cgpa where user_id = '11111111-1111-1111-1111-111111111108';
  perform public.rls_test('CGPA view = 3.5 on 4.0 scale', v = 3.5);

  select count(*) into n from public.profiles where role = 'student';
  perform public.rls_test('registrar sees student directory', n >= 2);

  select count(*) into n from public.student_requests;
  perform public.rls_test('registrar sees all requests', n >= 3);

  -- decide the appeal (handler + decision notes for deadline tracking)
  update public.student_requests
     set status = 'approved', handler_id = '11111111-1111-1111-1111-111111111103',
         decision_notes = 'RLS test approval', decided_at = now()
   where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa01';
  get diagnostics n = row_count;
  perform public.rls_test('registrar decides requests', n = 1);

  -- academic status change -> auto history (3.4)
  update public.profiles set academic_status = 'interrupted',
         academic_status_reason = 'RLS test leave of absence'
   where id = '11111111-1111-1111-1111-111111111108';
  select count(*) into n from public.student_status_history
   where user_id = '11111111-1111-1111-1111-111111111108';
  perform public.rls_test('status change recorded in history (3.4)', n = 1);
  update public.profiles set academic_status = 'active', academic_status_reason = null
   where id = '11111111-1111-1111-1111-111111111108';
  select count(*) into n from public.student_status_history
   where user_id = '11111111-1111-1111-1111-111111111108';
  perform public.rls_test('reactivation appends history row', n = 2);

  -- attendance write (restore value immediately so later summary checks hold)
  update public.attendance_records set status = 'excused'
   where id = '66666666-6666-6666-6666-666666666601';
  get diagnostics n = row_count;
  perform public.rls_test('registrar can update attendance', n = 1);
  update public.attendance_records set status = 'present'
   where id = '66666666-6666-6666-6666-666666666601';

  -- no money, no applications for registrar
  select count(*) into n from public.invoices;
  perform public.rls_test('registrar cannot see invoices', n = 0);
  select count(*) into n from public.payments;
  perform public.rls_test('registrar cannot see payments', n = 0);
  select count(*) into n from public.applications;
  perform public.rls_test('registrar cannot see applications (faith isolation)', n = 0);

  -- registrar cannot drive the admissions workflow either (003)
  ok := false;
  begin
    j := public.set_application_status('RLS-TEST-001', 'Interview', null);
  exception when others then
    ok := sqlerrm like 'Not authorized%';
  end;
  perform public.rls_test('registrar cannot call set_application_status (003)', ok);

  -- registrar cannot assign roles (only super_admin; trigger blocks)
  ok := false;
  begin
    update public.profiles set role = 'finance'
     where id = '11111111-1111-1111-1111-111111111105';
  exception when others then
    ok := sqlerrm like 'Roles can only be assigned%';
  end;
  perform public.rls_test('registrar cannot assign roles (trigger)', ok);
  select role into vr from public.profiles where id = '11111111-1111-1111-1111-111111111105';
  perform public.rls_test('LEC2 role unchanged after registrar attempt', vr = 'lecturer');

  -- registrar cannot create announcements (content_editor/super_admin only)
  ok := false;
  begin
    insert into public.announcements (id, title, body, audience)
    values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbb-bbbb-bbbb-bbbb04','RLS Registrar Blocked','x','all');
  exception when others then
    ok := sqlerrm like '%row-level security%' or sqlerrm like 'permission denied%';
  end;
  perform public.rls_test('registrar cannot create announcements (RLS)', ok);
end $$;
reset role;

-- Student re-read: sees the decided request (status tracking in portal)
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111108';
set request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111108","role":"authenticated"}';
set role authenticated;
do $$
declare vr text; n int;
begin
  select status into vr from public.student_requests
   where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa01';
  perform public.rls_test('student tracks request decision status', vr = 'approved');
  select count(*) into n from public.student_requests;
  perform public.rls_test('student sees own 3 requests after decisions', n = 3);
end $$;
reset role;

-- ============================================================================
-- 7) LECTURER (LEC1 - assigned to UNIT1 only)
-- ============================================================================
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111104';
set request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111104","role":"authenticated"}';
set role authenticated;
do $$
declare n int; ok boolean; v numeric;
begin
  select count(*) into n from public.grades;
  perform public.rls_test('lecturer sees assigned-unit grades only (2)', n = 2);
  select count(*) into n from public.grades where unit_id = '44444444-4444-4444-4444-444444444402';
  perform public.rls_test('lecturer sees no grades from unassigned unit', n = 0);

  select count(*) into n from public.attendance_records;
  perform public.rls_test('lecturer sees assigned-unit attendance (4)', n = 4);

  v := -1;
  select unexcused_equivalent into v from public.attendance_summary
   where unit_id = '44444444-4444-4444-4444-444444444401'
     and user_id = '11111111-1111-1111-1111-111111111108';
  perform public.rls_test('late counts 0.5 (1 absent + 1 late = 1.5)', v = 1.5);

  -- draft insert for assigned unit allowed
  insert into public.grades (id, unit_id, user_id, session_id, status, total)
  values ('55555555-5555-5555-5555-555555555504','44444444-4444-4444-4444-444444444401','11111111-1111-1111-1111-111111111108','33333333-3333-3333-3333-333333333302','draft',88)
  on conflict (id) do nothing;
  perform public.rls_test('lecturer can insert draft for assigned unit', true);

  -- draft insert for unassigned unit blocked by RLS
  ok := false;
  begin
    insert into public.grades (unit_id, user_id, session_id, status, total)
    values ('44444444-4444-4444-4444-444444444402','11111111-1111-1111-1111-111111111109','33333333-3333-3333-3333-333333333302','draft',60);
  exception when others then
    ok := sqlerrm like '%row-level security%' or sqlerrm like 'permission denied%';
  end;
  perform public.rls_test('lecturer cannot insert grades for unassigned unit', ok);

  -- cannot publish own draft (WITH CHECK status = draft)
  ok := false;
  begin
    update public.grades set status = 'published'
     where id = '55555555-5555-5555-5555-555555555504';
  exception when others then
    ok := sqlerrm like '%row-level security%' or sqlerrm like 'permission denied%';
  end;
  if not ok then
    get diagnostics n = row_count;
    ok := (n = 0);
  end if;
  perform public.rls_test('lecturer cannot publish (draft-only, registrar publishes)', ok);

  -- attendance write: assigned unit OK, unassigned blocked
  insert into public.attendance_records (id, unit_id, user_id, session_id, date, status)
  values ('66666666-6666-6666-6666-666666666605','44444444-4444-4444-4444-444444444401','11111111-1111-1111-1111-111111111108','33333333-3333-3333-3333-333333333301',date '2026-02-05','present')
  on conflict (unit_id, user_id, date) do update set status = 'present';
  perform public.rls_test('lecturer can record attendance for assigned unit', true);

  ok := false;
  begin
    insert into public.attendance_records (unit_id, user_id, session_id, date, status)
    values ('44444444-4444-4444-4444-444444444402','11111111-1111-1111-1111-111111111108','33333333-3333-3333-3333-333333333301',date '2026-02-06','present');
  exception when others then
    ok := sqlerrm like '%row-level security%' or sqlerrm like 'permission denied%';
  end;
  perform public.rls_test('lecturer cannot record attendance for unassigned unit', ok);

  -- requests scoped to own units (only the unit-linked appeal is visible)
  select count(*) into n from public.student_requests;
  perform public.rls_test('lecturer sees only unit-linked requests (1)', n = 1);

  -- own assignment + no money + audit scoping
  select count(*) into n from public.unit_lecturers where lecturer_id = '11111111-1111-1111-1111-111111111104';
  perform public.rls_test('lecturer sees own unit assignments (1)', n = 1);
  select count(*) into n from public.invoices;
  perform public.rls_test('lecturer cannot see invoices', n = 0);
  select count(*) into n from public.audit_log where entity = 'payments';
  perform public.rls_test('lecturer audit excludes finance entities', n = 0);
  select count(*) into n from public.audit_log where entity = 'grades';
  perform public.rls_test('lecturer audit includes grades rows', n > 0);
end $$;
reset role;

-- ============================================================================
-- 8) FINANCE
-- ============================================================================
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111106';
set request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111106","role":"authenticated"}';
set role authenticated;
do $$
declare n int; vs text; vn numeric; ok boolean;
begin
  select count(*) into n from public.invoices where user_id in ('11111111-1111-1111-1111-111111111108','11111111-1111-1111-1111-111111111109');
  perform public.rls_test('finance sees both invoices', n = 2);
  select count(*) into n from public.payments where user_id in ('11111111-1111-1111-1111-111111111108','11111111-1111-1111-1111-111111111109');
  perform public.rls_test('finance sees payments', n = 1);
  select count(*) into n from public.ledger_entries where user_id in ('11111111-1111-1111-1111-111111111108','11111111-1111-1111-1111-111111111109');
  perform public.rls_test('finance sees ledger (charge + payment + charge)', n = 3);
  select count(*) into n from public.fee_schedule;
  perform public.rls_test('finance sees seeded fee schedule (3.5)', n >= 1);
  select count(*) into n from public.scholarships;
  perform public.rls_test('finance sees seeded scholarships (3.5)', n >= 1);

  -- manual payment (reference/date/amount/receipt no.)
  insert into public.payments (id, invoice_id, user_id, amount, paid_at, reference, receipt_number, method, recorded_by)
  values ('99999999-9999-9999-9999-999999999902','88888888-8888-8888-8888-888888888802','11111111-1111-1111-1111-111111111109',10000,date '2026-02-20','RLS-REF-002','RLS-RCPT-002','cash','11111111-1111-1111-1111-111111111106')
  on conflict (id) do nothing;
  select status, paid into vs, vn from public.invoices where id = '88888888-8888-8888-8888-888888888802';
  perform public.rls_test('invoice status recomputes to partial', vs = 'partial' and vn = 10000);

  -- installment plan (3-4 interest-free installments)
  insert into public.installment_plans (invoice_id, installments, schedule, created_by)
  values ('88888888-8888-8888-8888-888888888802', 3,
    '[{"due":"2026-03-01","amount":6666.67},{"due":"2026-04-01","amount":6666.67},{"due":"2026-05-01","amount":6666.66}]'::jsonb,
    '11111111-1111-1111-1111-111111111106');
  perform public.rls_test('finance creates 3-installment plan', true);

  insert into public.scholarships (name, criteria, percent)
  values ('RLS Test Scholarship','Testing - 25% of maintenance fees', 25)
  on conflict (name) do nothing;
  perform public.rls_test('finance creates scholarship', true);

  -- hold remains while balance outstanding (ST2: 30000 - 10000 = 20000)
  select count(*) into n from public.student_holds
   where user_id = '11111111-1111-1111-1111-111111111109' and active;
  perform public.rls_test('hold persists while balance outstanding', n = 1);

  -- finance cannot see applications/requests/grades
  select count(*) into n from public.applications;
  perform public.rls_test('finance cannot see applications (faith isolation)', n = 0);
  select count(*) into n from public.student_requests;
  perform public.rls_test('finance cannot see requests', n = 0);
  select count(*) into n from public.grades;
  perform public.rls_test('finance cannot see grades', n = 0);

  -- finance cannot decide requests (0 rows, no policy)
  update public.student_requests set status = 'denied'
   where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa01';
  get diagnostics n = row_count;
  perform public.rls_test('finance cannot decide requests', n = 0);

  -- finance cannot touch grades (0 rows)
  update public.grades set status = 'draft'
   where id = '55555555-5555-5555-5555-555555555501';
  get diagnostics n = row_count;
  perform public.rls_test('finance cannot change grades', n = 0);

  -- audit scoping: finance sees payment audit rows
  select count(*) into n from public.audit_log where entity = 'payments';
  perform public.rls_test('finance audit includes payments', n > 0);
end $$;
reset role;

-- ============================================================================
-- 9) CONTENT EDITOR
-- ============================================================================
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111107';
set request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111107","role":"authenticated"}';
set role authenticated;
do $$
declare n int; ok boolean;
begin
  -- announcements CRUD (audience targeting + scheduling live here)
  insert into public.announcements (id, title, body, audience, programme_id, level, pinned, published_at)
  values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbb-bbbb-bbbb-bbbb03','RLS Test Editor Insert','x','level',null,'300',false,null)
  on conflict (id) do nothing;
  select count(*) into n from public.announcements where id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbb-bbbb-bbbb-bbbb03';
  perform public.rls_test('content_editor can create announcements', n = 1);

  -- scheduled + published visibility for staff (sees both RLS Test rows + own)
  select count(*) into n from public.announcements where title like 'RLS Test%';
  perform public.rls_test('staff sees scheduled + published announcements', n >= 2);

  -- news draft visible to staff, hidden from public (asserted in anon section)
  select count(*) into n from public.news_posts where slug like 'rls-test%' and not is_published;
  perform public.rls_test('staff sees news drafts', n = 1);
  insert into public.news_posts (id, slug, title, excerpt, body, is_published, published_at)
  values ('cccccccc-cccc-cccc-cccc-cccccccccccc03','rls-test-editor-news','RLS Editor News','ex','body',false,null)
  on conflict (id) do nothing;
  delete from public.news_posts where id = 'cccccccc-cccc-cccc-cccc-cccccccccccc03';
  perform public.rls_test('content_editor can write news', true);

  -- inbox
  select count(*) into n from public.messages;
  perform public.rls_test('content_editor sees inbox messages', n >= 1);
  update public.messages set status = 'read' where email = 'rls-anon@test';
  perform public.rls_test('content_editor can update messages', true);

  -- settings write
  insert into public.site_settings (key, value)
  values ('rls_test_flag', '{"ok":true}')
  on conflict (key) do update set value = excluded.value;
  delete from public.site_settings where key = 'rls_test_flag';
  perform public.rls_test('content_editor can write settings', true);

  -- no money / no applications / no grades
  select count(*) into n from public.invoices;
  perform public.rls_test('content_editor cannot see invoices', n = 0);
  select count(*) into n from public.applications;
  perform public.rls_test('content_editor cannot see applications', n = 0);
  select count(*) into n from public.grades;
  perform public.rls_test('content_editor cannot see grades', n = 0);
  select count(*) into n from public.audit_log where entity = 'payments';
  perform public.rls_test('content_editor audit excludes finance entities', n = 0);

  -- content_editor cannot publish grades (0 rows)
  update public.grades set status = 'published'
   where id = '55555555-5555-5555-5555-555555555501';
  get diagnostics n = row_count;
  perform public.rls_test('content_editor cannot change grades', n = 0);

  -- remove the announcement created above (keeps re-runs deterministic)
  delete from public.announcements where id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbb-bbbb-bbbb-bbbb03';
end $$;
reset role;

-- ============================================================================
-- 10) SUPER ADMIN (all modules + role assignment by email)
-- ============================================================================
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111101';
set request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111101","role":"authenticated"}';
set role authenticated;
do $$
declare n int; vr text; ok boolean; j jsonb;
begin
  select count(*) into n from public.applications;
  perform public.rls_test('super_admin sees applications', n >= 1);
  select count(*) into n from public.payments;
  perform public.rls_test('super_admin sees payments', n >= 1);
  select count(*) into n from public.invoices;
  perform public.rls_test('super_admin sees invoices', n >= 1);
  select count(*) into n from public.audit_log;
  perform public.rls_test('super_admin sees full audit log', n > 0);
  select count(*) into n from public.profiles where role <> 'student';
  perform public.rls_test('super_admin sees staff directory', n >= 7);

  -- assign role by email (positive path), then restore
  update public.profiles set role = 'registrar'
   where lower(email) = 'rls-lecturer2@cct.test';
  select role into vr from public.profiles where id = '11111111-1111-1111-1111-111111111105';
  perform public.rls_test('super_admin assigns role by email', vr = 'registrar');
  update public.profiles set role = 'lecturer'
   where lower(email) = 'rls-lecturer2@cct.test';
  select role into vr from public.profiles where id = '11111111-1111-1111-1111-111111111105';
  perform public.rls_test('role restored after assignment', vr = 'lecturer');

  -- no self-assignment, even for super_admin
  ok := false;
  begin
    update public.profiles set role = 'finance'
     where id = '11111111-1111-1111-1111-111111111101';
  exception when others then
    ok := sqlerrm like 'Roles can only be assigned%';
  end;
  perform public.rls_test('super_admin cannot change own role (no self-assign)', ok);
  select role into vr from public.profiles where id = '11111111-1111-1111-1111-111111111101';
  perform public.rls_test('own role still super_admin', vr = 'super_admin');

  -- assign lecturer to a unit (used by Academics module)
  insert into public.unit_lecturers (unit_id, lecturer_id)
  values ('44444444-4444-4444-4444-444444444402','11111111-1111-1111-1111-111111111105');
  perform public.rls_test('super_admin assigns lecturer to unit', true);
end $$;
reset role;

-- ============================================================================
-- 11) LECTURER 2 AFTER ASSIGNMENT (scoping follows unit_lecturers)
-- ============================================================================
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111105';
set request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111105","role":"authenticated"}';
set role authenticated;
do $$
declare n int;
begin
  select count(*) into n from public.grades where unit_id = '44444444-4444-4444-4444-444444444402';
  perform public.rls_test('newly assigned lecturer sees that units grades (1)', n = 1);
  select count(*) into n from public.grades where unit_id = '44444444-4444-4444-4444-444444444401';
  perform public.rls_test('newly assigned lecturer sees no other units grades', n = 0);
  select count(*) into n from public.unit_lecturers where lecturer_id = '11111111-1111-1111-1111-111111111105';
  perform public.rls_test('lecturer sees own assignment after grant (1)', n = 1);
end $$;
reset role;

-- ============================================================================
-- 12) FINAL CLEANUP (removes all fixtures)
-- ============================================================================
delete from public.grades where unit_id in ('44444444-4444-4444-4444-444444444401','44444444-4444-4444-4444-444444444402');
delete from public.attendance_records where unit_id in ('44444444-4444-4444-4444-444444444401','44444444-4444-4444-4444-444444444402');
delete from public.registrations where user_id in ('11111111-1111-1111-1111-111111111108','11111111-1111-1111-1111-111111111109');
delete from public.student_requests where user_id in ('11111111-1111-1111-1111-111111111108','11111111-1111-1111-1111-111111111109');
delete from public.payments where user_id in ('11111111-1111-1111-1111-111111111108','11111111-1111-1111-1111-111111111109');
delete from public.invoices where id in ('88888888-8888-8888-8888-888888888801','88888888-8888-8888-8888-888888888802');
delete from public.ledger_entries where user_id in ('11111111-1111-1111-1111-111111111108','11111111-1111-1111-1111-111111111109');
delete from public.student_holds where user_id in ('11111111-1111-1111-1111-111111111108','11111111-1111-1111-1111-111111111109');
delete from public.installment_plans where invoice_id in ('88888888-8888-8888-8888-888888888801','88888888-8888-8888-8888-888888888802');
delete from public.scholarships where name = 'RLS Test Scholarship';
delete from public.application_checklist where application_id = '77777777-7777-7777-7777-777777777701';
delete from public.application_events where application_id = '77777777-7777-7777-7777-777777777701';
delete from public.applications where id = '77777777-7777-7777-7777-777777777701' or email = 'rls-anon-submit@cct.test';
delete from public.announcements where id in ('bbbbbbbb-bbbb-bbbb-bbbb-bbbb-bbbb-bbbb-bbbb01','bbbbbbbb-bbbb-bbbb-bbbb-bbbb-bbbb-bbbb-bbbb02','bbbbbbbb-bbbb-bbbb-bbbb-bbbb-bbbb-bbbb-bbbb03','bbbbbbbb-bbbb-bbbb-bbbb-bbbb-bbbb-bbbb-bbbb04') or title like 'RLS %';
delete from public.news_posts where slug like 'rls-test%';
delete from public.messages where email in ('rls-anon@test');
delete from public.unit_lecturers where unit_id in ('44444444-4444-4444-4444-444444444401','44444444-4444-4444-4444-444444444402');
delete from public.student_status_history where user_id in ('11111111-1111-1111-1111-111111111108','11111111-1111-1111-1111-111111111109');
delete from public.site_settings where key = 'rls_test_flag';
delete from public.units where id in ('44444444-4444-4444-4444-444444444401','44444444-4444-4444-4444-444444444402');
delete from public.academic_sessions where id in ('33333333-3333-3333-3333-333333333301','33333333-3333-3333-3333-333333333302');
delete from public.programmes where id = '22222222-2222-2222-2222-222222222201';
delete from auth.users where id in (
  '11111111-1111-1111-1111-111111111101','11111111-1111-1111-1111-111111111102',
  '11111111-1111-1111-1111-111111111103','11111111-1111-1111-1111-111111111104',
  '11111111-1111-1111-1111-111111111105','11111111-1111-1111-1111-111111111106',
  '11111111-1111-1111-1111-111111111107','11111111-1111-1111-1111-111111111108',
  '11111111-1111-1111-1111-111111111109');
drop function if exists public.rls_test(text, boolean);

select 'ALL RLS TESTS PASSED' as result;
