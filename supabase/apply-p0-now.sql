-- ============================================================
-- DILLATNA — P0 one-shot: align the hosted database with the repository
-- ============================================================
-- WHAT: applies the three migrations that exist in the repo but were NOT
--       applied to the hosted project (verified live via anon REST on
--       2026-12-25):
--         0006  restrict_profile_column_updates   (profiles column-level grants)
--         0007  limit_place_refresh_columns       (last_error stays internal)
--         0009  seed_preset_places_and_preview_deals (8 cities + 10 preview deals)
--
-- HOW TO RUN (2 minutes):
--   Supabase Dashboard → SQL Editor → New query → paste this whole file → Run.
--   It is idempotent: every statement is safe to re-run.
--
-- VERIFY AFTER (anon REST, read-only):
--   places   → 200, 8 rows
--   deals    → 200, 10 rows
--   place_refresh?select=last_error        → error (42501), NOT 200
--   profiles|refresh_log (anon)            → 401 (unchanged)
-- ============================================================

begin;

-- ---- 0006: profiles — writes restricted to user-editable columns only ----
-- Profile creation stays owned by the Auth trigger (handle_new_user is
-- SECURITY DEFINER and does not depend on client grants).
revoke all privileges on table public.profiles from anon, authenticated;
grant select on table public.profiles to authenticated;
grant update (display_name, my_place_key) on table public.profiles to authenticated;

-- ---- 0007: place_refresh — reads restricted to freshness columns ----
-- last_error carries server-side ingestion diagnostics and must stay internal.
revoke select on table public.place_refresh from anon, authenticated;
grant select (place_key, last_attempt_at, last_ok_at, deal_count)
  on table public.place_refresh to anon, authenticated;

-- ---- 0009: preset cities + clearly-labeled preview deals ----
-- Preset cities are configuration data for the PlacePicker.
insert into public.places (place_key, country, city, label, is_preset, sort_order)
values
  ('riyadh',   'SA', 'الرياض',        'الرياض',        true, 1),
  ('jeddah',   'SA', 'جدة',           'جدة',           true, 2),
  ('makkah',   'SA', 'مكة المكرمة',   'مكة المكرمة',   true, 3),
  ('madinah',  'SA', 'المدينة المنورة', 'المدينة المنورة', true, 4),
  ('dammam',   'SA', 'الدمام',        'الدمام',        true, 5),
  ('khobar',   'SA', 'الخبر',         'الخبر',         true, 6),
  ('dhahran',  'SA', 'الظهران',       'الظهران',       true, 7),
  ('al-ahsa',  'SA', 'الأحساء',       'الأحساء',       true, 8)
on conflict (place_key) do nothing;

-- Preview deals: DEMO CONTENT ONLY — every row says «تجريبي» and uses a
-- placeholder source. Replace with live ingestion data, then delete safely.
insert into public.deals
  (deal_key, store, title, region, place_key, country, city, category, summary,
   start_date, end_date, source_url, source_name)
values
  ('preview-groceries-riyadh',
   'سوق الرياض (تجريبي)', 'عرض تجريبي — خصم 25٪ على السلع الأساسية',
   'الوسط', 'riyadh', 'SA', 'الرياض', 'groceries',
   'بيانات تجريبية لمعاينة الواجهة فقط وستُستبدل بعروض حقيقية من خط الاستيعاب.',
   current_date, current_date + 30, 'https://example.com/demo/riyadh-groceries', 'بيانات تجريبية للمعاينة'),
  ('preview-groceries-dammam',
   'بقالة الدمام (تجريبي)', 'عرض تجريبي — سلة الخضار بأسعار مخفضة',
   'الشرقية', 'dammam', 'SA', 'الدمام', 'groceries',
   'بيانات تجريبية لمعاينة الواجهة فقط.',
   current_date, current_date + 14, 'https://example.com/demo/dammam-groceries', 'بيانات تجريبية للمعاينة'),
  ('preview-electronics-jeddah',
   'متجر الإلكترونيات (تجريبي)', 'عرض تجريبي — خصم 15٪ على الجوالات',
   'الغرب', 'jeddah', 'SA', 'جدة', 'electronics',
   'بيانات تجريبية لمعاينة الواجهة فقط.',
   current_date, current_date + 21, 'https://example.com/demo/jeddah-electronics', 'بيانات تجريبية للمعاينة'),
  ('preview-electronics-khobar',
   'معرض الخبر (تجريبي)', 'عرض تجريبي — عروض الأجهزة المنزلية الصغيرة',
   'الشرقية', 'khobar', 'SA', 'الخبر', 'electronics',
   'بيانات تجريبية لمعاينة الواجهة فقط.',
   current_date, null, 'https://example.com/demo/khobar-electronics', 'بيانات تجريبية للمعاينة'),
  ('preview-home-riyadh',
   'مفروشات الرياض (تجريبي)', 'عرض تجريبي — خصم 30٪ على مجموعات المطبخ',
   'الوسط', 'riyadh', 'SA', 'الرياض', 'home',
   'بيانات تجريبية لمعاينة الواجهة فقط.',
   current_date, current_date + 30, 'https://example.com/demo/riyadh-home', 'بيانات تجريبية للمعاينة'),
  ('preview-home-madinah',
   'مفروشات المدينة (تجريبي)', 'عرض تجريبي — أغطية أرائك بسعر موحد',
   'الغرب', 'madinah', 'SA', 'المدينة المنورة', 'home',
   'بيانات تجريبية لمعاينة الواجهة فقط.',
   current_date, null, 'https://example.com/demo/madinah-home', 'بيانات تجريبية للمعاينة'),
  ('preview-fashion-makkah',
   'أزياء مكة (تجريبي)', 'عرض تجريبي — خصم 40٪ على الملابس الصيفية',
   'الغرب', 'makkah', 'SA', 'مكة المكرمة', 'fashion',
   'بيانات تجريبية لمعاينة الواجهة فقط.',
   current_date, current_date + 14, 'https://example.com/demo/makkah-fashion', 'بيانات تجريبية للمعاينة'),
  ('preview-fashion-dhahran',
   'بوتيك الظهران (تجريبي)', 'عرض تجريبي — اشترِ قطعتين واحصل على الثالثة مجاناً',
   'الشرقية', 'dhahran', 'SA', 'الظهران', 'fashion',
   'بيانات تجريبية لمعاينة الواجهة فقط.',
   current_date, current_date + 21, 'https://example.com/demo/dhahran-fashion', 'بيانات تجريبية للمعاينة'),
  ('preview-other-jeddah',
   'مركز جدة (تجريبي)', 'عرض تجريبي — خصومات متعددة على الأقسام',
   'الغرب', 'jeddah', 'SA', 'جدة', 'other',
   'بيانات تجريبية لمعاينة الواجهة فقط.',
   current_date, null, 'https://example.com/demo/jeddah-other', 'بيانات تجريبية للمعاينة'),
  ('preview-other-al-ahsa',
   'أسواق الأحساء (تجريبي)', 'عرض تجريبي — مناسبات الموسم بأسعار خاصة',
   'الشرقية', 'al-ahsa', 'SA', 'الأحساء', 'other',
   'بيانات تجريبية لمعاينة الواجهة فقط.',
   current_date, current_date + 30, 'https://example.com/demo/al-ahsa-other', 'بيانات تجريبية للمعاينة')
on conflict (deal_key) do nothing;

commit;

-- Register the applied versions so `supabase migration list` matches the repo
-- history. Runs only after the transaction above committed successfully;
-- existing versions are skipped.
insert into supabase_migrations.schema_migrations (version, statements, name)
values
  ('20261224120001', null, 'restrict_profile_column_updates'),
  ('20261224120002', null, 'limit_place_refresh_columns'),
  ('20261224130000', null, 'seed_preset_places_and_preview_deals')
on conflict (version) do nothing;
