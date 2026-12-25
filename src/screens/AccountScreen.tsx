import type { Session } from "@supabase/supabase-js";
import { ActivityIndicator, Alert, Linking, Pressable, Text, TextInput, View } from "react-native";

import { supabase } from "../lib/supabase";
import { C } from "../theme/colors";
import { styles } from "../theme/styles";

type AccountScreenProps = {
  session: Session | null;
  authMode: "login" | "signup";
  setAuthMode: (mode: "login" | "signup") => void;
  displayName: string;
  setDisplayName: (value: string) => void;
  email: string;
  setEmail: (value: string) => void;
  password: string;
  setPassword: (value: string) => void;
  authBusy: boolean;
  submitAuth: () => void;
  signOut: () => void;
  newPassword: string;
  setNewPassword: (value: string) => void;
  passwordBusy: boolean;
  resetPassword: () => void;
  updatePassword: () => void;
};

export function AccountScreen({
  session,
  authMode,
  setAuthMode,
  displayName,
  setDisplayName,
  email,
  setEmail,
  password,
  setPassword,
  authBusy,
  submitAuth,
  signOut,
  newPassword,
  setNewPassword,
  passwordBusy,
  resetPassword,
  updatePassword,
}: AccountScreenProps) {
  return (
    <>
      {session ? (
        <View style={styles.accountCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{(session.user.email ?? "د").slice(0, 1).toUpperCase()}</Text>
          </View>
          <Text style={styles.accountEmail}>{session.user.email}</Text>
          <Text style={styles.helper}>حسابك متصل. بياناتك الشخصية محفوظة وفق سياسات الوصول في قاعدة البيانات.</Text>
          <View style={styles.passwordBlock}>
            <Text style={styles.passwordBlockTitle}>تغيير كلمة المرور</Text>
            <TextInput
              value={newPassword}
              onChangeText={setNewPassword}
              secureTextEntry
              autoComplete="new-password"
              textContentType="newPassword"
              placeholder="كلمة المرور الجديدة (8 أحرف على الأقل)"
              placeholderTextColor={C.muted}
              style={styles.search}
            />
            <Pressable style={styles.primaryButton} disabled={passwordBusy || !supabase} onPress={() => void updatePassword()}>
              {passwordBusy ? <ActivityIndicator color={C.white} /> : <Text style={styles.primaryButtonText}>تحديث كلمة المرور</Text>}
            </Pressable>
          </View>
          <Pressable style={styles.outlineButton} onPress={() => void signOut()}>
            <Text style={styles.outlineButtonText}>تسجيل الخروج</Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.accountCard}>
          <Text style={styles.formTitle}>{authMode === "login" ? "مرحباً بعودتك" : "أنشئ حسابك في دِلّتنا"}</Text>
          {authMode === "signup" && <TextInput value={displayName} onChangeText={setDisplayName} autoComplete="name" textContentType="name" placeholder="الاسم" placeholderTextColor={C.muted} style={styles.search} />}
          <TextInput value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" textContentType="emailAddress" keyboardType="email-address" placeholder="البريد الإلكتروني" placeholderTextColor={C.muted} style={styles.search} />
          <TextInput value={password} onChangeText={setPassword} secureTextEntry autoComplete={authMode === "signup" ? "new-password" : "current-password"} textContentType={authMode === "signup" ? "newPassword" : "password"} placeholder={authMode === "signup" ? "كلمة المرور (8 أحرف على الأقل)" : "كلمة المرور"} placeholderTextColor={C.muted} style={styles.search} />
          {authMode === "login" && (
            <Pressable onPress={() => void resetPassword()} disabled={authBusy || !supabase}>
              <Text style={styles.forgotText}>نسيت كلمة المرور؟</Text>
            </Pressable>
          )}
          <Pressable style={styles.primaryButton} disabled={authBusy || !supabase} onPress={() => void submitAuth()}>
            {authBusy ? <ActivityIndicator color={C.white} /> : <Text style={styles.primaryButtonText}>{authMode === "login" ? "تسجيل الدخول" : "إنشاء الحساب"}</Text>}
          </Pressable>
          <Pressable onPress={() => setAuthMode(authMode === "login" ? "signup" : "login")}>
            <Text style={styles.switchText}>{authMode === "login" ? "ليس لديك حساب؟ أنشئ حساباً" : "لديك حساب؟ سجّل الدخول"}</Text>
          </Pressable>
          <Text style={styles.formNote}>يتطلب التسجيل إعداد مزود البريد الإلكتروني في Supabase.</Text>
        </View>
      )}
      <View style={styles.contactCard}>
        <Text style={styles.contactTitle}>تواصل معنا</Text>
        <Text style={styles.contactText}>للاستفسارات أو الملاحظات، يسعدنا تواصلك عبر البريد الإلكتروني.</Text>
        <Pressable
          accessibilityRole="button"
          style={styles.contactButton}
          onPress={() => void Linking.openURL("mailto:dillatnaapp@gmail.com").catch(() => Alert.alert("تعذر فتح البريد", "يمكنك مراسلتنا مباشرة على dillatnaapp@gmail.com."))}
        >
          <Text style={styles.contactButtonText}>راسلنا عبر البريد</Text>
        </Pressable>
        <Text selectable style={styles.contactEmail}>dillatnaapp@gmail.com</Text>
      </View>
    </>
  );
}
