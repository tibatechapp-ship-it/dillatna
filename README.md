# دِلّتنا | DILLATNA

تطبيق خليجي لاكتشاف العروض والتوفير، مبني من الصفر باستخدام React Native وExpo وTypeScript.

## التقنية
- Expo SDK 58 المستقر، React Native 0.88، React 19.3.
- TypeScript بوضع strict.
- Supabase للمصادقة وقاعدة البيانات عبر واجهات العميل العامة فقط.

## التشغيل
يتطلب Node.js 22.13 أو أحدث.
```bash
npm install
cp .env.example .env
npx expo install --fix
npm run start
```
أضف عنوان مشروع Supabase ومفتاح العميل العام إلى `.env`. لا تضع مفتاح `service_role` داخل تطبيق الهاتف.

## الفحوص
```bash
npm run typecheck
npx expo-doctor
```
لم تُنفذ فحوص البناء أو التشغيل بعد إنشاء هذا الهيكل.

## مبادئ المشروع
- واجهة عربية RTL من البداية.
- صلاحيات البيانات تفرضها سياسات RLS في Supabase.
- لا بيانات تجريبية تُعرض على أنها عروض حقيقية.
- لا أسرار خادمية في التطبيق.
- لا دمج إلى `main` دون موافقة صريحة.
