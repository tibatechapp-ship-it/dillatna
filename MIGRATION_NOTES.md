# ملاحظات الترحيل — تقسيم App.tsx إلى وحدات src/

**الفرع المرجعي:** `feat/expo-foundation-2026-12-23` (tibatechapp-ship-it/dillatna)
**نوع التغيير:** refactor هيكلي فقط — صفر تغيير سلوكي، صفر dependencies جديدة، صفر تغيير في المنطق أو النصوص العربية أو التنسيق.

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

**ملفات src قائمة في الفرع لم تُمس** (نُسخت كما هي داخل الحزمة، وتُدمج معها بدون استبدال):
- `src/config/env.ts` (271 بايت) — متغيرات البيئة.
- `src/lib/supabase.ts` (478 بايت) — عميل Supabase.
- `expo-env.d.ts` (34 بايت) — `/// <reference types="expo/types" />` (ضروري لتصريف `process.env.EXPO_PUBLIC_*` في `src/config/env.ts`).

**ملفات .github/workflows قائمة لم تُمس:** `quality.yml` و`database-security.yml` — ملف `ci.yml` الجديد مكمِّل لهما وليس بديلاً عنها.

---

## 2) القرارات المهمة

1. **لا توجد بيانات وهمية (mock) في App.tsx أصلاً:** كل بيانات العروض/المدن تُجلب من Supabase (`deals`، `places`، `favorites`، `shopping_items`). لذلك مجلد `src/data/` يحتوي الثوابت الساكنة الوحيدة الموجودة فعلاً: التصنيفات وعناوين التبويبات، بدل اختراع mock data.
2. **ورقة أنماط واحدة موحّدة** في `src/theme/styles.ts` بدل توزيع المفاتيح على الشاشات: بعض المفاتيح مشتركة فعلاً (`search`، مجموعة `chips`، `helper`، `outlineButton…`)، والتوحيد يضمن تطابقاً بصرياً بنسبة 100% بلا تكرار. القيم منسوخة حرفياً.
3. **التنقل حالة (state-based) كما هو:** لا يوجد `react-navigation` في `package.json`، فأبقيت التبويبات الخمسة في `src/App.tsx` وأمرّر الـ setters كـ props للشاشات (`setTab`, `setCategory`, `setSelectedPlace`, `setQuery`, …) بنفس التسميات — فيبقى JSX داخل كل شاشة مطابقاً للأصل حرفياً.
4. **الدوال غير المتزامنة تُمرَّر مباشرة** كـ props (`toggleFavorite`، `addShoppingItem`، `removeShoppingItem`، `submitAuth`، `signOut`) مع إبقاء استدعاءات `() => void fn(...)` داخل الشاشات كما وردت في الأصل — نفس السلوك تماماً.
5. **شاشة الحساب تستورد `supabase` مباشرة** من `src/lib/supabase.ts` للحفاظ على الشرط `disabled={authBusy || !supabase}` حرفياً بدل تحويله إلى prop جديد.
6. **ممنوعات محترمة:** لا dependencies جديدة، لا تعديل على `tsconfig.json` / `package.json` / `app.json`، لا تغيير في المنطق.
7. **CI (`.github/workflows/ci.yml`):**
   - يعمل على كل `push` و`pull_request`، مع `permissions: contents: read` (أقل صلاحية ممكنة).
   - **Node 22.13** (متوافق مع شرط README 22.13+ ومع `quality.yml` الحالي).
   - **الفرع بلا `package-lock.json`**، و`npm ci` و`cache: npm` يفشلان بدون قفل — لذلك أضفت خطوة أولى `npm install --package-lock-only` لتوليد القفل قبل `setup-node` (بذاكرة `cache: npm` و`cache-dependency-path`) وقبل `npm ci`.
   - استخدمت السكربتات الجاهزة في `package.json`: `npm run typecheck` (= `tsc --noEmit`) ثم `npm run doctor` (= `npx expo-doctor`) بخطوة `continue-on-error: true` لأنها اختيارية.
   - أبقيته خفيفاً ومكمِّلاً لـ `quality.yml` الثقيل (بناء APK) الموجود سلفاً.

---

## 3) التحقق

### محلياً (تم فعلاً)
1. أنشأت نسخة تحقق مطابقة للفرع (App.tsx الأصلي + package.json + tsconfig.json + app.json + expo-env.d.ts + src/ + .github/) ثم طبقت الحزمة الجديدة فوقها.
2. `npm install --package-lock-only && npm ci` (487 حزمة).
3. `npm run typecheck` → **0 أخطاء** على الشجرة المُعاد هيكلتها، و**0 أخطاء** كذلك على الفرع الأصلي قبل التقسيم (للمقارنة المرجعية) — التطبيق يمرر الفحص قبل وبعد بنفس الطريقة.
4. فحص تكافؤ آلي:
   - النصوص العربية داخل علامات اقتباس: **76 في الأصل ↔ 76 في الوحدات، متطابقة تماماً** (لا ناقص ولا زائد).
   - مفاتيح `StyleSheet`: **72 ↔ 72 متطابقة**، واستخدامات `styles.*` و`C.*` متطابقة أيضاً.

### في CI
- أي `push` / `pull_request` يشغّل `ci.yml`: توليد القفل → `npm ci` → `npm run typecheck` → `npm run doctor` (اختياري).
- للتحقق بعد الدمج: افتح تبويب Actions وراقب الـ job باسم `typecheck`.

---

## 4) ما لم يُنقل / ما بقي في الجذر

- **لا شيء وظيفي بقي في App.tsx الجذري**: صار غلافاً رفيعاً بسطرين (`export { default } from "./src/App"`)، لأن `package.json` يشير إلى `main: node_modules/expo/AppEntry.js` الذي يستورد `App` من الجذر.
- ملفات الجذر الأخرى (`.gitignore`، `README.md`، `expo-env.d.ts`، `package.json`، `tsconfig.json`، `app.json`) لم تُعاد كتابتها إطلاقاً — إما بقيت في المستودع كما هي أو نُسخت حرفياً داخل الحزمة.
- ملاحظة تشغيلية: بيئة التحقق المحلية استخدمت Node v24.23.0 وnpm 11، بينما CI سيعمل على Node 22.13 حسب شرط README؛ الفحص اعتمد TypeScript `~6.0.3` المثبتة من `package-lock` المولد من نفس `package.json`، فلا فرق في النتيجة المتوقعة.
