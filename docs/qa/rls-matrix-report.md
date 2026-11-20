# RLS Matrix Report

Generated: 2026-11-20T19:55:56.610Z
Environment: https://qhadntzjzzgnfwktcbpq.supabase.co

| role | table | op | ok | status | error |
|---|---|---|---|---|---|
| anon | profiles | select | false |  | timeout after 10000ms: anon profiles select |
| anon | profiles | insert | false | 401 | new row violates row-level security policy for table "profiles" |
| anon | profiles | update | true | 200 |  |
| anon | profiles | delete | true | 200 |  |
| anon | students | select | true | 200 |  |
| anon | students | insert | false | 401 | new row violates row-level security policy for table "students" |
| anon | students | update | true | 200 |  |
| anon | students | delete | true | 200 |  |
| anon | applications | select | true | 200 |  |
| anon | applications | insert | false | 401 | new row violates row-level security policy for table "applications" |
| anon | applications | update | true | 200 |  |
| anon | applications | delete | true | 200 |  |
| anon | application_checklist | select | true | 200 |  |
| anon | application_checklist | insert | false | 401 | new row violates row-level security policy for table "application_checklist" |
| anon | application_checklist | update | true | 200 |  |
| anon | application_checklist | delete | true | 200 |  |
| anon | application_events | select | true | 200 |  |
| anon | application_events | insert | false | 401 | new row violates row-level security policy for table "application_events" |
| anon | application_events | update | true | 200 |  |
| anon | application_events | delete | true | 200 |  |
| anon | programmes | select | true | 200 |  |
| anon | programmes | insert | false | 401 | new row violates row-level security policy for table "programmes" |
| anon | programmes | update | true | 200 |  |
| anon | programmes | delete | true | 200 |  |
| anon | units | select | true | 200 |  |
| anon | units | insert | false | 401 | new row violates row-level security policy for table "units" |
| anon | units | update | true | 200 |  |
| anon | units | delete | true | 200 |  |
| anon | academic_sessions | select | true | 200 |  |
| anon | academic_sessions | insert | false | 401 | new row violates row-level security policy for table "academic_sessions" |
| anon | academic_sessions | update | true | 200 |  |
| anon | academic_sessions | delete | true | 200 |  |
| anon | grades | select | true | 200 |  |
| anon | grades | insert | false | 401 | new row violates row-level security policy for table "grades" |
| anon | grades | update | true | 200 |  |
| anon | grades | delete | true | 200 |  |
| anon | attendance_records | select | true | 200 |  |
| anon | attendance_records | insert | false | 401 | new row violates row-level security policy for table "attendance_records" |
| anon | attendance_records | update | true | 200 |  |
| anon | attendance_records | delete | true | 200 |  |
| anon | student_requests | select | true | 200 |  |
| anon | student_requests | insert | false | 401 | new row violates row-level security policy for table "student_requests" |
| anon | student_requests | update | true | 200 |  |
| anon | student_requests | delete | true | 200 |  |
| anon | invoices | select | true | 200 |  |
| anon | invoices | insert | false | 401 | new row violates row-level security policy for table "invoices" |
| anon | invoices | update | true | 200 |  |
| anon | invoices | delete | true | 200 |  |
| anon | payments | select | true | 200 |  |
| anon | payments | insert | false | 401 | new row violates row-level security policy for table "payments" |
| anon | payments | update | true | 200 |  |
| anon | payments | delete | true | 200 |  |
| anon | ledger_entries | select | true | 200 |  |
| anon | ledger_entries | insert | false | 401 | new row violates row-level security policy for table "ledger_entries" |
| anon | ledger_entries | update | true | 200 |  |
| anon | ledger_entries | delete | true | 200 |  |
| anon | student_holds | select | true | 200 |  |
| anon | student_holds | insert | false | 401 | new row violates row-level security policy for table "student_holds" |
| anon | student_holds | update | true | 200 |  |
| anon | student_holds | delete | true | 200 |  |
| anon | announcements | select | true | 200 |  |
| anon | announcements | insert | false | 401 | new row violates row-level security policy for table "announcements" |
| anon | announcements | update | true | 200 |  |
| anon | announcements | delete | true | 200 |  |
| anon | news_posts | select | true | 200 |  |
| anon | news_posts | insert | false | 401 | new row violates row-level security policy for table "news_posts" |
| anon | news_posts | update | true | 200 |  |
| anon | news_posts | delete | true | 200 |  |
| anon | messages | select | true | 200 |  |
| anon | messages | insert | false | 401 | new row violates row-level security policy for table "messages" |
| anon | messages | update | true | 200 |  |
| anon | messages | delete | true | 200 |  |
| anon | site_settings | select | true | 200 |  |
| anon | site_settings | insert | false | 401 | new row violates row-level security policy for table "site_settings" |
| anon | site_settings | update | true | 200 |  |
| anon | site_settings | delete | false | 400 | column site_settings.id does not exist |
| anon | audit_log | select | true | 200 |  |
| anon | audit_log | insert | false | 401 | new row violates row-level security policy for table "audit_log" |
| anon | audit_log | update | true | 200 |  |
| anon | audit_log | delete | false | 400 | invalid input syntax for type bigint: "00000000-0000-0000-0000-000000000000" |
| anon | unit_lecturers | select | true | 200 |  |
| anon | unit_lecturers | insert | false | 401 | new row violates row-level security policy for table "unit_lecturers" |
| anon | unit_lecturers | update | true | 200 |  |
| anon | unit_lecturers | delete | true | 200 |  |
| anon | registrations | select | true | 200 |  |
| anon | registrations | insert | false | 401 | new row violates row-level security policy for table "registrations" |
| anon | registrations | update | true | 200 |  |
| anon | registrations | delete | true | 200 |  |
| anon | courses | select | true | 200 |  |
| anon | courses | insert | false | 401 | new row violates row-level security policy for table "courses" |
| anon | courses | update | true | 200 |  |
| anon | courses | delete | true | 200 |  |
| anon | chapters | select | true | 200 |  |
| anon | chapters | insert | false | 401 | new row violates row-level security policy for table "chapters" |
| anon | chapters | update | true | 200 |  |
| anon | chapters | delete | true | 200 |  |
| anon | lessons | select | true | 200 |  |
| anon | lessons | insert | false | 401 | new row violates row-level security policy for table "lessons" |
| anon | lessons | update | true | 200 |  |
| anon | lessons | delete | true | 200 |  |
| anon | lesson_versions | select | true | 200 |  |
| anon | lesson_versions | insert | false | 401 | new row violates row-level security policy for table "lesson_versions" |
| anon | lesson_versions | update | true | 200 |  |
| anon | lesson_versions | delete | false | 400 | invalid input syntax for type bigint: "00000000-0000-0000-0000-000000000000" |
| student_linked | profiles | select | true | 200 |  |
| student_linked | profiles | insert | false | 403 | new row violates row-level security policy for table "profiles" |
| student_linked | profiles | update | true | 200 |  |
| student_linked | profiles | delete | true | 200 |  |
| student_linked | students | select | true | 200 |  |
| student_linked | students | insert | false | 403 | new row violates row-level security policy for table "students" |
| student_linked | students | update | true | 200 |  |
| student_linked | students | delete | true | 200 |  |
| student_linked | applications | select | true | 200 |  |
| student_linked | applications | insert | false | 403 | new row violates row-level security policy for table "applications" |
| student_linked | applications | update | true | 200 |  |
| student_linked | applications | delete | true | 200 |  |
| student_linked | application_checklist | select | true | 200 |  |
| student_linked | application_checklist | insert | false | 403 | new row violates row-level security policy for table "application_checklist" |
| student_linked | application_checklist | update | true | 200 |  |
| student_linked | application_checklist | delete | true | 200 |  |
| student_linked | application_events | select | true | 200 |  |
| student_linked | application_events | insert | false | 403 | new row violates row-level security policy for table "application_events" |
| student_linked | application_events | update | true | 200 |  |
| student_linked | application_events | delete | true | 200 |  |
| student_linked | programmes | select | true | 200 |  |
| student_linked | programmes | insert | false | 403 | new row violates row-level security policy for table "programmes" |
| student_linked | programmes | update | true | 200 |  |
| student_linked | programmes | delete | true | 200 |  |
| student_linked | units | select | true | 200 |  |
| student_linked | units | insert | false | 403 | new row violates row-level security policy for table "units" |
| student_linked | units | update | true | 200 |  |
| student_linked | units | delete | true | 200 |  |
| student_linked | academic_sessions | select | true | 200 |  |
| student_linked | academic_sessions | insert | false | 403 | new row violates row-level security policy for table "academic_sessions" |
| student_linked | academic_sessions | update | true | 200 |  |
| student_linked | academic_sessions | delete | true | 200 |  |
| student_linked | grades | select | true | 200 |  |
| student_linked | grades | insert | false | 403 | new row violates row-level security policy for table "grades" |
| student_linked | grades | update | true | 200 |  |
| student_linked | grades | delete | true | 200 |  |
| student_linked | attendance_records | select | true | 200 |  |
| student_linked | attendance_records | insert | false | 403 | new row violates row-level security policy for table "attendance_records" |
| student_linked | attendance_records | update | true | 200 |  |
| student_linked | attendance_records | delete | true | 200 |  |
| student_linked | student_requests | select | true | 200 |  |
| student_linked | student_requests | insert | false | 403 | new row violates row-level security policy for table "student_requests" |
| student_linked | student_requests | update | true | 200 |  |
| student_linked | student_requests | delete | true | 200 |  |
| student_linked | invoices | select | true | 200 |  |
| student_linked | invoices | insert | false | 403 | new row violates row-level security policy for table "invoices" |
| student_linked | invoices | update | true | 200 |  |
| student_linked | invoices | delete | true | 200 |  |
| student_linked | payments | select | true | 200 |  |
| student_linked | payments | insert | false | 403 | new row violates row-level security policy for table "payments" |
| student_linked | payments | update | true | 200 |  |
| student_linked | payments | delete | true | 200 |  |
| student_linked | ledger_entries | select | true | 200 |  |
| student_linked | ledger_entries | insert | false | 403 | new row violates row-level security policy for table "ledger_entries" |
| student_linked | ledger_entries | update | true | 200 |  |
| student_linked | ledger_entries | delete | true | 200 |  |
| student_linked | student_holds | select | true | 200 |  |
| student_linked | student_holds | insert | false | 403 | new row violates row-level security policy for table "student_holds" |
| student_linked | student_holds | update | true | 200 |  |
| student_linked | student_holds | delete | true | 200 |  |
| student_linked | announcements | select | true | 200 |  |
| student_linked | announcements | insert | false | 403 | new row violates row-level security policy for table "announcements" |
| student_linked | announcements | update | true | 200 |  |
| student_linked | announcements | delete | true | 200 |  |
| student_linked | news_posts | select | true | 200 |  |
| student_linked | news_posts | insert | false | 403 | new row violates row-level security policy for table "news_posts" |
| student_linked | news_posts | update | true | 200 |  |
| student_linked | news_posts | delete | true | 200 |  |
| student_linked | messages | select | true | 200 |  |
| student_linked | messages | insert | false | 403 | new row violates row-level security policy for table "messages" |
| student_linked | messages | update | true | 200 |  |
| student_linked | messages | delete | true | 200 |  |
| student_linked | site_settings | select | true | 200 |  |
| student_linked | site_settings | insert | false | 403 | new row violates row-level security policy for table "site_settings" |
| student_linked | site_settings | update | true | 200 |  |
| student_linked | site_settings | delete | false | 400 | column site_settings.id does not exist |
| student_linked | audit_log | select | true | 200 |  |
| student_linked | audit_log | insert | false | 403 | new row violates row-level security policy for table "audit_log" |
| student_linked | audit_log | update | true | 200 |  |
| student_linked | audit_log | delete | false | 400 | invalid input syntax for type bigint: "00000000-0000-0000-0000-000000000000" |
| student_linked | unit_lecturers | select | true | 200 |  |
| student_linked | unit_lecturers | insert | false | 403 | new row violates row-level security policy for table "unit_lecturers" |
| student_linked | unit_lecturers | update | true | 200 |  |
| student_linked | unit_lecturers | delete | true | 200 |  |
| student_linked | registrations | select | true | 200 |  |
| student_linked | registrations | insert | false | 403 | new row violates row-level security policy for table "registrations" |
| student_linked | registrations | update | true | 200 |  |
| student_linked | registrations | delete | true | 200 |  |
| student_linked | courses | select | true | 200 |  |
| student_linked | courses | insert | false | 403 | new row violates row-level security policy for table "courses" |
| student_linked | courses | update | true | 200 |  |
| student_linked | courses | delete | true | 200 |  |
| student_linked | chapters | select | true | 200 |  |
| student_linked | chapters | insert | false | 403 | new row violates row-level security policy for table "chapters" |
| student_linked | chapters | update | true | 200 |  |
| student_linked | chapters | delete | true | 200 |  |
| student_linked | lessons | select | true | 200 |  |
| student_linked | lessons | insert | false | 403 | new row violates row-level security policy for table "lessons" |
| student_linked | lessons | update | true | 200 |  |
| student_linked | lessons | delete | true | 200 |  |
| student_linked | lesson_versions | select | true | 200 |  |
| student_linked | lesson_versions | insert | false | 403 | new row violates row-level security policy for table "lesson_versions" |
| student_linked | lesson_versions | update | true | 200 |  |
| student_linked | lesson_versions | delete | false | 400 | invalid input syntax for type bigint: "00000000-0000-0000-0000-000000000000" |
| student_unlinked | profiles | select | true | 200 |  |
| student_unlinked | profiles | insert | false | 403 | new row violates row-level security policy for table "profiles" |
| student_unlinked | profiles | update | true | 200 |  |
| student_unlinked | profiles | delete | true | 200 |  |
| student_unlinked | students | select | true | 200 |  |
| student_unlinked | students | insert | false | 403 | new row violates row-level security policy for table "students" |
| student_unlinked | students | update | true | 200 |  |
| student_unlinked | students | delete | true | 200 |  |
| student_unlinked | applications | select | true | 200 |  |
| student_unlinked | applications | insert | false | 403 | new row violates row-level security policy for table "applications" |
| student_unlinked | applications | update | true | 200 |  |
| student_unlinked | applications | delete | true | 200 |  |
| student_unlinked | application_checklist | select | true | 200 |  |
| student_unlinked | application_checklist | insert | false | 403 | new row violates row-level security policy for table "application_checklist" |
| student_unlinked | application_checklist | update | true | 200 |  |
| student_unlinked | application_checklist | delete | true | 200 |  |
| student_unlinked | application_events | select | true | 200 |  |
| student_unlinked | application_events | insert | false | 403 | new row violates row-level security policy for table "application_events" |
| student_unlinked | application_events | update | true | 200 |  |
| student_unlinked | application_events | delete | true | 200 |  |
| student_unlinked | programmes | select | true | 200 |  |
| student_unlinked | programmes | insert | false | 403 | new row violates row-level security policy for table "programmes" |
| student_unlinked | programmes | update | true | 200 |  |
| student_unlinked | programmes | delete | true | 200 |  |
| student_unlinked | units | select | true | 200 |  |
| student_unlinked | units | insert | false | 403 | new row violates row-level security policy for table "units" |
| student_unlinked | units | update | true | 200 |  |
| student_unlinked | units | delete | true | 200 |  |
| student_unlinked | academic_sessions | select | true | 200 |  |
| student_unlinked | academic_sessions | insert | false | 403 | new row violates row-level security policy for table "academic_sessions" |
| student_unlinked | academic_sessions | update | true | 200 |  |
| student_unlinked | academic_sessions | delete | true | 200 |  |
| student_unlinked | grades | select | true | 200 |  |
| student_unlinked | grades | insert | false | 403 | new row violates row-level security policy for table "grades" |
| student_unlinked | grades | update | true | 200 |  |
| student_unlinked | grades | delete | true | 200 |  |
| student_unlinked | attendance_records | select | true | 200 |  |
| student_unlinked | attendance_records | insert | false | 403 | new row violates row-level security policy for table "attendance_records" |
| student_unlinked | attendance_records | update | true | 200 |  |
| student_unlinked | attendance_records | delete | true | 200 |  |
| student_unlinked | student_requests | select | true | 200 |  |
| student_unlinked | student_requests | insert | false | 403 | new row violates row-level security policy for table "student_requests" |
| student_unlinked | student_requests | update | true | 200 |  |
| student_unlinked | student_requests | delete | true | 200 |  |
| student_unlinked | invoices | select | true | 200 |  |
| student_unlinked | invoices | insert | false | 403 | new row violates row-level security policy for table "invoices" |
| student_unlinked | invoices | update | true | 200 |  |
| student_unlinked | invoices | delete | true | 200 |  |
| student_unlinked | payments | select | true | 200 |  |
| student_unlinked | payments | insert | false | 403 | new row violates row-level security policy for table "payments" |
| student_unlinked | payments | update | true | 200 |  |
| student_unlinked | payments | delete | true | 200 |  |
| student_unlinked | ledger_entries | select | true | 200 |  |
| student_unlinked | ledger_entries | insert | false | 403 | new row violates row-level security policy for table "ledger_entries" |
| student_unlinked | ledger_entries | update | true | 200 |  |
| student_unlinked | ledger_entries | delete | true | 200 |  |
| student_unlinked | student_holds | select | true | 200 |  |
| student_unlinked | student_holds | insert | false | 403 | new row violates row-level security policy for table "student_holds" |
| student_unlinked | student_holds | update | true | 200 |  |
| student_unlinked | student_holds | delete | true | 200 |  |
| student_unlinked | announcements | select | true | 200 |  |
| student_unlinked | announcements | insert | false | 403 | new row violates row-level security policy for table "announcements" |
| student_unlinked | announcements | update | true | 200 |  |
| student_unlinked | announcements | delete | true | 200 |  |
| student_unlinked | news_posts | select | true | 200 |  |
| student_unlinked | news_posts | insert | false | 403 | new row violates row-level security policy for table "news_posts" |
| student_unlinked | news_posts | update | true | 200 |  |
| student_unlinked | news_posts | delete | true | 200 |  |
| student_unlinked | messages | select | true | 200 |  |
| student_unlinked | messages | insert | false | 403 | new row violates row-level security policy for table "messages" |
| student_unlinked | messages | update | true | 200 |  |
| student_unlinked | messages | delete | true | 200 |  |
| student_unlinked | site_settings | select | true | 200 |  |
| student_unlinked | site_settings | insert | false | 403 | new row violates row-level security policy for table "site_settings" |
| student_unlinked | site_settings | update | true | 200 |  |
| student_unlinked | site_settings | delete | false | 400 | column site_settings.id does not exist |
| student_unlinked | audit_log | select | true | 200 |  |
| student_unlinked | audit_log | insert | false | 403 | new row violates row-level security policy for table "audit_log" |
| student_unlinked | audit_log | update | true | 200 |  |
| student_unlinked | audit_log | delete | false | 400 | invalid input syntax for type bigint: "00000000-0000-0000-0000-000000000000" |
| student_unlinked | unit_lecturers | select | true | 200 |  |
| student_unlinked | unit_lecturers | insert | false | 403 | new row violates row-level security policy for table "unit_lecturers" |
| student_unlinked | unit_lecturers | update | true | 200 |  |
| student_unlinked | unit_lecturers | delete | true | 200 |  |
| student_unlinked | registrations | select | true | 200 |  |
| student_unlinked | registrations | insert | false | 403 | new row violates row-level security policy for table "registrations" |
| student_unlinked | registrations | update | true | 200 |  |
| student_unlinked | registrations | delete | true | 200 |  |
| student_unlinked | courses | select | true | 200 |  |
| student_unlinked | courses | insert | false | 403 | new row violates row-level security policy for table "courses" |
| student_unlinked | courses | update | true | 200 |  |
| student_unlinked | courses | delete | true | 200 |  |
| student_unlinked | chapters | select | true | 200 |  |
| student_unlinked | chapters | insert | false | 403 | new row violates row-level security policy for table "chapters" |
| student_unlinked | chapters | update | true | 200 |  |
| student_unlinked | chapters | delete | true | 200 |  |
| student_unlinked | lessons | select | true | 200 |  |
| student_unlinked | lessons | insert | false | 403 | new row violates row-level security policy for table "lessons" |
| student_unlinked | lessons | update | true | 200 |  |
| student_unlinked | lessons | delete | true | 200 |  |
| student_unlinked | lesson_versions | select | true | 200 |  |
| student_unlinked | lesson_versions | insert | false | 403 | new row violates row-level security policy for table "lesson_versions" |
| student_unlinked | lesson_versions | update | true | 200 |  |
| student_unlinked | lesson_versions | delete | false | 400 | invalid input syntax for type bigint: "00000000-0000-0000-0000-000000000000" |
| lecturer_assigned | profiles | select | true | 200 |  |
| lecturer_assigned | profiles | insert | false | 403 | new row violates row-level security policy for table "profiles" |
| lecturer_assigned | profiles | update | true | 200 |  |
| lecturer_assigned | profiles | delete | true | 200 |  |
| lecturer_assigned | students | select | true | 200 |  |
| lecturer_assigned | students | insert | false | 403 | new row violates row-level security policy for table "students" |
| lecturer_assigned | students | update | true | 200 |  |
| lecturer_assigned | students | delete | true | 200 |  |
| lecturer_assigned | applications | select | true | 200 |  |
| lecturer_assigned | applications | insert | false | 403 | new row violates row-level security policy for table "applications" |
| lecturer_assigned | applications | update | true | 200 |  |
| lecturer_assigned | applications | delete | true | 200 |  |
| lecturer_assigned | application_checklist | select | true | 200 |  |
| lecturer_assigned | application_checklist | insert | false | 403 | new row violates row-level security policy for table "application_checklist" |
| lecturer_assigned | application_checklist | update | true | 200 |  |
| lecturer_assigned | application_checklist | delete | true | 200 |  |
| lecturer_assigned | application_events | select | true | 200 |  |
| lecturer_assigned | application_events | insert | false | 403 | new row violates row-level security policy for table "application_events" |
| lecturer_assigned | application_events | update | true | 200 |  |
| lecturer_assigned | application_events | delete | true | 200 |  |
| lecturer_assigned | programmes | select | true | 200 |  |
| lecturer_assigned | programmes | insert | false | 403 | new row violates row-level security policy for table "programmes" |
| lecturer_assigned | programmes | update | true | 200 |  |
| lecturer_assigned | programmes | delete | true | 200 |  |
| lecturer_assigned | units | select | true | 200 |  |
| lecturer_assigned | units | insert | false | 403 | new row violates row-level security policy for table "units" |
| lecturer_assigned | units | update | true | 200 |  |
| lecturer_assigned | units | delete | true | 200 |  |
| lecturer_assigned | academic_sessions | select | true | 200 |  |
| lecturer_assigned | academic_sessions | insert | false | 403 | new row violates row-level security policy for table "academic_sessions" |
| lecturer_assigned | academic_sessions | update | true | 200 |  |
| lecturer_assigned | academic_sessions | delete | true | 200 |  |
| lecturer_assigned | grades | select | true | 200 |  |
| lecturer_assigned | grades | insert | false | 403 | new row violates row-level security policy for table "grades" |
| lecturer_assigned | grades | update | true | 200 |  |
| lecturer_assigned | grades | delete | true | 200 |  |
| lecturer_assigned | attendance_records | select | true | 200 |  |
| lecturer_assigned | attendance_records | insert | false | 403 | new row violates row-level security policy for table "attendance_records" |
| lecturer_assigned | attendance_records | update | true | 200 |  |
| lecturer_assigned | attendance_records | delete | true | 200 |  |
| lecturer_assigned | student_requests | select | true | 200 |  |
| lecturer_assigned | student_requests | insert | false | 403 | new row violates row-level security policy for table "student_requests" |
| lecturer_assigned | student_requests | update | true | 200 |  |
| lecturer_assigned | student_requests | delete | true | 200 |  |
| lecturer_assigned | invoices | select | true | 200 |  |
| lecturer_assigned | invoices | insert | false | 403 | new row violates row-level security policy for table "invoices" |
| lecturer_assigned | invoices | update | true | 200 |  |
| lecturer_assigned | invoices | delete | true | 200 |  |
| lecturer_assigned | payments | select | true | 200 |  |
| lecturer_assigned | payments | insert | false | 403 | new row violates row-level security policy for table "payments" |
| lecturer_assigned | payments | update | true | 200 |  |
| lecturer_assigned | payments | delete | true | 200 |  |
| lecturer_assigned | ledger_entries | select | true | 200 |  |
| lecturer_assigned | ledger_entries | insert | false | 403 | new row violates row-level security policy for table "ledger_entries" |
| lecturer_assigned | ledger_entries | update | true | 200 |  |
| lecturer_assigned | ledger_entries | delete | true | 200 |  |
| lecturer_assigned | student_holds | select | true | 200 |  |
| lecturer_assigned | student_holds | insert | false | 403 | new row violates row-level security policy for table "student_holds" |
| lecturer_assigned | student_holds | update | true | 200 |  |
| lecturer_assigned | student_holds | delete | true | 200 |  |
| lecturer_assigned | announcements | select | true | 200 |  |
| lecturer_assigned | announcements | insert | false | 403 | new row violates row-level security policy for table "announcements" |
| lecturer_assigned | announcements | update | true | 200 |  |
| lecturer_assigned | announcements | delete | true | 200 |  |
| lecturer_assigned | news_posts | select | true | 200 |  |
| lecturer_assigned | news_posts | insert | false | 403 | new row violates row-level security policy for table "news_posts" |
| lecturer_assigned | news_posts | update | true | 200 |  |
| lecturer_assigned | news_posts | delete | true | 200 |  |
| lecturer_assigned | messages | select | true | 200 |  |
| lecturer_assigned | messages | insert | false | 400 | null value in column "type" of relation "messages" violates not-null constraint |
| lecturer_assigned | messages | update | true | 200 |  |
| lecturer_assigned | messages | delete | true | 200 |  |
| lecturer_assigned | site_settings | select | true | 200 |  |
| lecturer_assigned | site_settings | insert | false | 403 | new row violates row-level security policy for table "site_settings" |
| lecturer_assigned | site_settings | update | true | 200 |  |
| lecturer_assigned | site_settings | delete | false | 400 | column site_settings.id does not exist |
| lecturer_assigned | audit_log | select | true | 200 |  |
| lecturer_assigned | audit_log | insert | false | 403 | new row violates row-level security policy for table "audit_log" |
| lecturer_assigned | audit_log | update | true | 200 |  |
| lecturer_assigned | audit_log | delete | false | 400 | invalid input syntax for type bigint: "00000000-0000-0000-0000-000000000000" |
| lecturer_assigned | unit_lecturers | select | true | 200 |  |
| lecturer_assigned | unit_lecturers | insert | false | 403 | new row violates row-level security policy for table "unit_lecturers" |
| lecturer_assigned | unit_lecturers | update | true | 200 |  |
| lecturer_assigned | unit_lecturers | delete | true | 200 |  |
| lecturer_assigned | registrations | select | true | 200 |  |
| lecturer_assigned | registrations | insert | false | 403 | new row violates row-level security policy for table "registrations" |
| lecturer_assigned | registrations | update | true | 200 |  |
| lecturer_assigned | registrations | delete | true | 200 |  |
| lecturer_assigned | courses | select | true | 200 |  |
| lecturer_assigned | courses | insert | false | 403 | new row violates row-level security policy for table "courses" |
| lecturer_assigned | courses | update | true | 200 |  |
| lecturer_assigned | courses | delete | true | 200 |  |
| lecturer_assigned | chapters | select | true | 200 |  |
| lecturer_assigned | chapters | insert | false | 403 | new row violates row-level security policy for table "chapters" |
| lecturer_assigned | chapters | update | true | 200 |  |
| lecturer_assigned | chapters | delete | true | 200 |  |
| lecturer_assigned | lessons | select | true | 200 |  |
| lecturer_assigned | lessons | insert | false | 403 | new row violates row-level security policy for table "lessons" |
| lecturer_assigned | lessons | update | true | 200 |  |
| lecturer_assigned | lessons | delete | true | 200 |  |
| lecturer_assigned | lesson_versions | select | true | 200 |  |
| lecturer_assigned | lesson_versions | insert | false | 403 | new row violates row-level security policy for table "lesson_versions" |
| lecturer_assigned | lesson_versions | update | true | 200 |  |
| lecturer_assigned | lesson_versions | delete | false | 400 | invalid input syntax for type bigint: "00000000-0000-0000-0000-000000000000" |
| lecturer_unassigned | profiles | select | true | 200 |  |
| lecturer_unassigned | profiles | insert | false | 403 | new row violates row-level security policy for table "profiles" |
| lecturer_unassigned | profiles | update | true | 200 |  |
| lecturer_unassigned | profiles | delete | true | 200 |  |
| lecturer_unassigned | students | select | true | 200 |  |
| lecturer_unassigned | students | insert | false | 403 | new row violates row-level security policy for table "students" |
| lecturer_unassigned | students | update | true | 200 |  |
| lecturer_unassigned | students | delete | true | 200 |  |
| lecturer_unassigned | applications | select | true | 200 |  |
| lecturer_unassigned | applications | insert | false | 403 | new row violates row-level security policy for table "applications" |
| lecturer_unassigned | applications | update | true | 200 |  |
| lecturer_unassigned | applications | delete | true | 200 |  |
| lecturer_unassigned | application_checklist | select | true | 200 |  |
| lecturer_unassigned | application_checklist | insert | false | 403 | new row violates row-level security policy for table "application_checklist" |
| lecturer_unassigned | application_checklist | update | true | 200 |  |
| lecturer_unassigned | application_checklist | delete | true | 200 |  |
| lecturer_unassigned | application_events | select | true | 200 |  |
| lecturer_unassigned | application_events | insert | false | 403 | new row violates row-level security policy for table "application_events" |
| lecturer_unassigned | application_events | update | true | 200 |  |
| lecturer_unassigned | application_events | delete | true | 200 |  |
| lecturer_unassigned | programmes | select | true | 200 |  |
| lecturer_unassigned | programmes | insert | false | 403 | new row violates row-level security policy for table "programmes" |
| lecturer_unassigned | programmes | update | true | 200 |  |
| lecturer_unassigned | programmes | delete | true | 200 |  |
| lecturer_unassigned | units | select | true | 200 |  |
| lecturer_unassigned | units | insert | false | 403 | new row violates row-level security policy for table "units" |
| lecturer_unassigned | units | update | true | 200 |  |
| lecturer_unassigned | units | delete | true | 200 |  |
| lecturer_unassigned | academic_sessions | select | true | 200 |  |
| lecturer_unassigned | academic_sessions | insert | false | 403 | new row violates row-level security policy for table "academic_sessions" |
| lecturer_unassigned | academic_sessions | update | true | 200 |  |
| lecturer_unassigned | academic_sessions | delete | true | 200 |  |
| lecturer_unassigned | grades | select | true | 200 |  |
| lecturer_unassigned | grades | insert | false | 403 | new row violates row-level security policy for table "grades" |
| lecturer_unassigned | grades | update | true | 200 |  |
| lecturer_unassigned | grades | delete | true | 200 |  |
| lecturer_unassigned | attendance_records | select | true | 200 |  |
| lecturer_unassigned | attendance_records | insert | false | 403 | new row violates row-level security policy for table "attendance_records" |
| lecturer_unassigned | attendance_records | update | true | 200 |  |
| lecturer_unassigned | attendance_records | delete | true | 200 |  |
| lecturer_unassigned | student_requests | select | true | 200 |  |
| lecturer_unassigned | student_requests | insert | false | 403 | new row violates row-level security policy for table "student_requests" |
| lecturer_unassigned | student_requests | update | true | 200 |  |
| lecturer_unassigned | student_requests | delete | true | 200 |  |
| lecturer_unassigned | invoices | select | true | 200 |  |
| lecturer_unassigned | invoices | insert | false | 403 | new row violates row-level security policy for table "invoices" |
| lecturer_unassigned | invoices | update | true | 200 |  |
| lecturer_unassigned | invoices | delete | true | 200 |  |
| lecturer_unassigned | payments | select | true | 200 |  |
| lecturer_unassigned | payments | insert | false | 403 | new row violates row-level security policy for table "payments" |
| lecturer_unassigned | payments | update | true | 200 |  |
| lecturer_unassigned | payments | delete | true | 200 |  |
| lecturer_unassigned | ledger_entries | select | true | 200 |  |
| lecturer_unassigned | ledger_entries | insert | false | 403 | new row violates row-level security policy for table "ledger_entries" |
| lecturer_unassigned | ledger_entries | update | true | 200 |  |
| lecturer_unassigned | ledger_entries | delete | true | 200 |  |
| lecturer_unassigned | student_holds | select | true | 200 |  |
| lecturer_unassigned | student_holds | insert | false | 403 | new row violates row-level security policy for table "student_holds" |
| lecturer_unassigned | student_holds | update | true | 200 |  |
| lecturer_unassigned | student_holds | delete | true | 200 |  |
| lecturer_unassigned | announcements | select | true | 200 |  |
| lecturer_unassigned | announcements | insert | false | 403 | new row violates row-level security policy for table "announcements" |
| lecturer_unassigned | announcements | update | true | 200 |  |
| lecturer_unassigned | announcements | delete | true | 200 |  |
| lecturer_unassigned | news_posts | select | true | 200 |  |
| lecturer_unassigned | news_posts | insert | false | 403 | new row violates row-level security policy for table "news_posts" |
| lecturer_unassigned | news_posts | update | true | 200 |  |
| lecturer_unassigned | news_posts | delete | true | 200 |  |
| lecturer_unassigned | messages | select | true | 200 |  |
| lecturer_unassigned | messages | insert | false | 400 | null value in column "type" of relation "messages" violates not-null constraint |
| lecturer_unassigned | messages | update | true | 200 |  |
| lecturer_unassigned | messages | delete | true | 200 |  |
| lecturer_unassigned | site_settings | select | true | 200 |  |
| lecturer_unassigned | site_settings | insert | false | 403 | new row violates row-level security policy for table "site_settings" |
| lecturer_unassigned | site_settings | update | true | 200 |  |
| lecturer_unassigned | site_settings | delete | false | 400 | column site_settings.id does not exist |
| lecturer_unassigned | audit_log | select | true | 200 |  |
| lecturer_unassigned | audit_log | insert | false | 403 | new row violates row-level security policy for table "audit_log" |
| lecturer_unassigned | audit_log | update | true | 200 |  |
| lecturer_unassigned | audit_log | delete | false | 400 | invalid input syntax for type bigint: "00000000-0000-0000-0000-000000000000" |
| lecturer_unassigned | unit_lecturers | select | true | 200 |  |
| lecturer_unassigned | unit_lecturers | insert | false | 403 | new row violates row-level security policy for table "unit_lecturers" |
| lecturer_unassigned | unit_lecturers | update | true | 200 |  |
| lecturer_unassigned | unit_lecturers | delete | true | 200 |  |
| lecturer_unassigned | registrations | select | true | 200 |  |
| lecturer_unassigned | registrations | insert | false | 403 | new row violates row-level security policy for table "registrations" |
| lecturer_unassigned | registrations | update | true | 200 |  |
| lecturer_unassigned | registrations | delete | true | 200 |  |
| lecturer_unassigned | courses | select | true | 200 |  |
| lecturer_unassigned | courses | insert | false | 403 | new row violates row-level security policy for table "courses" |
| lecturer_unassigned | courses | update | true | 200 |  |
| lecturer_unassigned | courses | delete | true | 200 |  |
| lecturer_unassigned | chapters | select | true | 200 |  |
| lecturer_unassigned | chapters | insert | false | 403 | new row violates row-level security policy for table "chapters" |
| lecturer_unassigned | chapters | update | true | 200 |  |
| lecturer_unassigned | chapters | delete | true | 200 |  |
| lecturer_unassigned | lessons | select | true | 200 |  |
| lecturer_unassigned | lessons | insert | false | 403 | new row violates row-level security policy for table "lessons" |
| lecturer_unassigned | lessons | update | true | 200 |  |
| lecturer_unassigned | lessons | delete | true | 200 |  |
| lecturer_unassigned | lesson_versions | select | true | 200 |  |
| lecturer_unassigned | lesson_versions | insert | false | 403 | new row violates row-level security policy for table "lesson_versions" |
| lecturer_unassigned | lesson_versions | update | true | 200 |  |
| lecturer_unassigned | lesson_versions | delete | false | 400 | invalid input syntax for type bigint: "00000000-0000-0000-0000-000000000000" |
| registrar | profiles | select | true | 200 |  |
| registrar | profiles | insert | false | 403 | new row violates row-level security policy for table "profiles" |
| registrar | profiles | update | true | 200 |  |
| registrar | profiles | delete | true | 200 |  |
| registrar | students | select | true | 200 |  |
| registrar | students | insert | false | 400 | null value in column "student_id" of relation "students" violates not-null constraint |
| registrar | students | update | true | 200 |  |
| registrar | students | delete | true | 200 |  |
| registrar | applications | select | true | 200 |  |
| registrar | applications | insert | false | 403 | new row violates row-level security policy for table "applications" |
| registrar | applications | update | true | 200 |  |
| registrar | applications | delete | true | 200 |  |
| registrar | application_checklist | select | true | 200 |  |
| registrar | application_checklist | insert | false | 403 | new row violates row-level security policy for table "application_checklist" |
| registrar | application_checklist | update | true | 200 |  |
| registrar | application_checklist | delete | true | 200 |  |
| registrar | application_events | select | true | 200 |  |
| registrar | application_events | insert | false | 403 | new row violates row-level security policy for table "application_events" |
| registrar | application_events | update | true | 200 |  |
| registrar | application_events | delete | true | 200 |  |
| registrar | programmes | select | true | 200 |  |
| registrar | programmes | insert | false | 400 | null value in column "slug" of relation "programmes" violates not-null constraint |
| registrar | programmes | update | true | 200 |  |
| registrar | programmes | delete | true | 200 |  |
| registrar | units | select | true | 200 |  |
| registrar | units | insert | false | 400 | null value in column "code" of relation "units" violates not-null constraint |
| registrar | units | update | true | 200 |  |
| registrar | units | delete | true | 200 |  |
| registrar | academic_sessions | select | true | 200 |  |
| registrar | academic_sessions | insert | false | 400 | null value in column "name" of relation "academic_sessions" violates not-null constraint |
| registrar | academic_sessions | update | true | 200 |  |
| registrar | academic_sessions | delete | true | 200 |  |
| registrar | grades | select | true | 200 |  |
| registrar | grades | insert | false | 400 | null value in column "unit_id" of relation "grades" violates not-null constraint |
| registrar | grades | update | true | 200 |  |
| registrar | grades | delete | true | 200 |  |
| registrar | attendance_records | select | true | 200 |  |
| registrar | attendance_records | insert | false | 400 | null value in column "unit_id" of relation "attendance_records" violates not-null constraint |
| registrar | attendance_records | update | true | 200 |  |
| registrar | attendance_records | delete | true | 200 |  |
| registrar | student_requests | select | true | 200 |  |
| registrar | student_requests | insert | false | 403 | new row violates row-level security policy for table "student_requests" |
| registrar | student_requests | update | true | 200 |  |
| registrar | student_requests | delete | true | 200 |  |
| registrar | invoices | select | true | 200 |  |
| registrar | invoices | insert | false | 403 | new row violates row-level security policy for table "invoices" |
| registrar | invoices | update | true | 200 |  |
| registrar | invoices | delete | true | 200 |  |
| registrar | payments | select | true | 200 |  |
| registrar | payments | insert | false | 403 | new row violates row-level security policy for table "payments" |
| registrar | payments | update | true | 200 |  |
| registrar | payments | delete | true | 200 |  |
| registrar | ledger_entries | select | true | 200 |  |
| registrar | ledger_entries | insert | false | 403 | new row violates row-level security policy for table "ledger_entries" |
| registrar | ledger_entries | update | true | 200 |  |
| registrar | ledger_entries | delete | true | 200 |  |
| registrar | student_holds | select | true | 200 |  |
| registrar | student_holds | insert | false | 403 | new row violates row-level security policy for table "student_holds" |
| registrar | student_holds | update | true | 200 |  |
| registrar | student_holds | delete | true | 200 |  |
| registrar | announcements | select | true | 200 |  |
| registrar | announcements | insert | false | 403 | new row violates row-level security policy for table "announcements" |
| registrar | announcements | update | true | 200 |  |
| registrar | announcements | delete | true | 200 |  |
| registrar | news_posts | select | true | 200 |  |
| registrar | news_posts | insert | false | 403 | new row violates row-level security policy for table "news_posts" |
| registrar | news_posts | update | true | 200 |  |
| registrar | news_posts | delete | true | 200 |  |
| registrar | messages | select | true | 200 |  |
| registrar | messages | insert | false | 400 | null value in column "type" of relation "messages" violates not-null constraint |
| registrar | messages | update | true | 200 |  |
| registrar | messages | delete | true | 200 |  |
| registrar | site_settings | select | true | 200 |  |
| registrar | site_settings | insert | false | 403 | new row violates row-level security policy for table "site_settings" |
| registrar | site_settings | update | true | 200 |  |
| registrar | site_settings | delete | false | 400 | column site_settings.id does not exist |
| registrar | audit_log | select | true | 200 |  |
| registrar | audit_log | insert | false | 403 | new row violates row-level security policy for table "audit_log" |
| registrar | audit_log | update | true | 200 |  |
| registrar | audit_log | delete | false | 400 | invalid input syntax for type bigint: "00000000-0000-0000-0000-000000000000" |
| registrar | unit_lecturers | select | true | 200 |  |
| registrar | unit_lecturers | insert | false | 400 | null value in column "unit_id" of relation "unit_lecturers" violates not-null constraint |
| registrar | unit_lecturers | update | true | 200 |  |
| registrar | unit_lecturers | delete | true | 200 |  |
| registrar | registrations | select | true | 200 |  |
| registrar | registrations | insert | false | 400 | null value in column "user_id" of relation "registrations" violates not-null constraint |
| registrar | registrations | update | true | 200 |  |
| registrar | registrations | delete | true | 200 |  |
| registrar | courses | select | true | 200 |  |
| registrar | courses | insert | false | 403 | new row violates row-level security policy for table "courses" |
| registrar | courses | update | true | 200 |  |
| registrar | courses | delete | true | 200 |  |
| registrar | chapters | select | true | 200 |  |
| registrar | chapters | insert | false | 403 | new row violates row-level security policy for table "chapters" |
| registrar | chapters | update | true | 200 |  |
| registrar | chapters | delete | true | 200 |  |
| registrar | lessons | select | true | 200 |  |
| registrar | lessons | insert | false | 403 | new row violates row-level security policy for table "lessons" |
| registrar | lessons | update | true | 200 |  |
| registrar | lessons | delete | true | 200 |  |
| registrar | lesson_versions | select | true | 200 |  |
| registrar | lesson_versions | insert | false | 403 | new row violates row-level security policy for table "lesson_versions" |
| registrar | lesson_versions | update | true | 200 |  |
| registrar | lesson_versions | delete | false | 400 | invalid input syntax for type bigint: "00000000-0000-0000-0000-000000000000" |