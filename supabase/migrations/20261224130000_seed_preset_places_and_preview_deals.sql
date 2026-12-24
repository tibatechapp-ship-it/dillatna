-- Seed preset cities and clearly-labeled preview deals (migration 0009).
--
-- WHY: the hosted project had empty places/deals tables, so the app showed no
-- cities and no offers even after the permission fix (migration 0008).
--
-- CONTENT:
--   1. Preset cities (is_preset = true): configuration data the PlacePicker needs.
--   2. Preview deals: DEMO CONTENT ONLY. store/title/summary explicitly say "تجريبي"
--      and source_name is "بيانات تجريبية للمعاينة" so no one mistakes them for real
--      offers. Replace them with live data from the ingestion pipeline (Edge
--      Functions) or manual admin entry, then delete these rows safely.
--
-- Replayable: every insert uses on conflict do nothing.
begin;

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
