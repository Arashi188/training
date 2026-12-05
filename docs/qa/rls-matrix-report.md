# RLS Matrix Report

Generated: 2026-12-03T20:01:20.508Z
Environment: https://qhadntzjzzgnfwktcbpq.supabase.co
Roles: admissions, anon, content_editor, finance, lecturer_assigned, lecturer_unassigned, registrar, student_linked, student_unlinked, super_admin

## Pass/Fail

| role | table | op | expected | actual | pass | detail |
|---|---|---|---|---|---|---|
| admissions | certificates | select | deny | setup_skipped | SKIP | certificates are written only by SECURITY DEFINER RPCs |
| admissions | certificates | insert | deny | setup_skipped | SKIP | certificates are written only by SECURITY DEFINER RPCs |
| admissions | certificates | update | deny | setup_skipped | SKIP | certificates are written only by SECURITY DEFINER RPCs |
| admissions | certificates | delete | deny | setup_skipped | SKIP | certificates are written only by SECURITY DEFINER RPCs |
| admissions | donations | select | deny | setup_skipped | SKIP | donations are recorded via the finance UI with role checks |
| admissions | donations | insert | deny | setup_skipped | SKIP | donations are recorded via the finance UI with role checks |
| admissions | donations | update | deny | setup_skipped | SKIP | donations are recorded via the finance UI with role checks |
| admissions | donations | delete | deny | setup_skipped | SKIP | donations are recorded via the finance UI with role checks |
| admissions | reflection_notes | select | deny | deny | PASS | no row / filtered by RLS |
| admissions | reflection_notes | insert | deny | setup_skipped | SKIP | no insert template |
| admissions | reflection_notes | update | deny | deny | PASS | no actual change via service role (returned 0) |
| admissions | reflection_notes | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| admissions | saved_courses | select | deny | deny | PASS | no row / filtered by RLS |
| admissions | saved_courses | insert | deny | setup_skipped | SKIP | no insert template |
| admissions | saved_courses | update | deny | deny | PASS | no actual change via service role (returned 0) |
| admissions | saved_courses | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| admissions | profiles | select | allow | setup_skipped | SKIP | profiles insert requires auth.users; write checks use existing-row-safe strategy not possible without creating users |
| admissions | profiles | insert | allow | setup_skipped | SKIP | profiles insert requires auth.users; write checks use existing-row-safe strategy not possible without creating users |
| admissions | profiles | update | allow | setup_skipped | SKIP | profiles insert requires auth.users; write checks use existing-row-safe strategy not possible without creating users |
| admissions | profiles | delete | deny | setup_skipped | SKIP | profiles insert requires auth.users; write checks use existing-row-safe strategy not possible without creating users |
| admissions | students | select | allow | deny | FAIL | no row / filtered by RLS |
| admissions | students | insert | allow | deny | FAIL | new row violates row-level security policy for table "students" |
| admissions | students | update | allow | deny | FAIL | no actual change via service role (returned 0) |
| admissions | students | delete | allow | deny | FAIL | row still exists via service role (returned 0) |
| admissions | llm_providers | select | deny | deny | PASS | no row / filtered by RLS |
| admissions | llm_providers | insert | deny | deny | PASS | new row violates row-level security policy for table "llm_providers" |
| admissions | llm_providers | update | deny | deny | PASS | no actual change via service role (returned 0) |
| admissions | llm_providers | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| admissions | llm_provider_state | select | deny | deny | PASS | no row / filtered by RLS |
| admissions | llm_provider_state | insert | deny | setup_skipped | SKIP | no insert template |
| admissions | llm_provider_state | update | deny | deny | PASS | no actual change via service role (returned 0) |
| admissions | llm_provider_state | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| admissions | ai_conversations | select | deny | deny | PASS | no row / filtered by RLS |
| admissions | ai_conversations | insert | deny | deny | PASS | new row violates row-level security policy for table "ai_conversations" |
| admissions | ai_conversations | update | deny | deny | PASS | no actual change via service role (returned 0) |
| admissions | ai_conversations | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| admissions | ai_messages | select | deny | deny | PASS | no row / filtered by RLS |
| admissions | ai_messages | insert | deny | deny | PASS | new row violates row-level security policy for table "ai_messages" |
| admissions | ai_messages | update | deny | deny | PASS | no actual change via service role (returned 0) |
| admissions | ai_messages | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| admissions | ai_usage | select | deny | deny | PASS | no row / filtered by RLS |
| admissions | ai_usage | insert | deny | deny | PASS | new row violates row-level security policy for table "ai_usage" |
| admissions | ai_usage | update | deny | deny | PASS | no actual change via service role (returned 0) |
| admissions | ai_usage | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| admissions | ai_feedback | select | deny | deny | PASS | no row / filtered by RLS |
| admissions | ai_feedback | insert | deny | deny | PASS | new row violates row-level security policy for table "ai_feedback" |
| admissions | ai_feedback | update | deny | deny | PASS | no actual change via service role (returned 0) |
| admissions | ai_feedback | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| admissions | ai_answer_cache | select | deny | deny | PASS | no row / filtered by RLS |
| admissions | ai_answer_cache | insert | deny | deny | PASS | new row violates row-level security policy for table "ai_answer_cache" |
| admissions | ai_answer_cache | update | deny | deny | PASS | no actual change via service role (returned 0) |
| admissions | ai_answer_cache | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| admissions | pronunciations | select | allow | allow | PASS | row visible |
| admissions | pronunciations | insert | deny | deny | PASS | new row violates row-level security policy for table "pronunciations" |
| admissions | pronunciations | update | deny | deny | PASS | no actual change via service role (returned 0) |
| admissions | pronunciations | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| admissions | lesson_versions | select | deny | deny | PASS | no row / filtered by RLS |
| admissions | lesson_versions | insert | deny | deny | PASS | new row violates row-level security policy for table "lesson_versions" |
| admissions | lesson_versions | update | deny | deny | PASS | no actual change via service role (returned 0) |
| admissions | lesson_versions | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| admissions | courses | select | allow | deny | FAIL | no row / filtered by RLS |
| admissions | courses | insert | deny | setup_skipped | SKIP | no insert template |
| admissions | courses | update | deny | deny | PASS | no actual change via service role (returned 0) |
| admissions | courses | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| admissions | chapters | select | allow | deny | FAIL | no row / filtered by RLS |
| admissions | chapters | insert | deny | setup_skipped | SKIP | no insert template |
| admissions | chapters | update | deny | deny | PASS | no actual change via service role (returned 0) |
| admissions | chapters | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| admissions | lessons | select | allow | deny | FAIL | no row / filtered by RLS |
| admissions | lessons | insert | deny | setup_skipped | SKIP | no insert template |
| admissions | lessons | update | deny | deny | PASS | no actual change via service role (returned 0) |
| admissions | lessons | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| admissions | course_access | select | deny | setup_skipped | SKIP | create failed: duplicate key value violates unique constraint "course_access_user_id_course_id_key" |
| admissions | course_access | insert | deny | setup_skipped | SKIP | create failed: duplicate key value violates unique constraint "course_access_user_id_course_id_key" |
| admissions | course_access | update | deny | setup_skipped | SKIP | create failed: duplicate key value violates unique constraint "course_access_user_id_course_id_key" |
| admissions | course_access | delete | deny | setup_skipped | SKIP | create failed: duplicate key value violates unique constraint "course_access_user_id_course_id_key" |
| admissions | orders | select | deny | deny | PASS | no row / filtered by RLS |
| admissions | orders | insert | deny | setup_skipped | SKIP | no insert template |
| admissions | orders | update | deny | deny | PASS | no actual change via service role (returned 0) |
| admissions | orders | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| admissions | order_items | select | deny | deny | PASS | no row / filtered by RLS |
| admissions | order_items | insert | deny | setup_skipped | SKIP | no insert template |
| admissions | order_items | update | deny | deny | PASS | no actual change via service role (returned 0) |
| admissions | order_items | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| admissions | coupons | select | allow | allow | PASS | row visible |
| admissions | coupons | insert | deny | setup_skipped | SKIP | no insert template |
| admissions | coupons | update | deny | deny | PASS | no actual change via service role (returned 0) |
| admissions | coupons | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| admissions | storage:application-documents | select | allow | deny |  | bucket empty or no visible probe object; inconclusive |
| admissions | storage:course-diagrams | select | allow | deny |  | bucket empty or no visible probe object; inconclusive |
| anon | certificates | select | deny | setup_skipped | SKIP | certificates are written only by SECURITY DEFINER RPCs |
| anon | certificates | insert | deny | setup_skipped | SKIP | certificates are written only by SECURITY DEFINER RPCs |
| anon | certificates | update | deny | setup_skipped | SKIP | certificates are written only by SECURITY DEFINER RPCs |
| anon | certificates | delete | deny | setup_skipped | SKIP | certificates are written only by SECURITY DEFINER RPCs |
| anon | donations | select | deny | setup_skipped | SKIP | donations are recorded via the finance UI with role checks |
| anon | donations | insert | deny | setup_skipped | SKIP | donations are recorded via the finance UI with role checks |
| anon | donations | update | deny | setup_skipped | SKIP | donations are recorded via the finance UI with role checks |
| anon | donations | delete | deny | setup_skipped | SKIP | donations are recorded via the finance UI with role checks |
| anon | reflection_notes | select | deny | deny | PASS | no row / filtered by RLS |
| anon | reflection_notes | insert | deny | setup_skipped | SKIP | no insert template |
| anon | reflection_notes | update | deny | deny | PASS | no actual change via service role (returned 0) |
| anon | reflection_notes | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| anon | saved_courses | select | deny | deny | PASS | no row / filtered by RLS |
| anon | saved_courses | insert | deny | setup_skipped | SKIP | no insert template |
| anon | saved_courses | update | deny | deny | PASS | no actual change via service role (returned 0) |
| anon | saved_courses | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| anon | profiles | select | deny | setup_skipped | SKIP | profiles insert requires auth.users; write checks use existing-row-safe strategy not possible without creating users |
| anon | profiles | insert | deny | setup_skipped | SKIP | profiles insert requires auth.users; write checks use existing-row-safe strategy not possible without creating users |
| anon | profiles | update | deny | setup_skipped | SKIP | profiles insert requires auth.users; write checks use existing-row-safe strategy not possible without creating users |
| anon | profiles | delete | deny | setup_skipped | SKIP | profiles insert requires auth.users; write checks use existing-row-safe strategy not possible without creating users |
| anon | students | select | deny | deny | PASS | no row / filtered by RLS |
| anon | students | insert | deny | deny | PASS | new row violates row-level security policy for table "students" |
| anon | students | update | deny | deny | PASS | no actual change via service role (returned 0) |
| anon | students | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| anon | llm_providers | select | deny | deny | PASS | no row / filtered by RLS |
| anon | llm_providers | insert | deny | deny | PASS | new row violates row-level security policy for table "llm_providers" |
| anon | llm_providers | update | deny | deny | PASS | no actual change via service role (returned 0) |
| anon | llm_providers | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| anon | llm_provider_state | select | deny | deny | PASS | no row / filtered by RLS |
| anon | llm_provider_state | insert | deny | setup_skipped | SKIP | no insert template |
| anon | llm_provider_state | update | deny | deny | PASS | no actual change via service role (returned 0) |
| anon | llm_provider_state | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| anon | ai_conversations | select | deny | deny | PASS | no row / filtered by RLS |
| anon | ai_conversations | insert | deny | deny | PASS | new row violates row-level security policy for table "ai_conversations" |
| anon | ai_conversations | update | deny | deny | PASS | no actual change via service role (returned 0) |
| anon | ai_conversations | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| anon | ai_messages | select | deny | deny | PASS | no row / filtered by RLS |
| anon | ai_messages | insert | deny | deny | PASS | new row violates row-level security policy for table "ai_messages" |
| anon | ai_messages | update | deny | deny | PASS | no actual change via service role (returned 0) |
| anon | ai_messages | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| anon | ai_usage | select | deny | deny | PASS | no row / filtered by RLS |
| anon | ai_usage | insert | deny | deny | PASS | new row violates row-level security policy for table "ai_usage" |
| anon | ai_usage | update | deny | deny | PASS | no actual change via service role (returned 0) |
| anon | ai_usage | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| anon | ai_feedback | select | deny | deny | PASS | no row / filtered by RLS |
| anon | ai_feedback | insert | deny | deny | PASS | new row violates row-level security policy for table "ai_feedback" |
| anon | ai_feedback | update | deny | deny | PASS | no actual change via service role (returned 0) |
| anon | ai_feedback | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| anon | ai_answer_cache | select | deny | deny | PASS | no row / filtered by RLS |
| anon | ai_answer_cache | insert | deny | deny | PASS | new row violates row-level security policy for table "ai_answer_cache" |
| anon | ai_answer_cache | update | deny | deny | PASS | no actual change via service role (returned 0) |
| anon | ai_answer_cache | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| anon | pronunciations | select | allow | allow | PASS | row visible |
| anon | pronunciations | insert | deny | deny | PASS | new row violates row-level security policy for table "pronunciations" |
| anon | pronunciations | update | deny | deny | PASS | no actual change via service role (returned 0) |
| anon | pronunciations | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| anon | lesson_versions | select | deny | deny | PASS | no row / filtered by RLS |
| anon | lesson_versions | insert | deny | deny | PASS | new row violates row-level security policy for table "lesson_versions" |
| anon | lesson_versions | update | deny | deny | PASS | no actual change via service role (returned 0) |
| anon | lesson_versions | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| anon | courses | select | deny | deny | PASS | no row / filtered by RLS |
| anon | courses | insert | deny | setup_skipped | SKIP | no insert template |
| anon | courses | update | deny | deny | PASS | no actual change via service role (returned 0) |
| anon | courses | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| anon | chapters | select | deny | deny | PASS | no row / filtered by RLS |
| anon | chapters | insert | deny | setup_skipped | SKIP | no insert template |
| anon | chapters | update | deny | deny | PASS | no actual change via service role (returned 0) |
| anon | chapters | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| anon | lessons | select | deny | deny | PASS | no row / filtered by RLS |
| anon | lessons | insert | deny | setup_skipped | SKIP | no insert template |
| anon | lessons | update | deny | deny | PASS | no actual change via service role (returned 0) |
| anon | lessons | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| anon | course_access | select | deny | setup_skipped | SKIP | create failed: duplicate key value violates unique constraint "course_access_user_id_course_id_key" |
| anon | course_access | insert | deny | setup_skipped | SKIP | create failed: duplicate key value violates unique constraint "course_access_user_id_course_id_key" |
| anon | course_access | update | deny | setup_skipped | SKIP | create failed: duplicate key value violates unique constraint "course_access_user_id_course_id_key" |
| anon | course_access | delete | deny | setup_skipped | SKIP | create failed: duplicate key value violates unique constraint "course_access_user_id_course_id_key" |
| anon | orders | select | deny | deny | PASS | no row / filtered by RLS |
| anon | orders | insert | deny | setup_skipped | SKIP | no insert template |
| anon | orders | update | deny | deny | PASS | no actual change via service role (returned 0) |
| anon | orders | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| anon | order_items | select | deny | deny | PASS | no row / filtered by RLS |
| anon | order_items | insert | deny | setup_skipped | SKIP | no insert template |
| anon | order_items | update | deny | deny | PASS | no actual change via service role (returned 0) |
| anon | order_items | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| anon | coupons | select | allow | allow | PASS | row visible |
| anon | coupons | insert | deny | setup_skipped | SKIP | no insert template |
| anon | coupons | update | deny | deny | PASS | no actual change via service role (returned 0) |
| anon | coupons | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| anon | storage:application-documents | select | deny | deny | PASS | no error, no visible items (RLS-filtered or empty bucket) |
| anon | storage:course-diagrams | select | allow | deny |  | bucket empty or no visible probe object; inconclusive |
| content_editor | certificates | select | deny | setup_skipped | SKIP | certificates are written only by SECURITY DEFINER RPCs |
| content_editor | certificates | insert | deny | setup_skipped | SKIP | certificates are written only by SECURITY DEFINER RPCs |
| content_editor | certificates | update | deny | setup_skipped | SKIP | certificates are written only by SECURITY DEFINER RPCs |
| content_editor | certificates | delete | deny | setup_skipped | SKIP | certificates are written only by SECURITY DEFINER RPCs |
| content_editor | donations | select | deny | setup_skipped | SKIP | donations are recorded via the finance UI with role checks |
| content_editor | donations | insert | deny | setup_skipped | SKIP | donations are recorded via the finance UI with role checks |
| content_editor | donations | update | deny | setup_skipped | SKIP | donations are recorded via the finance UI with role checks |
| content_editor | donations | delete | deny | setup_skipped | SKIP | donations are recorded via the finance UI with role checks |
| content_editor | reflection_notes | select | deny | deny | PASS | no row / filtered by RLS |
| content_editor | reflection_notes | insert | deny | setup_skipped | SKIP | no insert template |
| content_editor | reflection_notes | update | deny | deny | PASS | no actual change via service role (returned 0) |
| content_editor | reflection_notes | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| content_editor | saved_courses | select | deny | deny | PASS | no row / filtered by RLS |
| content_editor | saved_courses | insert | deny | setup_skipped | SKIP | no insert template |
| content_editor | saved_courses | update | deny | deny | PASS | no actual change via service role (returned 0) |
| content_editor | saved_courses | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| content_editor | profiles | select | allow | setup_skipped | SKIP | profiles insert requires auth.users; write checks use existing-row-safe strategy not possible without creating users |
| content_editor | profiles | insert | deny | setup_skipped | SKIP | profiles insert requires auth.users; write checks use existing-row-safe strategy not possible without creating users |
| content_editor | profiles | update | deny | setup_skipped | SKIP | profiles insert requires auth.users; write checks use existing-row-safe strategy not possible without creating users |
| content_editor | profiles | delete | deny | setup_skipped | SKIP | profiles insert requires auth.users; write checks use existing-row-safe strategy not possible without creating users |
| content_editor | students | select | deny | deny | PASS | no row / filtered by RLS |
| content_editor | students | insert | deny | deny | PASS | new row violates row-level security policy for table "students" |
| content_editor | students | update | deny | deny | PASS | no actual change via service role (returned 0) |
| content_editor | students | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| content_editor | llm_providers | select | deny | deny | PASS | no row / filtered by RLS |
| content_editor | llm_providers | insert | deny | deny | PASS | new row violates row-level security policy for table "llm_providers" |
| content_editor | llm_providers | update | deny | deny | PASS | no actual change via service role (returned 0) |
| content_editor | llm_providers | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| content_editor | llm_provider_state | select | deny | deny | PASS | no row / filtered by RLS |
| content_editor | llm_provider_state | insert | deny | setup_skipped | SKIP | no insert template |
| content_editor | llm_provider_state | update | deny | deny | PASS | no actual change via service role (returned 0) |
| content_editor | llm_provider_state | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| content_editor | ai_conversations | select | deny | deny | PASS | no row / filtered by RLS |
| content_editor | ai_conversations | insert | deny | deny | PASS | new row violates row-level security policy for table "ai_conversations" |
| content_editor | ai_conversations | update | deny | deny | PASS | no actual change via service role (returned 0) |
| content_editor | ai_conversations | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| content_editor | ai_messages | select | deny | deny | PASS | no row / filtered by RLS |
| content_editor | ai_messages | insert | deny | deny | PASS | new row violates row-level security policy for table "ai_messages" |
| content_editor | ai_messages | update | deny | deny | PASS | no actual change via service role (returned 0) |
| content_editor | ai_messages | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| content_editor | ai_usage | select | deny | deny | PASS | no row / filtered by RLS |
| content_editor | ai_usage | insert | deny | deny | PASS | new row violates row-level security policy for table "ai_usage" |
| content_editor | ai_usage | update | deny | deny | PASS | no actual change via service role (returned 0) |
| content_editor | ai_usage | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| content_editor | ai_feedback | select | deny | deny | PASS | no row / filtered by RLS |
| content_editor | ai_feedback | insert | deny | deny | PASS | new row violates row-level security policy for table "ai_feedback" |
| content_editor | ai_feedback | update | deny | deny | PASS | no actual change via service role (returned 0) |
| content_editor | ai_feedback | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| content_editor | ai_answer_cache | select | deny | deny | PASS | no row / filtered by RLS |
| content_editor | ai_answer_cache | insert | deny | deny | PASS | new row violates row-level security policy for table "ai_answer_cache" |
| content_editor | ai_answer_cache | update | deny | deny | PASS | no actual change via service role (returned 0) |
| content_editor | ai_answer_cache | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| content_editor | pronunciations | select | allow | allow | PASS | row visible |
| content_editor | pronunciations | insert | allow | deny | FAIL | new row violates row-level security policy for table "pronunciations" |
| content_editor | pronunciations | update | allow | deny | FAIL | no actual change via service role (returned 0) |
| content_editor | pronunciations | delete | allow | deny | FAIL | row still exists via service role (returned 0) |
| content_editor | lesson_versions | select | allow | deny | FAIL | no row / filtered by RLS |
| content_editor | lesson_versions | insert | allow | deny | FAIL | new row violates row-level security policy for table "lesson_versions" |
| content_editor | lesson_versions | update | deny | deny | PASS | no actual change via service role (returned 0) |
| content_editor | lesson_versions | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| content_editor | courses | select | allow | deny | FAIL | no row / filtered by RLS |
| content_editor | courses | insert | allow | setup_skipped | SKIP | no insert template |
| content_editor | courses | update | allow | deny | FAIL | no actual change via service role (returned 0) |
| content_editor | courses | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| content_editor | chapters | select | allow | deny | FAIL | no row / filtered by RLS |
| content_editor | chapters | insert | allow | setup_skipped | SKIP | no insert template |
| content_editor | chapters | update | allow | deny | FAIL | no actual change via service role (returned 0) |
| content_editor | chapters | delete | allow | deny | FAIL | row still exists via service role (returned 0) |
| content_editor | lessons | select | allow | deny | FAIL | no row / filtered by RLS |
| content_editor | lessons | insert | allow | setup_skipped | SKIP | no insert template |
| content_editor | lessons | update | allow | deny | FAIL | no actual change via service role (returned 0) |
| content_editor | lessons | delete | allow | deny | FAIL | row still exists via service role (returned 0) |
| content_editor | course_access | select | deny | setup_skipped | SKIP | create failed: duplicate key value violates unique constraint "course_access_user_id_course_id_key" |
| content_editor | course_access | insert | deny | setup_skipped | SKIP | create failed: duplicate key value violates unique constraint "course_access_user_id_course_id_key" |
| content_editor | course_access | update | deny | setup_skipped | SKIP | create failed: duplicate key value violates unique constraint "course_access_user_id_course_id_key" |
| content_editor | course_access | delete | deny | setup_skipped | SKIP | create failed: duplicate key value violates unique constraint "course_access_user_id_course_id_key" |
| content_editor | orders | select | deny | deny | PASS | no row / filtered by RLS |
| content_editor | orders | insert | deny | setup_skipped | SKIP | no insert template |
| content_editor | orders | update | deny | deny | PASS | no actual change via service role (returned 0) |
| content_editor | orders | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| content_editor | order_items | select | deny | deny | PASS | no row / filtered by RLS |
| content_editor | order_items | insert | deny | setup_skipped | SKIP | no insert template |
| content_editor | order_items | update | deny | deny | PASS | no actual change via service role (returned 0) |
| content_editor | order_items | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| content_editor | coupons | select | allow | allow | PASS | row visible |
| content_editor | coupons | insert | deny | setup_skipped | SKIP | no insert template |
| content_editor | coupons | update | deny | deny | PASS | no actual change via service role (returned 0) |
| content_editor | coupons | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| content_editor | storage:application-documents | select | deny | deny | PASS | no error, no visible items (RLS-filtered or empty bucket) |
| content_editor | storage:course-diagrams | select | allow | deny |  | bucket empty or no visible probe object; inconclusive |
| finance | certificates | select | deny | setup_skipped | SKIP | certificates are written only by SECURITY DEFINER RPCs |
| finance | certificates | insert | deny | setup_skipped | SKIP | certificates are written only by SECURITY DEFINER RPCs |
| finance | certificates | update | deny | setup_skipped | SKIP | certificates are written only by SECURITY DEFINER RPCs |
| finance | certificates | delete | deny | setup_skipped | SKIP | certificates are written only by SECURITY DEFINER RPCs |
| finance | donations | select | allow | setup_skipped | SKIP | donations are recorded via the finance UI with role checks |
| finance | donations | insert | allow | setup_skipped | SKIP | donations are recorded via the finance UI with role checks |
| finance | donations | update | allow | setup_skipped | SKIP | donations are recorded via the finance UI with role checks |
| finance | donations | delete | allow | setup_skipped | SKIP | donations are recorded via the finance UI with role checks |
| finance | reflection_notes | select | deny | deny | PASS | no row / filtered by RLS |
| finance | reflection_notes | insert | deny | setup_skipped | SKIP | no insert template |
| finance | reflection_notes | update | deny | deny | PASS | no actual change via service role (returned 0) |
| finance | reflection_notes | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| finance | saved_courses | select | deny | deny | PASS | no row / filtered by RLS |
| finance | saved_courses | insert | deny | setup_skipped | SKIP | no insert template |
| finance | saved_courses | update | deny | deny | PASS | no actual change via service role (returned 0) |
| finance | saved_courses | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| finance | profiles | select | allow | setup_skipped | SKIP | profiles insert requires auth.users; write checks use existing-row-safe strategy not possible without creating users |
| finance | profiles | insert | deny | setup_skipped | SKIP | profiles insert requires auth.users; write checks use existing-row-safe strategy not possible without creating users |
| finance | profiles | update | deny | setup_skipped | SKIP | profiles insert requires auth.users; write checks use existing-row-safe strategy not possible without creating users |
| finance | profiles | delete | deny | setup_skipped | SKIP | profiles insert requires auth.users; write checks use existing-row-safe strategy not possible without creating users |
| finance | students | select | allow | deny | FAIL | no row / filtered by RLS |
| finance | students | insert | deny | deny | PASS | new row violates row-level security policy for table "students" |
| finance | students | update | deny | deny | PASS | no actual change via service role (returned 0) |
| finance | students | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| finance | llm_providers | select | deny | deny | PASS | no row / filtered by RLS |
| finance | llm_providers | insert | deny | deny | PASS | new row violates row-level security policy for table "llm_providers" |
| finance | llm_providers | update | deny | deny | PASS | no actual change via service role (returned 0) |
| finance | llm_providers | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| finance | llm_provider_state | select | deny | deny | PASS | no row / filtered by RLS |
| finance | llm_provider_state | insert | deny | setup_skipped | SKIP | no insert template |
| finance | llm_provider_state | update | deny | deny | PASS | no actual change via service role (returned 0) |
| finance | llm_provider_state | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| finance | ai_conversations | select | deny | deny | PASS | no row / filtered by RLS |
| finance | ai_conversations | insert | deny | deny | PASS | new row violates row-level security policy for table "ai_conversations" |
| finance | ai_conversations | update | deny | deny | PASS | no actual change via service role (returned 0) |
| finance | ai_conversations | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| finance | ai_messages | select | deny | deny | PASS | no row / filtered by RLS |
| finance | ai_messages | insert | deny | deny | PASS | new row violates row-level security policy for table "ai_messages" |
| finance | ai_messages | update | deny | deny | PASS | no actual change via service role (returned 0) |
| finance | ai_messages | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| finance | ai_usage | select | deny | deny | PASS | no row / filtered by RLS |
| finance | ai_usage | insert | deny | deny | PASS | new row violates row-level security policy for table "ai_usage" |
| finance | ai_usage | update | deny | deny | PASS | no actual change via service role (returned 0) |
| finance | ai_usage | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| finance | ai_feedback | select | deny | deny | PASS | no row / filtered by RLS |
| finance | ai_feedback | insert | deny | deny | PASS | new row violates row-level security policy for table "ai_feedback" |
| finance | ai_feedback | update | deny | deny | PASS | no actual change via service role (returned 0) |
| finance | ai_feedback | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| finance | ai_answer_cache | select | deny | deny | PASS | no row / filtered by RLS |
| finance | ai_answer_cache | insert | deny | deny | PASS | new row violates row-level security policy for table "ai_answer_cache" |
| finance | ai_answer_cache | update | deny | deny | PASS | no actual change via service role (returned 0) |
| finance | ai_answer_cache | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| finance | pronunciations | select | allow | allow | PASS | row visible |
| finance | pronunciations | insert | deny | deny | PASS | new row violates row-level security policy for table "pronunciations" |
| finance | pronunciations | update | deny | deny | PASS | no actual change via service role (returned 0) |
| finance | pronunciations | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| finance | lesson_versions | select | deny | deny | PASS | no row / filtered by RLS |
| finance | lesson_versions | insert | deny | deny | PASS | new row violates row-level security policy for table "lesson_versions" |
| finance | lesson_versions | update | deny | deny | PASS | no actual change via service role (returned 0) |
| finance | lesson_versions | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| finance | courses | select | allow | deny | FAIL | no row / filtered by RLS |
| finance | courses | insert | deny | setup_skipped | SKIP | no insert template |
| finance | courses | update | deny | deny | PASS | no actual change via service role (returned 0) |
| finance | courses | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| finance | chapters | select | allow | deny | FAIL | no row / filtered by RLS |
| finance | chapters | insert | deny | setup_skipped | SKIP | no insert template |
| finance | chapters | update | deny | deny | PASS | no actual change via service role (returned 0) |
| finance | chapters | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| finance | lessons | select | allow | deny | FAIL | no row / filtered by RLS |
| finance | lessons | insert | deny | setup_skipped | SKIP | no insert template |
| finance | lessons | update | deny | deny | PASS | no actual change via service role (returned 0) |
| finance | lessons | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| finance | course_access | select | allow | setup_skipped | SKIP | create failed: duplicate key value violates unique constraint "course_access_user_id_course_id_key" |
| finance | course_access | insert | allow | setup_skipped | SKIP | create failed: duplicate key value violates unique constraint "course_access_user_id_course_id_key" |
| finance | course_access | update | allow | setup_skipped | SKIP | create failed: duplicate key value violates unique constraint "course_access_user_id_course_id_key" |
| finance | course_access | delete | allow | setup_skipped | SKIP | create failed: duplicate key value violates unique constraint "course_access_user_id_course_id_key" |
| finance | orders | select | allow | deny | FAIL | no row / filtered by RLS |
| finance | orders | insert | allow | setup_skipped | SKIP | no insert template |
| finance | orders | update | allow | deny | FAIL | no actual change via service role (returned 0) |
| finance | orders | delete | allow | deny | FAIL | row still exists via service role (returned 0) |
| finance | order_items | select | allow | deny | FAIL | no row / filtered by RLS |
| finance | order_items | insert | allow | setup_skipped | SKIP | no insert template |
| finance | order_items | update | allow | deny | FAIL | no actual change via service role (returned 0) |
| finance | order_items | delete | allow | deny | FAIL | row still exists via service role (returned 0) |
| finance | coupons | select | allow | allow | PASS | row visible |
| finance | coupons | insert | allow | setup_skipped | SKIP | no insert template |
| finance | coupons | update | allow | deny | FAIL | no actual change via service role (returned 0) |
| finance | coupons | delete | allow | deny | FAIL | row still exists via service role (returned 0) |
| finance | storage:application-documents | select | deny | deny | PASS | no error, no visible items (RLS-filtered or empty bucket) |
| finance | storage:course-diagrams | select | allow | deny |  | bucket empty or no visible probe object; inconclusive |
| lecturer_assigned | certificates | select | deny | setup_skipped | SKIP | certificates are written only by SECURITY DEFINER RPCs |
| lecturer_assigned | certificates | insert | deny | setup_skipped | SKIP | certificates are written only by SECURITY DEFINER RPCs |
| lecturer_assigned | certificates | update | deny | setup_skipped | SKIP | certificates are written only by SECURITY DEFINER RPCs |
| lecturer_assigned | certificates | delete | deny | setup_skipped | SKIP | certificates are written only by SECURITY DEFINER RPCs |
| lecturer_assigned | donations | select | deny | setup_skipped | SKIP | donations are recorded via the finance UI with role checks |
| lecturer_assigned | donations | insert | deny | setup_skipped | SKIP | donations are recorded via the finance UI with role checks |
| lecturer_assigned | donations | update | deny | setup_skipped | SKIP | donations are recorded via the finance UI with role checks |
| lecturer_assigned | donations | delete | deny | setup_skipped | SKIP | donations are recorded via the finance UI with role checks |
| lecturer_assigned | reflection_notes | select | deny | deny | PASS | no row / filtered by RLS |
| lecturer_assigned | reflection_notes | insert | deny | setup_skipped | SKIP | no insert template |
| lecturer_assigned | reflection_notes | update | deny | deny | PASS | no actual change via service role (returned 0) |
| lecturer_assigned | reflection_notes | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| lecturer_assigned | saved_courses | select | deny | deny | PASS | no row / filtered by RLS |
| lecturer_assigned | saved_courses | insert | deny | setup_skipped | SKIP | no insert template |
| lecturer_assigned | saved_courses | update | deny | deny | PASS | no actual change via service role (returned 0) |
| lecturer_assigned | saved_courses | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| lecturer_assigned | profiles | select | allow | setup_skipped | SKIP | profiles insert requires auth.users; write checks use existing-row-safe strategy not possible without creating users |
| lecturer_assigned | profiles | insert | deny | setup_skipped | SKIP | profiles insert requires auth.users; write checks use existing-row-safe strategy not possible without creating users |
| lecturer_assigned | profiles | update | deny | setup_skipped | SKIP | profiles insert requires auth.users; write checks use existing-row-safe strategy not possible without creating users |
| lecturer_assigned | profiles | delete | deny | setup_skipped | SKIP | profiles insert requires auth.users; write checks use existing-row-safe strategy not possible without creating users |
| lecturer_assigned | students | select | deny | deny | PASS | no row / filtered by RLS |
| lecturer_assigned | students | insert | deny | deny | PASS | new row violates row-level security policy for table "students" |
| lecturer_assigned | students | update | deny | deny | PASS | no actual change via service role (returned 0) |
| lecturer_assigned | students | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| lecturer_assigned | llm_providers | select | deny | deny | PASS | no row / filtered by RLS |
| lecturer_assigned | llm_providers | insert | deny | deny | PASS | new row violates row-level security policy for table "llm_providers" |
| lecturer_assigned | llm_providers | update | deny | deny | PASS | no actual change via service role (returned 0) |
| lecturer_assigned | llm_providers | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| lecturer_assigned | llm_provider_state | select | deny | deny | PASS | no row / filtered by RLS |
| lecturer_assigned | llm_provider_state | insert | deny | setup_skipped | SKIP | no insert template |
| lecturer_assigned | llm_provider_state | update | deny | deny | PASS | no actual change via service role (returned 0) |
| lecturer_assigned | llm_provider_state | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| lecturer_assigned | ai_conversations | select | deny | deny | PASS | no row / filtered by RLS |
| lecturer_assigned | ai_conversations | insert | deny | deny | PASS | new row violates row-level security policy for table "ai_conversations" |
| lecturer_assigned | ai_conversations | update | deny | deny | PASS | no actual change via service role (returned 0) |
| lecturer_assigned | ai_conversations | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| lecturer_assigned | ai_messages | select | deny | deny | PASS | no row / filtered by RLS |
| lecturer_assigned | ai_messages | insert | deny | deny | PASS | new row violates row-level security policy for table "ai_messages" |
| lecturer_assigned | ai_messages | update | deny | deny | PASS | no actual change via service role (returned 0) |
| lecturer_assigned | ai_messages | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| lecturer_assigned | ai_usage | select | deny | deny | PASS | no row / filtered by RLS |
| lecturer_assigned | ai_usage | insert | deny | deny | PASS | new row violates row-level security policy for table "ai_usage" |
| lecturer_assigned | ai_usage | update | deny | deny | PASS | no actual change via service role (returned 0) |
| lecturer_assigned | ai_usage | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| lecturer_assigned | ai_feedback | select | deny | deny | PASS | no row / filtered by RLS |
| lecturer_assigned | ai_feedback | insert | deny | deny | PASS | new row violates row-level security policy for table "ai_feedback" |
| lecturer_assigned | ai_feedback | update | deny | deny | PASS | no actual change via service role (returned 0) |
| lecturer_assigned | ai_feedback | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| lecturer_assigned | ai_answer_cache | select | deny | deny | PASS | no row / filtered by RLS |
| lecturer_assigned | ai_answer_cache | insert | deny | deny | PASS | new row violates row-level security policy for table "ai_answer_cache" |
| lecturer_assigned | ai_answer_cache | update | deny | deny | PASS | no actual change via service role (returned 0) |
| lecturer_assigned | ai_answer_cache | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| lecturer_assigned | pronunciations | select | allow | allow | PASS | row visible |
| lecturer_assigned | pronunciations | insert | deny | deny | PASS | new row violates row-level security policy for table "pronunciations" |
| lecturer_assigned | pronunciations | update | deny | deny | PASS | no actual change via service role (returned 0) |
| lecturer_assigned | pronunciations | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| lecturer_assigned | lesson_versions | select | deny | deny | PASS | no row / filtered by RLS |
| lecturer_assigned | lesson_versions | insert | deny | deny | PASS | new row violates row-level security policy for table "lesson_versions" |
| lecturer_assigned | lesson_versions | update | deny | deny | PASS | no actual change via service role (returned 0) |
| lecturer_assigned | lesson_versions | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| lecturer_assigned | courses | select | allow | deny | FAIL | no row / filtered by RLS |
| lecturer_assigned | courses | insert | deny | setup_skipped | SKIP | no insert template |
| lecturer_assigned | courses | update | deny | deny | PASS | no actual change via service role (returned 0) |
| lecturer_assigned | courses | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| lecturer_assigned | chapters | select | allow | deny | FAIL | no row / filtered by RLS |
| lecturer_assigned | chapters | insert | deny | setup_skipped | SKIP | no insert template |
| lecturer_assigned | chapters | update | deny | deny | PASS | no actual change via service role (returned 0) |
| lecturer_assigned | chapters | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| lecturer_assigned | lessons | select | allow | deny | FAIL | no row / filtered by RLS |
| lecturer_assigned | lessons | insert | deny | setup_skipped | SKIP | no insert template |
| lecturer_assigned | lessons | update | deny | deny | PASS | no actual change via service role (returned 0) |
| lecturer_assigned | lessons | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| lecturer_assigned | course_access | select | deny | setup_skipped | SKIP | create failed: duplicate key value violates unique constraint "course_access_user_id_course_id_key" |
| lecturer_assigned | course_access | insert | deny | setup_skipped | SKIP | create failed: duplicate key value violates unique constraint "course_access_user_id_course_id_key" |
| lecturer_assigned | course_access | update | deny | setup_skipped | SKIP | create failed: duplicate key value violates unique constraint "course_access_user_id_course_id_key" |
| lecturer_assigned | course_access | delete | deny | setup_skipped | SKIP | create failed: duplicate key value violates unique constraint "course_access_user_id_course_id_key" |
| lecturer_assigned | orders | select | deny | deny | PASS | no row / filtered by RLS |
| lecturer_assigned | orders | insert | deny | setup_skipped | SKIP | no insert template |
| lecturer_assigned | orders | update | deny | deny | PASS | no actual change via service role (returned 0) |
| lecturer_assigned | orders | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| lecturer_assigned | order_items | select | deny | deny | PASS | no row / filtered by RLS |
| lecturer_assigned | order_items | insert | deny | setup_skipped | SKIP | no insert template |
| lecturer_assigned | order_items | update | deny | deny | PASS | no actual change via service role (returned 0) |
| lecturer_assigned | order_items | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| lecturer_assigned | coupons | select | allow | allow | PASS | row visible |
| lecturer_assigned | coupons | insert | deny | setup_skipped | SKIP | no insert template |
| lecturer_assigned | coupons | update | deny | deny | PASS | no actual change via service role (returned 0) |
| lecturer_assigned | coupons | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| lecturer_assigned | storage:application-documents | select | deny | deny | PASS | no error, no visible items (RLS-filtered or empty bucket) |
| lecturer_assigned | storage:course-diagrams | select | allow | deny |  | bucket empty or no visible probe object; inconclusive |
| lecturer_unassigned | certificates | select | deny | setup_skipped | SKIP | certificates are written only by SECURITY DEFINER RPCs |
| lecturer_unassigned | certificates | insert | deny | setup_skipped | SKIP | certificates are written only by SECURITY DEFINER RPCs |
| lecturer_unassigned | certificates | update | deny | setup_skipped | SKIP | certificates are written only by SECURITY DEFINER RPCs |
| lecturer_unassigned | certificates | delete | deny | setup_skipped | SKIP | certificates are written only by SECURITY DEFINER RPCs |
| lecturer_unassigned | donations | select | deny | setup_skipped | SKIP | donations are recorded via the finance UI with role checks |
| lecturer_unassigned | donations | insert | deny | setup_skipped | SKIP | donations are recorded via the finance UI with role checks |
| lecturer_unassigned | donations | update | deny | setup_skipped | SKIP | donations are recorded via the finance UI with role checks |
| lecturer_unassigned | donations | delete | deny | setup_skipped | SKIP | donations are recorded via the finance UI with role checks |
| lecturer_unassigned | reflection_notes | select | deny | deny | PASS | no row / filtered by RLS |
| lecturer_unassigned | reflection_notes | insert | deny | setup_skipped | SKIP | no insert template |
| lecturer_unassigned | reflection_notes | update | deny | deny | PASS | no actual change via service role (returned 0) |
| lecturer_unassigned | reflection_notes | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| lecturer_unassigned | saved_courses | select | deny | deny | PASS | no row / filtered by RLS |
| lecturer_unassigned | saved_courses | insert | deny | setup_skipped | SKIP | no insert template |
| lecturer_unassigned | saved_courses | update | deny | deny | PASS | no actual change via service role (returned 0) |
| lecturer_unassigned | saved_courses | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| lecturer_unassigned | profiles | select | allow | setup_skipped | SKIP | profiles insert requires auth.users; write checks use existing-row-safe strategy not possible without creating users |
| lecturer_unassigned | profiles | insert | deny | setup_skipped | SKIP | profiles insert requires auth.users; write checks use existing-row-safe strategy not possible without creating users |
| lecturer_unassigned | profiles | update | deny | setup_skipped | SKIP | profiles insert requires auth.users; write checks use existing-row-safe strategy not possible without creating users |
| lecturer_unassigned | profiles | delete | deny | setup_skipped | SKIP | profiles insert requires auth.users; write checks use existing-row-safe strategy not possible without creating users |
| lecturer_unassigned | students | select | deny | deny | PASS | no row / filtered by RLS |
| lecturer_unassigned | students | insert | deny | deny | PASS | new row violates row-level security policy for table "students" |
| lecturer_unassigned | students | update | deny | deny | PASS | no actual change via service role (returned 0) |
| lecturer_unassigned | students | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| lecturer_unassigned | llm_providers | select | deny | deny | PASS | no row / filtered by RLS |
| lecturer_unassigned | llm_providers | insert | deny | deny | PASS | new row violates row-level security policy for table "llm_providers" |
| lecturer_unassigned | llm_providers | update | deny | deny | PASS | no actual change via service role (returned 0) |
| lecturer_unassigned | llm_providers | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| lecturer_unassigned | llm_provider_state | select | deny | deny | PASS | no row / filtered by RLS |
| lecturer_unassigned | llm_provider_state | insert | deny | setup_skipped | SKIP | no insert template |
| lecturer_unassigned | llm_provider_state | update | deny | deny | PASS | no actual change via service role (returned 0) |
| lecturer_unassigned | llm_provider_state | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| lecturer_unassigned | ai_conversations | select | deny | deny | PASS | no row / filtered by RLS |
| lecturer_unassigned | ai_conversations | insert | deny | deny | PASS | new row violates row-level security policy for table "ai_conversations" |
| lecturer_unassigned | ai_conversations | update | deny | deny | PASS | no actual change via service role (returned 0) |
| lecturer_unassigned | ai_conversations | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| lecturer_unassigned | ai_messages | select | deny | deny | PASS | no row / filtered by RLS |
| lecturer_unassigned | ai_messages | insert | deny | deny | PASS | new row violates row-level security policy for table "ai_messages" |
| lecturer_unassigned | ai_messages | update | deny | deny | PASS | no actual change via service role (returned 0) |
| lecturer_unassigned | ai_messages | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| lecturer_unassigned | ai_usage | select | deny | deny | PASS | no row / filtered by RLS |
| lecturer_unassigned | ai_usage | insert | deny | deny | PASS | new row violates row-level security policy for table "ai_usage" |
| lecturer_unassigned | ai_usage | update | deny | deny | PASS | no actual change via service role (returned 0) |
| lecturer_unassigned | ai_usage | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| lecturer_unassigned | ai_feedback | select | deny | deny | PASS | no row / filtered by RLS |
| lecturer_unassigned | ai_feedback | insert | deny | deny | PASS | new row violates row-level security policy for table "ai_feedback" |
| lecturer_unassigned | ai_feedback | update | deny | deny | PASS | no actual change via service role (returned 0) |
| lecturer_unassigned | ai_feedback | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| lecturer_unassigned | ai_answer_cache | select | deny | deny | PASS | no row / filtered by RLS |
| lecturer_unassigned | ai_answer_cache | insert | deny | deny | PASS | new row violates row-level security policy for table "ai_answer_cache" |
| lecturer_unassigned | ai_answer_cache | update | deny | deny | PASS | no actual change via service role (returned 0) |
| lecturer_unassigned | ai_answer_cache | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| lecturer_unassigned | pronunciations | select | allow | allow | PASS | row visible |
| lecturer_unassigned | pronunciations | insert | deny | deny | PASS | new row violates row-level security policy for table "pronunciations" |
| lecturer_unassigned | pronunciations | update | deny | deny | PASS | no actual change via service role (returned 0) |
| lecturer_unassigned | pronunciations | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| lecturer_unassigned | lesson_versions | select | deny | deny | PASS | no row / filtered by RLS |
| lecturer_unassigned | lesson_versions | insert | deny | deny | PASS | new row violates row-level security policy for table "lesson_versions" |
| lecturer_unassigned | lesson_versions | update | deny | deny | PASS | no actual change via service role (returned 0) |
| lecturer_unassigned | lesson_versions | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| lecturer_unassigned | courses | select | allow | deny | FAIL | no row / filtered by RLS |
| lecturer_unassigned | courses | insert | deny | setup_skipped | SKIP | no insert template |
| lecturer_unassigned | courses | update | deny | deny | PASS | no actual change via service role (returned 0) |
| lecturer_unassigned | courses | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| lecturer_unassigned | chapters | select | allow | deny | FAIL | no row / filtered by RLS |
| lecturer_unassigned | chapters | insert | deny | setup_skipped | SKIP | no insert template |
| lecturer_unassigned | chapters | update | deny | deny | PASS | no actual change via service role (returned 0) |
| lecturer_unassigned | chapters | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| lecturer_unassigned | lessons | select | allow | deny | FAIL | no row / filtered by RLS |
| lecturer_unassigned | lessons | insert | deny | setup_skipped | SKIP | no insert template |
| lecturer_unassigned | lessons | update | deny | deny | PASS | no actual change via service role (returned 0) |
| lecturer_unassigned | lessons | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| lecturer_unassigned | course_access | select | deny | setup_skipped | SKIP | create failed: duplicate key value violates unique constraint "course_access_user_id_course_id_key" |
| lecturer_unassigned | course_access | insert | deny | setup_skipped | SKIP | create failed: duplicate key value violates unique constraint "course_access_user_id_course_id_key" |
| lecturer_unassigned | course_access | update | deny | setup_skipped | SKIP | create failed: duplicate key value violates unique constraint "course_access_user_id_course_id_key" |
| lecturer_unassigned | course_access | delete | deny | setup_skipped | SKIP | create failed: duplicate key value violates unique constraint "course_access_user_id_course_id_key" |
| lecturer_unassigned | orders | select | deny | deny | PASS | no row / filtered by RLS |
| lecturer_unassigned | orders | insert | deny | setup_skipped | SKIP | no insert template |
| lecturer_unassigned | orders | update | deny | deny | PASS | no actual change via service role (returned 0) |
| lecturer_unassigned | orders | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| lecturer_unassigned | order_items | select | deny | deny | PASS | no row / filtered by RLS |
| lecturer_unassigned | order_items | insert | deny | setup_skipped | SKIP | no insert template |
| lecturer_unassigned | order_items | update | deny | deny | PASS | no actual change via service role (returned 0) |
| lecturer_unassigned | order_items | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| lecturer_unassigned | coupons | select | allow | allow | PASS | row visible |
| lecturer_unassigned | coupons | insert | deny | setup_skipped | SKIP | no insert template |
| lecturer_unassigned | coupons | update | deny | deny | PASS | no actual change via service role (returned 0) |
| lecturer_unassigned | coupons | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| lecturer_unassigned | storage:application-documents | select | deny | deny | PASS | no error, no visible items (RLS-filtered or empty bucket) |
| lecturer_unassigned | storage:course-diagrams | select | allow | deny |  | bucket empty or no visible probe object; inconclusive |
| registrar | certificates | select | allow | setup_skipped | SKIP | certificates are written only by SECURITY DEFINER RPCs |
| registrar | certificates | insert | deny | setup_skipped | SKIP | certificates are written only by SECURITY DEFINER RPCs |
| registrar | certificates | update | deny | setup_skipped | SKIP | certificates are written only by SECURITY DEFINER RPCs |
| registrar | certificates | delete | deny | setup_skipped | SKIP | certificates are written only by SECURITY DEFINER RPCs |
| registrar | donations | select | deny | setup_skipped | SKIP | donations are recorded via the finance UI with role checks |
| registrar | donations | insert | deny | setup_skipped | SKIP | donations are recorded via the finance UI with role checks |
| registrar | donations | update | deny | setup_skipped | SKIP | donations are recorded via the finance UI with role checks |
| registrar | donations | delete | deny | setup_skipped | SKIP | donations are recorded via the finance UI with role checks |
| registrar | reflection_notes | select | deny | deny | PASS | no row / filtered by RLS |
| registrar | reflection_notes | insert | deny | setup_skipped | SKIP | no insert template |
| registrar | reflection_notes | update | deny | deny | PASS | no actual change via service role (returned 0) |
| registrar | reflection_notes | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| registrar | saved_courses | select | deny | deny | PASS | no row / filtered by RLS |
| registrar | saved_courses | insert | deny | setup_skipped | SKIP | no insert template |
| registrar | saved_courses | update | deny | deny | PASS | no actual change via service role (returned 0) |
| registrar | saved_courses | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| registrar | profiles | select | allow | setup_skipped | SKIP | profiles insert requires auth.users; write checks use existing-row-safe strategy not possible without creating users |
| registrar | profiles | insert | allow | setup_skipped | SKIP | profiles insert requires auth.users; write checks use existing-row-safe strategy not possible without creating users |
| registrar | profiles | update | allow | setup_skipped | SKIP | profiles insert requires auth.users; write checks use existing-row-safe strategy not possible without creating users |
| registrar | profiles | delete | deny | setup_skipped | SKIP | profiles insert requires auth.users; write checks use existing-row-safe strategy not possible without creating users |
| registrar | students | select | allow | deny | FAIL | no row / filtered by RLS |
| registrar | students | insert | allow | deny | FAIL | new row violates row-level security policy for table "students" |
| registrar | students | update | allow | deny | FAIL | no actual change via service role (returned 0) |
| registrar | students | delete | allow | deny | FAIL | row still exists via service role (returned 0) |
| registrar | llm_providers | select | deny | deny | PASS | no row / filtered by RLS |
| registrar | llm_providers | insert | deny | deny | PASS | new row violates row-level security policy for table "llm_providers" |
| registrar | llm_providers | update | deny | deny | PASS | no actual change via service role (returned 0) |
| registrar | llm_providers | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| registrar | llm_provider_state | select | deny | deny | PASS | no row / filtered by RLS |
| registrar | llm_provider_state | insert | deny | setup_skipped | SKIP | no insert template |
| registrar | llm_provider_state | update | deny | deny | PASS | no actual change via service role (returned 0) |
| registrar | llm_provider_state | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| registrar | ai_conversations | select | deny | deny | PASS | no row / filtered by RLS |
| registrar | ai_conversations | insert | deny | deny | PASS | new row violates row-level security policy for table "ai_conversations" |
| registrar | ai_conversations | update | deny | deny | PASS | no actual change via service role (returned 0) |
| registrar | ai_conversations | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| registrar | ai_messages | select | deny | deny | PASS | no row / filtered by RLS |
| registrar | ai_messages | insert | deny | deny | PASS | new row violates row-level security policy for table "ai_messages" |
| registrar | ai_messages | update | deny | deny | PASS | no actual change via service role (returned 0) |
| registrar | ai_messages | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| registrar | ai_usage | select | deny | deny | PASS | no row / filtered by RLS |
| registrar | ai_usage | insert | deny | deny | PASS | new row violates row-level security policy for table "ai_usage" |
| registrar | ai_usage | update | deny | deny | PASS | no actual change via service role (returned 0) |
| registrar | ai_usage | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| registrar | ai_feedback | select | deny | deny | PASS | no row / filtered by RLS |
| registrar | ai_feedback | insert | deny | deny | PASS | new row violates row-level security policy for table "ai_feedback" |
| registrar | ai_feedback | update | deny | deny | PASS | no actual change via service role (returned 0) |
| registrar | ai_feedback | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| registrar | ai_answer_cache | select | deny | deny | PASS | no row / filtered by RLS |
| registrar | ai_answer_cache | insert | deny | deny | PASS | new row violates row-level security policy for table "ai_answer_cache" |
| registrar | ai_answer_cache | update | deny | deny | PASS | no actual change via service role (returned 0) |
| registrar | ai_answer_cache | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| registrar | pronunciations | select | allow | allow | PASS | row visible |
| registrar | pronunciations | insert | deny | deny | PASS | new row violates row-level security policy for table "pronunciations" |
| registrar | pronunciations | update | deny | deny | PASS | no actual change via service role (returned 0) |
| registrar | pronunciations | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| registrar | lesson_versions | select | deny | deny | PASS | no row / filtered by RLS |
| registrar | lesson_versions | insert | deny | deny | PASS | new row violates row-level security policy for table "lesson_versions" |
| registrar | lesson_versions | update | deny | deny | PASS | no actual change via service role (returned 0) |
| registrar | lesson_versions | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| registrar | courses | select | allow | deny | FAIL | no row / filtered by RLS |
| registrar | courses | insert | deny | setup_skipped | SKIP | no insert template |
| registrar | courses | update | deny | deny | PASS | no actual change via service role (returned 0) |
| registrar | courses | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| registrar | chapters | select | allow | deny | FAIL | no row / filtered by RLS |
| registrar | chapters | insert | deny | setup_skipped | SKIP | no insert template |
| registrar | chapters | update | deny | deny | PASS | no actual change via service role (returned 0) |
| registrar | chapters | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| registrar | lessons | select | allow | deny | FAIL | no row / filtered by RLS |
| registrar | lessons | insert | deny | setup_skipped | SKIP | no insert template |
| registrar | lessons | update | deny | deny | PASS | no actual change via service role (returned 0) |
| registrar | lessons | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| registrar | course_access | select | deny | setup_skipped | SKIP | create failed: duplicate key value violates unique constraint "course_access_user_id_course_id_key" |
| registrar | course_access | insert | deny | setup_skipped | SKIP | create failed: duplicate key value violates unique constraint "course_access_user_id_course_id_key" |
| registrar | course_access | update | deny | setup_skipped | SKIP | create failed: duplicate key value violates unique constraint "course_access_user_id_course_id_key" |
| registrar | course_access | delete | deny | setup_skipped | SKIP | create failed: duplicate key value violates unique constraint "course_access_user_id_course_id_key" |
| registrar | orders | select | deny | deny | PASS | no row / filtered by RLS |
| registrar | orders | insert | deny | setup_skipped | SKIP | no insert template |
| registrar | orders | update | deny | deny | PASS | no actual change via service role (returned 0) |
| registrar | orders | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| registrar | order_items | select | deny | deny | PASS | no row / filtered by RLS |
| registrar | order_items | insert | deny | setup_skipped | SKIP | no insert template |
| registrar | order_items | update | deny | deny | PASS | no actual change via service role (returned 0) |
| registrar | order_items | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| registrar | coupons | select | allow | allow | PASS | row visible |
| registrar | coupons | insert | deny | setup_skipped | SKIP | no insert template |
| registrar | coupons | update | deny | deny | PASS | no actual change via service role (returned 0) |
| registrar | coupons | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| registrar | storage:application-documents | select | deny | deny | PASS | no error, no visible items (RLS-filtered or empty bucket) |
| registrar | storage:course-diagrams | select | allow | deny |  | bucket empty or no visible probe object; inconclusive |
| student_linked | certificates | select | deny | setup_skipped | SKIP | certificates are written only by SECURITY DEFINER RPCs |
| student_linked | certificates | insert | deny | setup_skipped | SKIP | certificates are written only by SECURITY DEFINER RPCs |
| student_linked | certificates | update | deny | setup_skipped | SKIP | certificates are written only by SECURITY DEFINER RPCs |
| student_linked | certificates | delete | deny | setup_skipped | SKIP | certificates are written only by SECURITY DEFINER RPCs |
| student_linked | donations | select | deny | setup_skipped | SKIP | donations are recorded via the finance UI with role checks |
| student_linked | donations | insert | deny | setup_skipped | SKIP | donations are recorded via the finance UI with role checks |
| student_linked | donations | update | deny | setup_skipped | SKIP | donations are recorded via the finance UI with role checks |
| student_linked | donations | delete | deny | setup_skipped | SKIP | donations are recorded via the finance UI with role checks |
| student_linked | reflection_notes | select | deny | deny | PASS | no row / filtered by RLS |
| student_linked | reflection_notes | insert | deny | setup_skipped | SKIP | no insert template |
| student_linked | reflection_notes | update | deny | deny | PASS | no actual change via service role (returned 0) |
| student_linked | reflection_notes | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| student_linked | saved_courses | select | deny | deny | PASS | no row / filtered by RLS |
| student_linked | saved_courses | insert | deny | setup_skipped | SKIP | no insert template |
| student_linked | saved_courses | update | deny | deny | PASS | no actual change via service role (returned 0) |
| student_linked | saved_courses | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| student_linked | profiles | select | deny | setup_skipped | SKIP | profiles insert requires auth.users; write checks use existing-row-safe strategy not possible without creating users |
| student_linked | profiles | insert | deny | setup_skipped | SKIP | profiles insert requires auth.users; write checks use existing-row-safe strategy not possible without creating users |
| student_linked | profiles | update | deny | setup_skipped | SKIP | profiles insert requires auth.users; write checks use existing-row-safe strategy not possible without creating users |
| student_linked | profiles | delete | deny | setup_skipped | SKIP | profiles insert requires auth.users; write checks use existing-row-safe strategy not possible without creating users |
| student_linked | students | select | deny | deny | PASS | no row / filtered by RLS |
| student_linked | students | insert | deny | deny | PASS | new row violates row-level security policy for table "students" |
| student_linked | students | update | deny | deny | PASS | no actual change via service role (returned 0) |
| student_linked | students | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| student_linked | llm_providers | select | deny | deny | PASS | no row / filtered by RLS |
| student_linked | llm_providers | insert | deny | deny | PASS | new row violates row-level security policy for table "llm_providers" |
| student_linked | llm_providers | update | deny | deny | PASS | no actual change via service role (returned 0) |
| student_linked | llm_providers | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| student_linked | llm_provider_state | select | deny | deny | PASS | no row / filtered by RLS |
| student_linked | llm_provider_state | insert | deny | setup_skipped | SKIP | no insert template |
| student_linked | llm_provider_state | update | deny | deny | PASS | no actual change via service role (returned 0) |
| student_linked | llm_provider_state | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| student_linked | ai_conversations | select | deny | deny | PASS | no row / filtered by RLS |
| student_linked | ai_conversations | insert | deny | deny | PASS | new row violates row-level security policy for table "ai_conversations" |
| student_linked | ai_conversations | update | deny | deny | PASS | no actual change via service role (returned 0) |
| student_linked | ai_conversations | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| student_linked | ai_messages | select | deny | deny | PASS | no row / filtered by RLS |
| student_linked | ai_messages | insert | deny | deny | PASS | new row violates row-level security policy for table "ai_messages" |
| student_linked | ai_messages | update | deny | deny | PASS | no actual change via service role (returned 0) |
| student_linked | ai_messages | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| student_linked | ai_usage | select | deny | deny | PASS | no row / filtered by RLS |
| student_linked | ai_usage | insert | deny | deny | PASS | new row violates row-level security policy for table "ai_usage" |
| student_linked | ai_usage | update | deny | deny | PASS | no actual change via service role (returned 0) |
| student_linked | ai_usage | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| student_linked | ai_feedback | select | deny | deny | PASS | no row / filtered by RLS |
| student_linked | ai_feedback | insert | deny | deny | PASS | new row violates row-level security policy for table "ai_feedback" |
| student_linked | ai_feedback | update | deny | deny | PASS | no actual change via service role (returned 0) |
| student_linked | ai_feedback | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| student_linked | ai_answer_cache | select | deny | deny | PASS | no row / filtered by RLS |
| student_linked | ai_answer_cache | insert | deny | deny | PASS | new row violates row-level security policy for table "ai_answer_cache" |
| student_linked | ai_answer_cache | update | deny | deny | PASS | no actual change via service role (returned 0) |
| student_linked | ai_answer_cache | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| student_linked | pronunciations | select | allow | allow | PASS | row visible |
| student_linked | pronunciations | insert | deny | deny | PASS | new row violates row-level security policy for table "pronunciations" |
| student_linked | pronunciations | update | deny | deny | PASS | no actual change via service role (returned 0) |
| student_linked | pronunciations | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| student_linked | lesson_versions | select | deny | deny | PASS | no row / filtered by RLS |
| student_linked | lesson_versions | insert | deny | deny | PASS | new row violates row-level security policy for table "lesson_versions" |
| student_linked | lesson_versions | update | deny | deny | PASS | no actual change via service role (returned 0) |
| student_linked | lesson_versions | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| student_linked | courses | select | deny | deny | PASS | no row / filtered by RLS |
| student_linked | courses | insert | deny | setup_skipped | SKIP | no insert template |
| student_linked | courses | update | deny | deny | PASS | no actual change via service role (returned 0) |
| student_linked | courses | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| student_linked | chapters | select | deny | deny | PASS | no row / filtered by RLS |
| student_linked | chapters | insert | deny | setup_skipped | SKIP | no insert template |
| student_linked | chapters | update | deny | deny | PASS | no actual change via service role (returned 0) |
| student_linked | chapters | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| student_linked | lessons | select | deny | deny | PASS | no row / filtered by RLS |
| student_linked | lessons | insert | deny | setup_skipped | SKIP | no insert template |
| student_linked | lessons | update | deny | deny | PASS | no actual change via service role (returned 0) |
| student_linked | lessons | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| student_linked | course_access | select | deny | setup_skipped | SKIP | create failed: duplicate key value violates unique constraint "course_access_user_id_course_id_key" |
| student_linked | course_access | insert | deny | setup_skipped | SKIP | create failed: duplicate key value violates unique constraint "course_access_user_id_course_id_key" |
| student_linked | course_access | update | deny | setup_skipped | SKIP | create failed: duplicate key value violates unique constraint "course_access_user_id_course_id_key" |
| student_linked | course_access | delete | deny | setup_skipped | SKIP | create failed: duplicate key value violates unique constraint "course_access_user_id_course_id_key" |
| student_linked | orders | select | deny | deny | PASS | no row / filtered by RLS |
| student_linked | orders | insert | deny | setup_skipped | SKIP | no insert template |
| student_linked | orders | update | deny | deny | PASS | no actual change via service role (returned 0) |
| student_linked | orders | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| student_linked | order_items | select | deny | deny | PASS | no row / filtered by RLS |
| student_linked | order_items | insert | deny | setup_skipped | SKIP | no insert template |
| student_linked | order_items | update | deny | deny | PASS | no actual change via service role (returned 0) |
| student_linked | order_items | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| student_linked | coupons | select | allow | allow | PASS | row visible |
| student_linked | coupons | insert | deny | setup_skipped | SKIP | no insert template |
| student_linked | coupons | update | deny | deny | PASS | no actual change via service role (returned 0) |
| student_linked | coupons | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| student_linked | storage:application-documents | select | deny | deny | PASS | no error, no visible items (RLS-filtered or empty bucket) |
| student_linked | storage:course-diagrams | select | allow | deny |  | bucket empty or no visible probe object; inconclusive |
| student_unlinked | certificates | select | deny | setup_skipped | SKIP | certificates are written only by SECURITY DEFINER RPCs |
| student_unlinked | certificates | insert | deny | setup_skipped | SKIP | certificates are written only by SECURITY DEFINER RPCs |
| student_unlinked | certificates | update | deny | setup_skipped | SKIP | certificates are written only by SECURITY DEFINER RPCs |
| student_unlinked | certificates | delete | deny | setup_skipped | SKIP | certificates are written only by SECURITY DEFINER RPCs |
| student_unlinked | donations | select | deny | setup_skipped | SKIP | donations are recorded via the finance UI with role checks |
| student_unlinked | donations | insert | deny | setup_skipped | SKIP | donations are recorded via the finance UI with role checks |
| student_unlinked | donations | update | deny | setup_skipped | SKIP | donations are recorded via the finance UI with role checks |
| student_unlinked | donations | delete | deny | setup_skipped | SKIP | donations are recorded via the finance UI with role checks |
| student_unlinked | reflection_notes | select | deny | deny | PASS | no row / filtered by RLS |
| student_unlinked | reflection_notes | insert | deny | setup_skipped | SKIP | no insert template |
| student_unlinked | reflection_notes | update | deny | deny | PASS | no actual change via service role (returned 0) |
| student_unlinked | reflection_notes | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| student_unlinked | saved_courses | select | deny | deny | PASS | no row / filtered by RLS |
| student_unlinked | saved_courses | insert | deny | setup_skipped | SKIP | no insert template |
| student_unlinked | saved_courses | update | deny | deny | PASS | no actual change via service role (returned 0) |
| student_unlinked | saved_courses | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| student_unlinked | profiles | select | deny | setup_skipped | SKIP | profiles insert requires auth.users; write checks use existing-row-safe strategy not possible without creating users |
| student_unlinked | profiles | insert | deny | setup_skipped | SKIP | profiles insert requires auth.users; write checks use existing-row-safe strategy not possible without creating users |
| student_unlinked | profiles | update | deny | setup_skipped | SKIP | profiles insert requires auth.users; write checks use existing-row-safe strategy not possible without creating users |
| student_unlinked | profiles | delete | deny | setup_skipped | SKIP | profiles insert requires auth.users; write checks use existing-row-safe strategy not possible without creating users |
| student_unlinked | students | select | deny | deny | PASS | no row / filtered by RLS |
| student_unlinked | students | insert | deny | deny | PASS | new row violates row-level security policy for table "students" |
| student_unlinked | students | update | deny | deny | PASS | no actual change via service role (returned 0) |
| student_unlinked | students | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| student_unlinked | llm_providers | select | deny | deny | PASS | no row / filtered by RLS |
| student_unlinked | llm_providers | insert | deny | deny | PASS | new row violates row-level security policy for table "llm_providers" |
| student_unlinked | llm_providers | update | deny | deny | PASS | no actual change via service role (returned 0) |
| student_unlinked | llm_providers | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| student_unlinked | llm_provider_state | select | deny | deny | PASS | no row / filtered by RLS |
| student_unlinked | llm_provider_state | insert | deny | setup_skipped | SKIP | no insert template |
| student_unlinked | llm_provider_state | update | deny | deny | PASS | no actual change via service role (returned 0) |
| student_unlinked | llm_provider_state | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| student_unlinked | ai_conversations | select | deny | deny | PASS | no row / filtered by RLS |
| student_unlinked | ai_conversations | insert | deny | deny | PASS | new row violates row-level security policy for table "ai_conversations" |
| student_unlinked | ai_conversations | update | deny | deny | PASS | no actual change via service role (returned 0) |
| student_unlinked | ai_conversations | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| student_unlinked | ai_messages | select | deny | deny | PASS | no row / filtered by RLS |
| student_unlinked | ai_messages | insert | deny | deny | PASS | new row violates row-level security policy for table "ai_messages" |
| student_unlinked | ai_messages | update | deny | deny | PASS | no actual change via service role (returned 0) |
| student_unlinked | ai_messages | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| student_unlinked | ai_usage | select | deny | deny | PASS | no row / filtered by RLS |
| student_unlinked | ai_usage | insert | deny | deny | PASS | new row violates row-level security policy for table "ai_usage" |
| student_unlinked | ai_usage | update | deny | deny | PASS | no actual change via service role (returned 0) |
| student_unlinked | ai_usage | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| student_unlinked | ai_feedback | select | deny | deny | PASS | no row / filtered by RLS |
| student_unlinked | ai_feedback | insert | deny | deny | PASS | new row violates row-level security policy for table "ai_feedback" |
| student_unlinked | ai_feedback | update | deny | deny | PASS | no actual change via service role (returned 0) |
| student_unlinked | ai_feedback | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| student_unlinked | ai_answer_cache | select | deny | deny | PASS | no row / filtered by RLS |
| student_unlinked | ai_answer_cache | insert | deny | deny | PASS | new row violates row-level security policy for table "ai_answer_cache" |
| student_unlinked | ai_answer_cache | update | deny | deny | PASS | no actual change via service role (returned 0) |
| student_unlinked | ai_answer_cache | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| student_unlinked | pronunciations | select | allow | allow | PASS | row visible |
| student_unlinked | pronunciations | insert | deny | deny | PASS | new row violates row-level security policy for table "pronunciations" |
| student_unlinked | pronunciations | update | deny | deny | PASS | no actual change via service role (returned 0) |
| student_unlinked | pronunciations | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| student_unlinked | lesson_versions | select | deny | deny | PASS | no row / filtered by RLS |
| student_unlinked | lesson_versions | insert | deny | deny | PASS | new row violates row-level security policy for table "lesson_versions" |
| student_unlinked | lesson_versions | update | deny | deny | PASS | no actual change via service role (returned 0) |
| student_unlinked | lesson_versions | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| student_unlinked | courses | select | deny | deny | PASS | no row / filtered by RLS |
| student_unlinked | courses | insert | deny | setup_skipped | SKIP | no insert template |
| student_unlinked | courses | update | deny | deny | PASS | no actual change via service role (returned 0) |
| student_unlinked | courses | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| student_unlinked | chapters | select | deny | deny | PASS | no row / filtered by RLS |
| student_unlinked | chapters | insert | deny | setup_skipped | SKIP | no insert template |
| student_unlinked | chapters | update | deny | deny | PASS | no actual change via service role (returned 0) |
| student_unlinked | chapters | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| student_unlinked | lessons | select | deny | deny | PASS | no row / filtered by RLS |
| student_unlinked | lessons | insert | deny | setup_skipped | SKIP | no insert template |
| student_unlinked | lessons | update | deny | deny | PASS | no actual change via service role (returned 0) |
| student_unlinked | lessons | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| student_unlinked | course_access | select | deny | setup_skipped | SKIP | create failed: duplicate key value violates unique constraint "course_access_user_id_course_id_key" |
| student_unlinked | course_access | insert | deny | setup_skipped | SKIP | create failed: duplicate key value violates unique constraint "course_access_user_id_course_id_key" |
| student_unlinked | course_access | update | deny | setup_skipped | SKIP | create failed: duplicate key value violates unique constraint "course_access_user_id_course_id_key" |
| student_unlinked | course_access | delete | deny | setup_skipped | SKIP | create failed: duplicate key value violates unique constraint "course_access_user_id_course_id_key" |
| student_unlinked | orders | select | deny | deny | PASS | no row / filtered by RLS |
| student_unlinked | orders | insert | deny | setup_skipped | SKIP | no insert template |
| student_unlinked | orders | update | deny | deny | PASS | no actual change via service role (returned 0) |
| student_unlinked | orders | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| student_unlinked | order_items | select | deny | deny | PASS | no row / filtered by RLS |
| student_unlinked | order_items | insert | deny | setup_skipped | SKIP | no insert template |
| student_unlinked | order_items | update | deny | deny | PASS | no actual change via service role (returned 0) |
| student_unlinked | order_items | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| student_unlinked | coupons | select | allow | allow | PASS | row visible |
| student_unlinked | coupons | insert | deny | setup_skipped | SKIP | no insert template |
| student_unlinked | coupons | update | deny | deny | PASS | no actual change via service role (returned 0) |
| student_unlinked | coupons | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| student_unlinked | storage:application-documents | select | deny | deny | PASS | no error, no visible items (RLS-filtered or empty bucket) |
| student_unlinked | storage:course-diagrams | select | allow | deny |  | bucket empty or no visible probe object; inconclusive |
| super_admin | certificates | select | allow | setup_skipped | SKIP | certificates are written only by SECURITY DEFINER RPCs |
| super_admin | certificates | insert | deny | setup_skipped | SKIP | certificates are written only by SECURITY DEFINER RPCs |
| super_admin | certificates | update | deny | setup_skipped | SKIP | certificates are written only by SECURITY DEFINER RPCs |
| super_admin | certificates | delete | deny | setup_skipped | SKIP | certificates are written only by SECURITY DEFINER RPCs |
| super_admin | donations | select | allow | setup_skipped | SKIP | donations are recorded via the finance UI with role checks |
| super_admin | donations | insert | allow | setup_skipped | SKIP | donations are recorded via the finance UI with role checks |
| super_admin | donations | update | allow | setup_skipped | SKIP | donations are recorded via the finance UI with role checks |
| super_admin | donations | delete | allow | setup_skipped | SKIP | donations are recorded via the finance UI with role checks |
| super_admin | reflection_notes | select | deny | deny | PASS | no row / filtered by RLS |
| super_admin | reflection_notes | insert | deny | setup_skipped | SKIP | no insert template |
| super_admin | reflection_notes | update | deny | deny | PASS | no actual change via service role (returned 0) |
| super_admin | reflection_notes | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| super_admin | saved_courses | select | deny | deny | PASS | no row / filtered by RLS |
| super_admin | saved_courses | insert | deny | setup_skipped | SKIP | no insert template |
| super_admin | saved_courses | update | deny | deny | PASS | no actual change via service role (returned 0) |
| super_admin | saved_courses | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| super_admin | profiles | select | allow | setup_skipped | SKIP | profiles insert requires auth.users; write checks use existing-row-safe strategy not possible without creating users |
| super_admin | profiles | insert | allow | setup_skipped | SKIP | profiles insert requires auth.users; write checks use existing-row-safe strategy not possible without creating users |
| super_admin | profiles | update | allow | setup_skipped | SKIP | profiles insert requires auth.users; write checks use existing-row-safe strategy not possible without creating users |
| super_admin | profiles | delete | allow | setup_skipped | SKIP | profiles insert requires auth.users; write checks use existing-row-safe strategy not possible without creating users |
| super_admin | students | select | allow | deny | FAIL | no row / filtered by RLS |
| super_admin | students | insert | allow | deny | FAIL | new row violates row-level security policy for table "students" |
| super_admin | students | update | allow | deny | FAIL | no actual change via service role (returned 0) |
| super_admin | students | delete | allow | deny | FAIL | row still exists via service role (returned 0) |
| super_admin | llm_providers | select | allow | deny | FAIL | no row / filtered by RLS |
| super_admin | llm_providers | insert | allow | deny | FAIL | new row violates row-level security policy for table "llm_providers" |
| super_admin | llm_providers | update | allow | deny | FAIL | no actual change via service role (returned 0) |
| super_admin | llm_providers | delete | allow | deny | FAIL | row still exists via service role (returned 0) |
| super_admin | llm_provider_state | select | allow | deny | FAIL | no row / filtered by RLS |
| super_admin | llm_provider_state | insert | allow | setup_skipped | SKIP | no insert template |
| super_admin | llm_provider_state | update | allow | deny | FAIL | no actual change via service role (returned 0) |
| super_admin | llm_provider_state | delete | allow | deny | FAIL | row still exists via service role (returned 0) |
| super_admin | ai_conversations | select | deny | deny | PASS | no row / filtered by RLS |
| super_admin | ai_conversations | insert | deny | deny | PASS | new row violates row-level security policy for table "ai_conversations" |
| super_admin | ai_conversations | update | deny | deny | PASS | no actual change via service role (returned 0) |
| super_admin | ai_conversations | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| super_admin | ai_messages | select | deny | deny | PASS | no row / filtered by RLS |
| super_admin | ai_messages | insert | deny | deny | PASS | new row violates row-level security policy for table "ai_messages" |
| super_admin | ai_messages | update | deny | deny | PASS | no actual change via service role (returned 0) |
| super_admin | ai_messages | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| super_admin | ai_usage | select | allow | deny | FAIL | no row / filtered by RLS |
| super_admin | ai_usage | insert | deny | deny | PASS | new row violates row-level security policy for table "ai_usage" |
| super_admin | ai_usage | update | deny | deny | PASS | no actual change via service role (returned 0) |
| super_admin | ai_usage | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| super_admin | ai_feedback | select | deny | deny | PASS | no row / filtered by RLS |
| super_admin | ai_feedback | insert | deny | deny | PASS | new row violates row-level security policy for table "ai_feedback" |
| super_admin | ai_feedback | update | deny | deny | PASS | no actual change via service role (returned 0) |
| super_admin | ai_feedback | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| super_admin | ai_answer_cache | select | allow | deny | FAIL | no row / filtered by RLS |
| super_admin | ai_answer_cache | insert | deny | deny | PASS | new row violates row-level security policy for table "ai_answer_cache" |
| super_admin | ai_answer_cache | update | deny | deny | PASS | no actual change via service role (returned 0) |
| super_admin | ai_answer_cache | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| super_admin | pronunciations | select | allow | allow | PASS | row visible |
| super_admin | pronunciations | insert | allow | deny | FAIL | new row violates row-level security policy for table "pronunciations" |
| super_admin | pronunciations | update | allow | deny | FAIL | no actual change via service role (returned 0) |
| super_admin | pronunciations | delete | allow | deny | FAIL | row still exists via service role (returned 0) |
| super_admin | lesson_versions | select | allow | deny | FAIL | no row / filtered by RLS |
| super_admin | lesson_versions | insert | allow | deny | FAIL | new row violates row-level security policy for table "lesson_versions" |
| super_admin | lesson_versions | update | deny | deny | PASS | no actual change via service role (returned 0) |
| super_admin | lesson_versions | delete | deny | deny | PASS | row still exists via service role (returned 0) |
| super_admin | courses | select | allow | deny | FAIL | no row / filtered by RLS |
| super_admin | courses | insert | allow | setup_skipped | SKIP | no insert template |
| super_admin | courses | update | allow | deny | FAIL | no actual change via service role (returned 0) |
| super_admin | courses | delete | allow | deny | FAIL | row still exists via service role (returned 0) |
| super_admin | chapters | select | allow | deny | FAIL | no row / filtered by RLS |
| super_admin | chapters | insert | allow | setup_skipped | SKIP | no insert template |
| super_admin | chapters | update | allow | deny | FAIL | no actual change via service role (returned 0) |
| super_admin | chapters | delete | allow | deny | FAIL | row still exists via service role (returned 0) |
| super_admin | lessons | select | allow | deny | FAIL | no row / filtered by RLS |
| super_admin | lessons | insert | allow | setup_skipped | SKIP | no insert template |
| super_admin | lessons | update | allow | deny | FAIL | no actual change via service role (returned 0) |
| super_admin | lessons | delete | allow | deny | FAIL | row still exists via service role (returned 0) |
| super_admin | course_access | select | allow | setup_skipped | SKIP | create failed: duplicate key value violates unique constraint "course_access_user_id_course_id_key" |
| super_admin | course_access | insert | allow | setup_skipped | SKIP | create failed: duplicate key value violates unique constraint "course_access_user_id_course_id_key" |
| super_admin | course_access | update | allow | setup_skipped | SKIP | create failed: duplicate key value violates unique constraint "course_access_user_id_course_id_key" |
| super_admin | course_access | delete | allow | setup_skipped | SKIP | create failed: duplicate key value violates unique constraint "course_access_user_id_course_id_key" |
| super_admin | orders | select | allow | deny | FAIL | no row / filtered by RLS |
| super_admin | orders | insert | allow | setup_skipped | SKIP | no insert template |
| super_admin | orders | update | allow | deny | FAIL | no actual change via service role (returned 0) |
| super_admin | orders | delete | allow | deny | FAIL | row still exists via service role (returned 0) |
| super_admin | order_items | select | allow | deny | FAIL | no row / filtered by RLS |
| super_admin | order_items | insert | allow | setup_skipped | SKIP | no insert template |
| super_admin | order_items | update | allow | deny | FAIL | no actual change via service role (returned 0) |
| super_admin | order_items | delete | allow | deny | FAIL | row still exists via service role (returned 0) |
| super_admin | coupons | select | allow | allow | PASS | row visible |
| super_admin | coupons | insert | allow | setup_skipped | SKIP | no insert template |
| super_admin | coupons | update | allow | deny | FAIL | no actual change via service role (returned 0) |
| super_admin | coupons | delete | allow | deny | FAIL | row still exists via service role (returned 0) |
| super_admin | storage:application-documents | select | allow | deny |  | bucket empty or no visible probe object; inconclusive |
| super_admin | storage:course-diagrams | select | allow | deny |  | bucket empty or no visible probe object; inconclusive |

## Summary

- Results: 900
- PASS: 558
- FAIL: 80
- SKIP/NA: 262

### Failures

- admissions students select: expected allow, actual deny (no row / filtered by RLS)
- admissions students insert: expected allow, actual deny (new row violates row-level security policy for table "students")
- admissions students update: expected allow, actual deny (no actual change via service role (returned 0))
- admissions students delete: expected allow, actual deny (row still exists via service role (returned 0))
- admissions courses select: expected allow, actual deny (no row / filtered by RLS)
- admissions chapters select: expected allow, actual deny (no row / filtered by RLS)
- admissions lessons select: expected allow, actual deny (no row / filtered by RLS)
- content_editor pronunciations insert: expected allow, actual deny (new row violates row-level security policy for table "pronunciations")
- content_editor pronunciations update: expected allow, actual deny (no actual change via service role (returned 0))
- content_editor pronunciations delete: expected allow, actual deny (row still exists via service role (returned 0))
- content_editor lesson_versions select: expected allow, actual deny (no row / filtered by RLS)
- content_editor lesson_versions insert: expected allow, actual deny (new row violates row-level security policy for table "lesson_versions")
- content_editor courses select: expected allow, actual deny (no row / filtered by RLS)
- content_editor courses update: expected allow, actual deny (no actual change via service role (returned 0))
- content_editor chapters select: expected allow, actual deny (no row / filtered by RLS)
- content_editor chapters update: expected allow, actual deny (no actual change via service role (returned 0))
- content_editor chapters delete: expected allow, actual deny (row still exists via service role (returned 0))
- content_editor lessons select: expected allow, actual deny (no row / filtered by RLS)
- content_editor lessons update: expected allow, actual deny (no actual change via service role (returned 0))
- content_editor lessons delete: expected allow, actual deny (row still exists via service role (returned 0))
- finance students select: expected allow, actual deny (no row / filtered by RLS)
- finance courses select: expected allow, actual deny (no row / filtered by RLS)
- finance chapters select: expected allow, actual deny (no row / filtered by RLS)
- finance lessons select: expected allow, actual deny (no row / filtered by RLS)
- finance orders select: expected allow, actual deny (no row / filtered by RLS)
- finance orders update: expected allow, actual deny (no actual change via service role (returned 0))
- finance orders delete: expected allow, actual deny (row still exists via service role (returned 0))
- finance order_items select: expected allow, actual deny (no row / filtered by RLS)
- finance order_items update: expected allow, actual deny (no actual change via service role (returned 0))
- finance order_items delete: expected allow, actual deny (row still exists via service role (returned 0))
- finance coupons update: expected allow, actual deny (no actual change via service role (returned 0))
- finance coupons delete: expected allow, actual deny (row still exists via service role (returned 0))
- lecturer_assigned courses select: expected allow, actual deny (no row / filtered by RLS)
- lecturer_assigned chapters select: expected allow, actual deny (no row / filtered by RLS)
- lecturer_assigned lessons select: expected allow, actual deny (no row / filtered by RLS)
- lecturer_unassigned courses select: expected allow, actual deny (no row / filtered by RLS)
- lecturer_unassigned chapters select: expected allow, actual deny (no row / filtered by RLS)
- lecturer_unassigned lessons select: expected allow, actual deny (no row / filtered by RLS)
- registrar students select: expected allow, actual deny (no row / filtered by RLS)
- registrar students insert: expected allow, actual deny (new row violates row-level security policy for table "students")
- registrar students update: expected allow, actual deny (no actual change via service role (returned 0))
- registrar students delete: expected allow, actual deny (row still exists via service role (returned 0))
- registrar courses select: expected allow, actual deny (no row / filtered by RLS)
- registrar chapters select: expected allow, actual deny (no row / filtered by RLS)
- registrar lessons select: expected allow, actual deny (no row / filtered by RLS)
- super_admin students select: expected allow, actual deny (no row / filtered by RLS)
- super_admin students insert: expected allow, actual deny (new row violates row-level security policy for table "students")
- super_admin students update: expected allow, actual deny (no actual change via service role (returned 0))
- super_admin students delete: expected allow, actual deny (row still exists via service role (returned 0))
- super_admin llm_providers select: expected allow, actual deny (no row / filtered by RLS)
- super_admin llm_providers insert: expected allow, actual deny (new row violates row-level security policy for table "llm_providers")
- super_admin llm_providers update: expected allow, actual deny (no actual change via service role (returned 0))
- super_admin llm_providers delete: expected allow, actual deny (row still exists via service role (returned 0))
- super_admin llm_provider_state select: expected allow, actual deny (no row / filtered by RLS)
- super_admin llm_provider_state update: expected allow, actual deny (no actual change via service role (returned 0))
- super_admin llm_provider_state delete: expected allow, actual deny (row still exists via service role (returned 0))
- super_admin ai_usage select: expected allow, actual deny (no row / filtered by RLS)
- super_admin ai_answer_cache select: expected allow, actual deny (no row / filtered by RLS)
- super_admin pronunciations insert: expected allow, actual deny (new row violates row-level security policy for table "pronunciations")
- super_admin pronunciations update: expected allow, actual deny (no actual change via service role (returned 0))
- super_admin pronunciations delete: expected allow, actual deny (row still exists via service role (returned 0))
- super_admin lesson_versions select: expected allow, actual deny (no row / filtered by RLS)
- super_admin lesson_versions insert: expected allow, actual deny (new row violates row-level security policy for table "lesson_versions")
- super_admin courses select: expected allow, actual deny (no row / filtered by RLS)
- super_admin courses update: expected allow, actual deny (no actual change via service role (returned 0))
- super_admin courses delete: expected allow, actual deny (row still exists via service role (returned 0))
- super_admin chapters select: expected allow, actual deny (no row / filtered by RLS)
- super_admin chapters update: expected allow, actual deny (no actual change via service role (returned 0))
- super_admin chapters delete: expected allow, actual deny (row still exists via service role (returned 0))
- super_admin lessons select: expected allow, actual deny (no row / filtered by RLS)
- super_admin lessons update: expected allow, actual deny (no actual change via service role (returned 0))
- super_admin lessons delete: expected allow, actual deny (row still exists via service role (returned 0))
- super_admin orders select: expected allow, actual deny (no row / filtered by RLS)
- super_admin orders update: expected allow, actual deny (no actual change via service role (returned 0))
- super_admin orders delete: expected allow, actual deny (row still exists via service role (returned 0))
- super_admin order_items select: expected allow, actual deny (no row / filtered by RLS)
- super_admin order_items update: expected allow, actual deny (no actual change via service role (returned 0))
- super_admin order_items delete: expected allow, actual deny (row still exists via service role (returned 0))
- super_admin coupons update: expected allow, actual deny (no actual change via service role (returned 0))
- super_admin coupons delete: expected allow, actual deny (row still exists via service role (returned 0))