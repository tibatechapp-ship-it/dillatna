/**
 * Client-side defensive helpers for DILLATNA.
 * Keeps untrusted external URLs and raw Auth error messages safely handled.
 */

/**
 * Validates that an external URL uses HTTPS with a dotted hostname and no embedded credentials.
 * Intentionally rejects localhost and dotless hostnames as a client-side security boundary.
 */
export function isSafeHttpsUrl(raw: string | null | undefined): boolean {
  if (!raw) return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") return false;
    if (!parsed.hostname || !parsed.hostname.includes(".")) return false;
    if (parsed.username || parsed.password) return false;
    return true;
  } catch {
    return false;
  }
}

export function isLikelyEmail(raw: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw.trim());
}

export function mapAuthError(rawMessage: string | null | undefined): string {
  const lower = (rawMessage ?? "").trim().toLowerCase();
  if (!lower) return "تعذر إكمال العملية. حاول مرة أخرى.";
  if (lower.includes("invalid login credentials")) {
    return "البريد الإلكتروني أو كلمة المرور غير صحيحة.";
  }
  if (lower.includes("email not confirmed")) {
    return "يرجى تأكيد بريدك الإلكتروني أولاً عبر الرسالة المرسلة إليك.";
  }
  if (lower.includes("user already registered") || lower.includes("already been registered")) {
    return "هذا البريد الإلكتروني مسجل مسبقاً. جرّب تسجيل الدخول.";
  }
  if (lower.includes("password should be at least")) {
    return "يجب أن تتكون كلمة المرور من 8 أحرف على الأقل.";
  }
  if (lower.includes("different from the old") || lower.includes("same as the old")) {
    return "كلمة المرور الجديدة يجب أن تختلف عن كلمة المرور الحالية.";
  }
  if (lower.includes("rate limit") || lower.includes("too many requests")) {
    return "محاولات كثيرة خلال وقت قصير. انتظر قليلاً ثم حاول مجدداً.";
  }
  if (lower.includes("invalid email") || lower.includes("unable to validate email")) {
    return "صيغة البريد الإلكتروني غير صالحة.";
  }
  if (lower.includes("network") || lower.includes("fetch")) {
    return "تعذر الاتصال بالخادم. تحقق من اتصال الإنترنت.";
  }
  if (lower.includes("signup") && lower.includes("disabled")) {
    return "التسجيل الجديد غير مفعّل حالياً في إعدادات المشروع.";
  }
  return "تعذر إكمال العملية. تحقق من البيانات وحاول مرة أخرى.";
}
