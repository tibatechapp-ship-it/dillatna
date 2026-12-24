# سجل التغييرات — دِلّتنا

## V9 — 24 ديسمبر 2026 (جولة مراجعة ما قبل الدمج على PR #32)

الجولة الثانية من المراجعة العميقة (المخطط + الكود) قبل دمج V8، مستندة إلى الأنماط الموثقة في المشاريع المرجعية (Supabase وExpo وReact Native).

### المخطط — أقل امتياز على مستوى الأعمدة
- هجرة `20261224120002_limit_place_refresh_columns.sql` (0007): سحب SELECT على مستوى الجدول من `place_refresh` واستبداله بمنح الأعمدة `(place_key, last_attempt_at, last_ok_at, deal_count)` فقط — عمود `last_error` (تشخيص الاستيعاب من جانب الخادم) لم يعد مقروءاً من `anon` ولا `authenticated`، بنفس نمط هجرة 0001 (تقييد أعمدة `profiles`).
- `supabase/tests/security-hardening.sql`: تطبيق 0007 في المسارين (القائم والتثبيت النظيف) + تأكيدات امتيازات أعمدة جديدة.
- `supabase/tests/rls-isolation.sql`: منح الاختبار على مستوى الأعمدة + تأكيدان وقت التشغيل (قراءة أعمدة النضارة تعمل، وقراءة `last_error` تفشل بـ`insufficient_privilege`).

### التطبيق — أنماط Supabase وExpo الرسمية
- `src/App.tsx`: ربط `AppState` بنمط supabase-js الرسمي لـReact Native — إيقاف `autoRefreshToken` عند الانتقال للخلفية واستئنافه عند العودة (يمنع محاولات تجديد التوكن في حالة التعليق)، وإخفاء شاشة البداية برمجياً (`preventAutoHideAsync` + `hideAsync` بعد `getSession`) حتى لا تومض واجهة «غير مسجل» أثناء استعادة الجلسة.
- `src/screens/AccountScreen.tsx`: `autoComplete` و`textContentType` لحقول الاسم والبريد وكلمة المرور (`new-password` في التسجيل و`current-password` في الدخول) — تكامل مديري كلمات المرور.
- `src/screens/DealsScreen.tsx`: البحث بـ`returnKeyType="search"` و`autoCorrect={false}` و`autoCapitalize="none"` و`clearButtonMode="while-editing"`.
- `src/config/env.ts`: التحقق من صيغة رابط Supabase (HTTPS بنطاق) قبل اعتبار الإعداد مكتملاً — قيمة مشوهة تُخفض التطبيق إلى إشعار «أضف إعدادات Supabase» بدلاً من إنشاء عميل معطوب.

## V8 — 24 ديسمبر 2026 (فرع `fix/v8-comprehensive-2026-12-24`)

حزمة الإصلاح والتطوير الكاملة بناءً على تقرير المراجعة الشامل (27 ملاحظة مراجعة + 12 ملاحظة مستقلة). كل بند موثق بالملف والسطر في تقرير المراجعة المصاحب.

### مدموج من الفروع الجاهزة (بدون تغيير)
- **صلاحيات أعمدة `profiles`** (N-06): الهجرة `20261224120001_restrict_profile_column_updates.sql` تقصر التحديث على `display_name` و`my_place_key` فقط، مع اختبارات امتياز الأعمدة — ويصلح ضمنياً تكرار `\ir` في `security-hardening.sql` (N-03).
- **معالجة أخطاء وقت التشغيل** (N-05): `try/catch` شامل في `src/App.tsx` + معالج رفض ثانٍ لاستعلام المفضلة الناقصة (`.then(onFulfilled, onRejected)`) + `finally` لإعادة تعيين `authBusy`.

### CI/CD (أُغلق F-13 وF-25 وF-27 وN-10)
- `quality.yml`: job `checks` + job `android-apk` مستقل مشروط، `assembleRelease` يضمّن `assets/index.android.bundle` مع فحص الحزمة قبل الرفع، `npm audit --omit=dev` تحذير غير معطِّل، `CI=1` بدل `--non-interactive`، إضافة `workflow_dispatch` و`concurrency` و`cache: "npm"`.
- `database-security.yml`: استخدام `${{ job.services.postgres.id }}` بدل `docker ps` الهش، وإضافة `permissions: contents: read`.

### قابلية إعادة البناء (N-01)
- توليد وإرفاق `package-lock.json`؛ التثبيت في CI عبر `npm ci` مع تخزين مؤقت.

### التطبيق (N-02 + F-26 + N-09 + N-07)
- `react-native-safe-area-context` (~5.11.0): `SafeAreaProvider` + `SafeAreaView` — يعالج النوتشات على Android بدل `SafeAreaView` من react-native المدعومة على iOS فقط.
- قفل المفضلة ترقّى من `Set` إلى `Map<string, symbol>` مع فحص رمز القفل قبل أي تراجع — يمنع تراجع عملية قديمة عن إفساد حالة جلسة أحدث.
- ترتيب المفضلة من الخادم بـ`.order("created_at", { ascending: false })`.
- السحب للتحديث يعيد جلب العروض المفضلة القديمة أيضاً (`refreshTick`).
- `src/components/ErrorBoundary.tsx`: رسالة عربية وزر إعادة محاولة بدل الشاشة الحمراء.

### الأصول والنشر (N-08)
- `assets/`: أيقونة 1024×1024 وأيقونة تكيّفية وشاشة بداية وأيقونة ويب — مولّدة برمجياً بهوية التطبيق (كحلي + «د» بيضاء + نقطة خلوزه).
- `app.json`: ربط الأيقونات و`adaptiveIcon` و`favicon` مع خلفية `#142B52`، وشاشة البداية عبر إضافة `expo-splash-screen` (~58.0.16) في `plugins` — الحقل الرئيسي `splash` حُذف من مخطط SDK 58 وكان يُسقط `expo-doctor` وCI (لاحظة متابعة، التزام ما بعد المراجعة الأولى).

### التوثيق (N-04)
- `MIGRATION_NOTES.md`: مواءمة وصف CI مع الواقع وتحديث قائمة التحقق.
- `README.md`: تصحيح وصف الفحوص والإشارة إلى `npm ci` و`CHANGELOG.md`.

### التنظيم (N-11 / N-12)
- حُذفت الفروع القديمة السبعة من المستودع البعيد بعد التحقق من وصول محتواها إلى `main` أو فرع V8 (الهجرات الثلاث المبكرة أعيدت تسميتها بلاطات زمنية وموجودة)؛ بقي الفرعان `main` و`fix/v8-comprehensive-2026-12-24` فقط.

### متبقٍ (خارج نطاق هذه الحزمة)
- خط جلب العروض الحي (Edge Functions) وفق `ROADMAP_2027.md`، ثم إعدادات الإصدار للمتاجر.
