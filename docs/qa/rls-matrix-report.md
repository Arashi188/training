# RLS Matrix Report

Generated: 2026-11-19T16:20:03.043Z
Environment: https://qhadntzjzzgnfwktcbpq.supabase.co

| role | table | op | ok | status | error |
|---|---|---|---|---|---|
| anon | profiles | select | true | 200 |  |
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