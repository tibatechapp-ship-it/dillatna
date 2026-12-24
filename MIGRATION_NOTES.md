# ملاحظات الترحيل — تقسيم App.tsx إلى وحدات src/

**الفرع المرجعي:** `feat/expo-foundation-2026-12-23` (tibatechapp-ship-it/dillatna)
**نوع التغيير:** refactor هيكلي + حزمة إصلاحات المراجعة الشاملة (V5).
**تحديث V8 (24-12-2026):** دمج فرعَي صلاحيات أعمدة `profiles` ومعالجة أخطاء وقت التشغيل، وتحديث ملفي CI إلى نسخة V6/V7 مع `package-lock.json`، وتبديل `SafeAreaView` إلى `react-native-safe-area-context`، وإضافة `ErrorBoundary` وأصول التطبيق (أيقونة وشاشة بداية). التفاصيل في `CHANGELOG.md`.
**تحديث V9 (24-12-2026):** هجرة `0007` لتقييد قراءة أعمدة `place_refresh` (إخفاء `last_error` عن أدوار العملاء)، وربط `AppState` بتدفق تجديد التوكن وفق نمط supabase-js الرسمي، وحقول `autoComplete` للنماذج، وتحقق صيغة رابط Supabase في `env.ts`.
**متطلب مسبق:** تفترض هذه الحزمة وجود ملفات `src/` التسعة عشر الناتجة عن فرع `feat/modular-app-structure-2026-12-23` (بما فيها `src/types.ts` و`src/config/env.ts` و`src/lib/supabase.ts`)؛ تطبيقها على فرع يفتقد تلك الملفات سيفشل في التصريف.

---

## 1) جدول المطابقة: القسم القديم في App.tsx الجذري → الملف الجديد

| القسم القديم (App.tsx — 419 سطراً / 31374 بايت) | الأسطر القديمة | الملف الجديد |
|---|---|---|
| أنواع البيانات: `Tab` / `Category` / `Deal` / `Place` / `ShoppingItem` | 19–35 | `src/types.ts` |
| لوحة الألوان `C` | 37–42 | `src/theme/colors.ts` |
| ثوابت التصنيفات `categories` + `categoryLabels` | 43–51 | `src/data/categories.ts` |
| خريطة عناوين التبويبات (سطر `title`) | 192 | `src/data/tabs.ts` (`tabTitles`) |
| ورقة الأنماط الكاملة `styles = StyleSheet.create({...})` | 345–418 | `src/theme/styles.ts` |
| المكوّن `Notice` | 315–317 | `src/components/Notice.tsx` |
| المكوّن `SectionTitle` | 318–320 | `src/components/SectionTitle.tsx` |
| المكوّن `PlacePicker` | 321–327 | `src/components/PlacePicker.tsx` |
| المكوّن `DealCard` | 328–337 | `src/components/DealCard.tsx` |
| المكوّن `EmptyState` | 338–340 | `src/components/EmptyState.tsx` |
| المكوّن `TabButton` | 341–343 | `src/components/TabButton.tsx` |
| تبويب **الرئيسية** (hero + بطاقات القيمة + تصنيفات + أحدث العروض) | 215–248 | `src/screens/HomeScreen.tsx` |
| تبويب **اكتشف العروض** (بحث + شرائح المدينة/التصنيف) | 249–259 | `src/screens/DealsScreen.tsx` |
| تبويب **المفضلة** | 260–265 | `src/screens/SavedScreen.tsx` |
| تبويب **قائمة التسوق** (إضافة/حذف عناصر) | 266–276 | `src/screens/ListScreen.tsx` |
| تبويب **حسابي** (دخول/تسجيل/خروج + بطاقة التواصل) | 277–302 | `src/screens/AccountScreen.tsx` |
| الحالة، جلب البيانات من Supabase، `visibleDeals`/`favoriteDeals`، دوال العمليات، الشريط العلوي، عنوان الصفحة، شريط التبويبات السفلي، دمج الشاشات | 53–194، 212–214، 303–312 | `src/App.tsx` (الغلاف/الحاوية) |
| `App.tsx` الجذري (نقطة دخول Expo) | — | `App.tsx` → `export { default } from "./src/App"` |

**ملفات src قائمة في الفرع لم تُمس:**
- `src/config/env.ts` (271 بايت) — متغيرات البيئة.
- `src/lib/supabase.ts` (478 بايت) — عميل Supabase.
- `expo-env.d.ts` (34 بايت) — `/// <reference types="expo/types" />` (ضروري لتصريف `process.env.EXPO_PUBLIC_*`).

**ملفات `.github/workflows` الفعلية في المستودع:** `quality.yml` و`database-security.yml` فقط (لا يوجد ملف `ci.yml` منفصل).

---

## 2) القرارات المهمة

1. **لا توجد بيانات وهمية (mock) في App.tsx أصلاً:** كل بيانات العروض/المدن تُجلب من Supabase (`deals`، `places`، `favorites`، `shopping_items`).
2. **ورقة أنماط واحدة موحّدة** في `src/theme/styles.ts` تحافظ على محاذاة React Native المنطقية (`textAlign: "left"` ينقلب تلقائياً لليمين عند تفعيل RTL).
3. **التنقل حالة (state-based) كما هو:** لا يوجد `react-navigation` في `package.json`.
4. **ملفات الأمان المساعدة:** `src/utils/security.ts` يضيف التحقق من روابط HTTPS وترجمة أخطاء Auth إلى العربية دون أي تبعيات جديدة.
5. **CI (`.github/workflows/quality.yml`) — محدّث في V8:**
   - يعمل على كل `push` و`pull_request` نحو `main` و`workflow_dispatch` مع `permissions: contents: read` و`concurrency`.
   - **Node 22.13** (متوافق مع شرط README 22.13+).
   - `package-lock.json` مرفوع الآن، فصار `cache: "npm"` مفعّلاً والتثبيت عبر `npm ci`.
   - `npm audit --omit=dev --audit-level=high` تحذير غير معطِّل (`continue-on-error: true`).
   - يستخدم `CI=1 npx expo prebuild --platform android --no-install` بدلاً من `--non-interactive`.
   - بناء APK في job مستقل (`android-apk`) مشروط بـ`main`/`pull_request`/`workflow_dispatch`، يستخدم `assembleRelease` الذي يضمّن `assets/index.android.bundle` مع فحص وجود الحزمة قبل الرفع (اسم الأثر `dillatna-android-preview-apk`).

---

## 3) التحقق (قبل الدمج)

- `npm run typecheck` و`npm run doctor` مُهيّآن للعمل عبر job باسم `checks` في `quality.yml` — لا يُعتمد النجاح إلا بعد ظهور CI أخضر فعلياً.
- `supabase/tests/security-hardening.sql` مُهيّأ لتطبيق الهجرات `0001..0009` على المشروع القائم و`dillatna_fresh_install` قبل تشغيل `supabase/tests/rls-isolation.sql` ضمن `database-security.yml` — ومنذ V10 لا يمنح الاختبار `user_places` للتجهيز بل يعتمد هجرة 0008 (حارس انحدار حقيقي لصلاحيات سياسات RLS).
- اختبر اتجاه RTL على جهاز لغته إنجليزية قبل إعادة التشغيل وبعدها.

---

## 4) ما لم يُنقل / ما بقي في الجذر

- **لا شيء وظيفي بقي في App.tsx الجذري**: صار غلافاً رفيعاً بسطرين (`export { default } from "./src/App"`).
- ملفات الجذر الأخرى (`.gitignore`، `README.md`، `expo-env.d.ts`، `package.json`، `tsconfig.json`، `app.json`) تبقى في المستودع كما هي.

---

## 5) ملاحظات متبقية (لا تمنع الدمج)

البنود التالية لا تمنع الدمج بترتيب V5 المقترح، لكن يُستحسن معالجتها في PR لاحق أو أثناء اختبار Staging:

1. **`writingDirection: "rtl"` على iOS:** `styles.ts` يستخدم `textAlign: "left"` مع `writingDirection: "rtl"` على النصوص. هذا صحيح سلوكياً على Android (RN يقلب `left` إلى اليمين عند `I18nManager.isRTL === true`)، لكنه قد يتعارض مع `textAlign: "left"` على بعض إصدارات iOS. **مطلوب:** اختبار فعلي على جهاز iOS لغته إنجليزية قبل إعادة التشغيل وبعدها، والتأكد من محاذاة العناوين والفقرات وحقول الإدخال.

2. **`NEEDS_RTL_RESTART` مع Fast Refresh:** الثابت `const NEEDS_RTL_RESTART = !I18nManager.isRTL;` يُنفّذ مرة واحدة عند تحميل الوحدة. في الإنتاج هذا سليم، لكن في التطوير قد يُنفّذ `forceRTL` مرة أخرى عند إعادة تحميل الوحدة (Fast Refresh)، ما قد يسبب سلوكاً غريباً في المحاكي. **مطلوب:** التحقق من السلوك في بيئة التطوير، أو تغليف التفعيل بفحص `__DEV__` إن لزم.

3. **`src/lib/supabase.ts` و`hasSupabaseConfig`:** تم التحقق فعلياً من المستودع — `src/lib/supabase.ts` يفحص `env.hasSupabaseConfig ? createClient(env.supabaseUrl!, env.supabaseAnonKey!, ...) : null`، فلا يُنشأ عميل بقيم `undefined` ولا يفشل `expo export` عند غياب `EXPO_PUBLIC_*`.

4. **`npm audit --omit=dev --audit-level=high` مع `continue-on-error: true`:** هذا مقصود لتفادي الفشل المتقطع من التبعيات غير المباشرة، لكنه يعني أن CI سيمر حتى لو وُجدت ثغرة حرجة في تبعيات الإنتاج. **مطلوب:** مراجعة سجل الـ CI دورياً (أسبوعياً على الأقل) ورصد أي تحذير `npm audit` يدوياً قبل كل إصدار.

5. **`grant select on public.profiles to anon` في `rls-isolation.sql`:** المنح واسع أكثر من اللازم، لكنه مقصود في سياق الاختبار (للتحقق من أن RLS على `profiles` يمنع `anon` من القراءة). **مطلوب:** التأكد من أن هذا المنح لا يُنفّذ إلا في قاعدة `dillatna_fresh_install` الاختبارية، وليس في الإنتاج (وهو كذلك حالياً لأن `rls-isolation.sql` يُشغّل فقط ضمن `database-security.yml`).

6. **`visibleDeals` لا تتضمن `extraFavoriteDeals`:** تبويب "العروض" يعرض أحدث 100 عرض فقط (من `deals`)، بينما تبويب "المفضلة" يعرض كل المفضلة (من `deals` + `extraFavoriteDeals`). هذا سلوك مقصود، لكن **مطلوب:** التأكد من أن تجربة المستخدم واضحة (مثلاً، إذا كان المستخدم يبحث عن عرض قديم في المفضلة من تبويب "العروض"، لن يجده؛ يجب أن يذهب إلى تبويب "المفضلة"). يمكن إضافة تلميح في الواجهة لاحقاً إن لزم.

---

## 6) قائمة تحقق ما قبل الدمج

- [x] تطبيق الملفات الـ13 في مساراتها — أُنجز عبر دمج V5 في main (PR #2) ثم فرعَي 24-12-2026 وحزمة V8.
- [x] توليد `package-lock.json` ورفعه (تم في V8 — التثبيت في CI عبر `npm ci` مع `cache: "npm"`).
- [x] تحديث ملفي CI إلى نسخة V6/V7 (`assembleRelease` + `job.services.postgres.id` + `permissions` + `concurrency`) (تم في V8).
- [x] تبديل `SafeAreaView` إلى `react-native-safe-area-context` وإضافة `ErrorBoundary` (تم في V8).
- [x] التأكد من وجود ملفات `src/` الـ19 (من فرع `feat/modular-app-structure-2026-12-23`) قبل تطبيق الحزمة.
- [x] تشغيل `npm run typecheck` و`npm run doctor` محلياً (V8/V9 — doctor 20/20).
- [x] التحقق من نجاح `quality.yml` و`database-security.yml` في CI أخضر فعلياً (تشغيلات 24-12-2026 على PR #32).
- [ ] تشغيل فحوص الخطوة 0 (المذكورة في رأس الهجرة 0004) على نسخة Staging قبل تطبيق الهجرة.
- [ ] اختبار RTL على جهاز iOS فعلي (بند 1 أعلاه).
- [ ] اختبار RTL على جهاز Android فعلي.
- [x] التحقق من `src/lib/supabase.ts` يستخدم `hasSupabaseConfig` (تم التحقق في فرع الهيكلة).
- [ ] مراجعة `npm audit` يدوياً قبل الإصدار (بند 4 أعلاه).
