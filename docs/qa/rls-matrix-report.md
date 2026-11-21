# RLS Matrix Report

Generated: 2026-11-20T21:00:09.269Z
Environment: https://qhadntzjzzgnfwktcbpq.supabase.co
Roles: super_admin

| role | table | op | ok | status | error |
|---|---|---|---|---|---|
| super_admin | profiles | select | true | 200 |  |
| super_admin | profiles | insert | false | 403 | new row violates row-level security policy for table "profiles" |
| super_admin | profiles | update | true | 200 |  |
| super_admin | profiles | delete | true | 200 |  |
| super_admin | students | select | true | 200 |  |
| super_admin | students | insert | false | 400 | null value in column "student_id" of relation "students" violates not-null constraint |
| super_admin | students | update | true | 200 |  |
| super_admin | students | delete | true | 200 |  |
| super_admin | applications | select | true | 200 |  |
| super_admin | applications | insert | false | 400 | null value in column "reference" of relation "applications" violates not-null constraint |
| super_admin | applications | update | true | 200 |  |
| super_admin | applications | delete | true | 200 |  |
| super_admin | application_checklist | select | true | 200 |  |
| super_admin | application_checklist | insert | false | 400 | null value in column "application_id" of relation "application_checklist" violates not-null constraint |
| super_admin | application_checklist | update | true | 200 |  |
| super_admin | application_checklist | delete | true | 200 |  |
| super_admin | application_events | select | true | 200 |  |
| super_admin | application_events | insert | false | 400 | null value in column "application_id" of relation "application_events" violates not-null constraint |
| super_admin | application_events | update | true | 200 |  |
| super_admin | application_events | delete | true | 200 |  |
| super_admin | programmes | select | true | 200 |  |
| super_admin | programmes | insert | false | 400 | null value in column "slug" of relation "programmes" violates not-null constraint |
| super_admin | programmes | update | true | 200 |  |
| super_admin | programmes | delete | true | 200 |  |
| super_admin | units | select | true | 200 |  |
| super_admin | units | insert | false | 400 | null value in column "code" of relation "units" violates not-null constraint |
| super_admin | units | update | true | 200 |  |
| super_admin | units | delete | true | 200 |  |
| super_admin | academic_sessions | select | true | 200 |  |
| super_admin | academic_sessions | insert | false | 400 | null value in column "name" of relation "academic_sessions" violates not-null constraint |
| super_admin | academic_sessions | update | true | 200 |  |
| super_admin | academic_sessions | delete | true | 200 |  |
| super_admin | grades | select | true | 200 |  |
| super_admin | grades | insert | false | 400 | null value in column "unit_id" of relation "grades" violates not-null constraint |
| super_admin | grades | update | true | 200 |  |
| super_admin | grades | delete | true | 200 |  |
| super_admin | attendance_records | select | true | 200 |  |
| super_admin | attendance_records | insert | false | 400 | null value in column "unit_id" of relation "attendance_records" violates not-null constraint |
| super_admin | attendance_records | update | true | 200 |  |
| super_admin | attendance_records | delete | true | 200 |  |
| super_admin | student_requests | select | true | 200 |  |
| super_admin | student_requests | insert | false | 403 | new row violates row-level security policy for table "student_requests" |
| super_admin | student_requests | update | true | 200 |  |
| super_admin | student_requests | delete | true | 200 |  |
| super_admin | invoices | select | true | 200 |  |
| super_admin | invoices | insert | false | 400 | null value in column "number" of relation "invoices" violates not-null constraint |
| super_admin | invoices | update | true | 200 |  |
| super_admin | invoices | delete | true | 200 |  |
| super_admin | payments | select | true | 200 |  |
| super_admin | payments | insert | false | 400 | null value in column "user_id" of relation "payments" violates not-null constraint |
| super_admin | payments | update | true | 200 |  |
| super_admin | payments | delete | true | 200 |  |
| super_admin | ledger_entries | select | true | 200 |  |
| super_admin | ledger_entries | insert | false | 400 | null value in column "user_id" of relation "ledger_entries" violates not-null constraint |
| super_admin | ledger_entries | update | true | 200 |  |
| super_admin | ledger_entries | delete | true | 200 |  |
| super_admin | student_holds | select | true | 200 |  |
| super_admin | student_holds | insert | false | 400 | null value in column "user_id" of relation "student_holds" violates not-null constraint |
| super_admin | student_holds | update | true | 200 |  |
| super_admin | student_holds | delete | true | 200 |  |
| super_admin | announcements | select | true | 200 |  |
| super_admin | announcements | insert | false | 400 | null value in column "title" of relation "announcements" violates not-null constraint |
| super_admin | announcements | update | true | 200 |  |
| super_admin | announcements | delete | true | 200 |  |
| super_admin | news_posts | select | true | 200 |  |
| super_admin | news_posts | insert | false | 400 | null value in column "slug" of relation "news_posts" violates not-null constraint |
| super_admin | news_posts | update | true | 200 |  |
| super_admin | news_posts | delete | true | 200 |  |
| super_admin | messages | select | true | 200 |  |
| super_admin | messages | insert | false | 400 | null value in column "type" of relation "messages" violates not-null constraint |
| super_admin | messages | update | true | 200 |  |
| super_admin | messages | delete | true | 200 |  |
| super_admin | site_settings | select | true | 200 |  |
| super_admin | site_settings | insert | false | 400 | null value in column "key" of relation "site_settings" violates not-null constraint |
| super_admin | site_settings | update | true | 200 |  |
| super_admin | site_settings | delete | false | 400 | column site_settings.id does not exist |
| super_admin | audit_log | select | true | 200 |  |
| super_admin | audit_log | insert | false | 400 | null value in column "action" of relation "audit_log" violates not-null constraint |
| super_admin | audit_log | update | true | 200 |  |
| super_admin | audit_log | delete | false | 400 | invalid input syntax for type bigint: "00000000-0000-0000-0000-000000000000" |
| super_admin | unit_lecturers | select | true | 200 |  |
| super_admin | unit_lecturers | insert | false | 400 | null value in column "unit_id" of relation "unit_lecturers" violates not-null constraint |
| super_admin | unit_lecturers | update | true | 200 |  |
| super_admin | unit_lecturers | delete | true | 200 |  |
| super_admin | registrations | select | true | 200 |  |
| super_admin | registrations | insert | false | 400 | null value in column "user_id" of relation "registrations" violates not-null constraint |
| super_admin | registrations | update | true | 200 |  |
| super_admin | registrations | delete | true | 200 |  |
| super_admin | courses | select | true | 200 |  |
| super_admin | courses | insert | false | 400 | null value in column "slug" of relation "courses" violates not-null constraint |
| super_admin | courses | update | true | 200 |  |
| super_admin | courses | delete | true | 200 |  |
| super_admin | chapters | select | true | 200 |  |
| super_admin | chapters | insert | false | 400 | null value in column "course_id" of relation "chapters" violates not-null constraint |
| super_admin | chapters | update | true | 200 |  |
| super_admin | chapters | delete | true | 200 |  |
| super_admin | lessons | select | true | 200 |  |
| super_admin | lessons | insert | false | 400 | null value in column "course_id" of relation "lessons" violates not-null constraint |
| super_admin | lessons | update | true | 200 |  |
| super_admin | lessons | delete | true | 200 |  |
| super_admin | lesson_versions | select | true | 200 |  |
| super_admin | lesson_versions | insert | false | 400 | null value in column "version" of relation "lesson_versions" violates not-null constraint |
| super_admin | lesson_versions | update | true | 200 |  |
| super_admin | lesson_versions | delete | false | 400 | invalid input syntax for type bigint: "00000000-0000-0000-0000-000000000000" |