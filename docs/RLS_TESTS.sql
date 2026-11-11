-- Manual RLS/security checks (run in Supabase SQL Editor or via API clients)
-- Replace UUIDs/emails with real test values. Expect permission errors/empty results where noted.

-- 1) Anon cannot read applications directly
set role anon;
select * from public.applications; -- expect: permission denied or no rows due to RLS (no anon select policy)

-- 2) Anon can submit via RPC and get only reference
set role anon;
select public.submit_application(jsonb_build_object(
  'programmeLevel','Bachelor','mode','Online','name','Test User','email','test@example.com',
  'phone','000','location','Test','education','{}','background','bg','faith','', 'docs','[]','acknowledged','true'
)); -- expect: returns json with reference/status only

-- 3) Anon can check status only with matching reference+email
set role anon;
select public.application_status('CCT-2026-SAMPLE','sample@applicant.test'); -- expect: status info if exists
select public.application_status('CCT-2026-SAMPLE','wrong@example.com'); -- expect: found false

-- 4) Student cannot read another student's grades/progress (simulate via authenticated JWT in app; SQL example)
-- As user A: select * from public.grades where user_id = '<user-b-id>'; -- expect: no rows
-- As user A: select * from public.lesson_progress where user_id = '<user-b-id>'; -- expect: no rows

-- 5) Student cannot set own role/admin fields
-- As authenticated student: update public.profiles set role='admin' where id = auth.uid();
-- expect: ERROR "Not allowed to change role, student_id, or programme_id" (trigger)

-- 6) Unpublished grades invisible to students
-- insert draft grade as admin, then select as owning student: expect no rows until status='published'

-- 7) Non-admin cannot read audit_log
set role authenticated;
select * from public.audit_log limit 1; -- expect: permission denied/no rows unless admin policy allows

-- 8) Public can read published content only
set role anon;
select * from public.news_posts; -- expect: only is_published=true
select * from public.courses; -- expect: only is_published=true
select * from public.site_settings; -- expect: readable

-- 9) Messages insert allowed for anon (contact/newsletter), but not readable
set role anon;
insert into public.messages(type,name,email,body,status) values ('contact','A','a@b.com','hi','new'); -- expect: allowed if policy present
select * from public.messages; -- expect: denied

-- 10) Admin can read applications/messages/audit (verify as admin user)
-- as admin: select count(*) from public.applications; select * from public.audit_log;

-- Storage checks (manual): anon upload only to pending/<uuid>/, anon cannot read, admin signed URL access works.
