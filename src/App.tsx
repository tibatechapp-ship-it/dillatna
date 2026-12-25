import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  AppState,
  I18nManager,
  RefreshControl,
  ScrollView,
  StatusBar,
  Text,
  View,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import * as SplashScreen from "expo-splash-screen";
import type { Session } from "@supabase/supabase-js";

import { ErrorBoundary } from "./components/ErrorBoundary";
import { Notice } from "./components/Notice";
import { TabButton } from "./components/TabButton";
import { tabTitles } from "./data/tabs";
import { supabase } from "./lib/supabase";
import { AccountScreen } from "./screens/AccountScreen";
import { DealsScreen } from "./screens/DealsScreen";
import { HomeScreen } from "./screens/HomeScreen";
import { ListScreen } from "./screens/ListScreen";
import { SavedScreen } from "./screens/SavedScreen";
import { C } from "./theme/colors";
import { styles } from "./theme/styles";
import type { Category, Deal, Place, ShoppingItem, Tab } from "./types";
import { isLikelyEmail, mapAuthError } from "./utils/security";

// Single RTL strategy: force RTL once; React Native applies it on the NEXT launch.
// We surface an explicit notice when a restart is required rather than pretending it applied live.
const NEEDS_RTL_RESTART = !I18nManager.isRTL;
if (NEEDS_RTL_RESTART) {
  I18nManager.allowRTL(true);
  I18nManager.forceRTL(true);
}

// Keep the branded splash visible until the persisted session is resolved, so a
// restoring session never flashes the logged-out UI (Expo template pattern).
void SplashScreen.preventAutoHideAsync().catch(() => {});

async function hideSplash() {
  try {
    await SplashScreen.hideAsync();
  } catch {
    // Already hidden (or not present on this platform) — nothing to do.
  }
}

const DEAL_COLUMNS =
  "deal_key,place_key,store,title,category,summary,city,country,end_date,source_url,source_name";

// Riyadh (Saudi Arabia) stays at UTC+3 year-round, so a fixed offset is exact.
function todayInRiyadh(): string {
  return new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString().slice(0, 10);
}
// PostgREST OR expression: only deals with no end_date or an end_date that has not
// passed yet. Computed at query time so long-running sessions never serve stale expiry.
function notExpiredFilter(): string {
  return `end_date.is.null,end_date.gte.${todayInRiyadh()}`;
}
// supabase-js builds one URL per query; small .in() batches keep large saved
// favorites lists well below practical URL length limits.
const DEAL_KEY_CHUNK_SIZE = 50;

export default function App() {
  const [tab, setTab] = useState<Tab>("home");
  const [deals, setDeals] = useState<Deal[]>([]);
  // Flips to true after the first successful deals fetch and never resets, so the UI
  // can distinguish "still loading" (spinner) from "loaded but empty" (empty state).
  const [dealsLoaded, setDealsLoaded] = useState(false);
  const [extraFavoriteDeals, setExtraFavoriteDeals] = useState<Deal[]>([]);
  const [places, setPlaces] = useState<Place[]>([]);
  const [placesLoaded, setPlacesLoaded] = useState(false);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [items, setItems] = useState<ShoppingItem[]>([]);
  const [session, setSession] = useState<Session | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  // Bumped on pull-to-refresh so the older-favorites effect re-fetches too.
  const [refreshTick, setRefreshTick] = useState(0);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<Category>("all");
  const [selectedPlace, setSelectedPlace] = useState("all");
  const [newItem, setNewItem] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [authMode, setAuthMode] = useState<"login" | "signup">("login");
  const [authBusy, setAuthBusy] = useState(false);
  // In-app password change: self-service for signed-in users and the follow-up
  // step after following the recovery link from the inbox.
  const [newPassword, setNewPassword] = useState("");
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [publicErrors, setPublicErrors] = useState<string[]>([]);
  const [privateErrors, setPrivateErrors] = useState<string[]>([]);
  const [extraFavError, setExtraFavError] = useState("");

  // Monotonic request IDs prevent stale responses from overwriting newer auth states (e.g. after sign-out).
  const publicReqIdRef = useRef(0);
  const privateReqIdRef = useRef(0);
  const extraFavReqIdRef = useRef(0);
  // Map<dealKey, lockToken>: the token check keeps an in-flight rollback from clobbering
  // favorites state that already belongs to a newer session (e.g. sign-out then sign-in).
  const pendingFavoriteKeysRef = useRef<Map<string, symbol>>(new Map());
  // Prevent rapid double-taps on "add" from inserting duplicate shopping rows.
  const addItemBusyRef = useRef(false);

  const loadPublicData = useCallback(async () => {
    if (!supabase) return;
    const reqId = ++publicReqIdRef.current;
    const nextErrors: string[] = [];
    try {
      const [dealsResult, placesResult] = await Promise.all([
        supabase.from("deals")
          .select(DEAL_COLUMNS)
          .eq("hidden", false)
          .or(notExpiredFilter())
          .order("fetched_at", { ascending: false })
          .limit(100),
        supabase.from("places")
          .select("place_key,country,city,label,is_preset")
          .order("sort_order", { ascending: true }),
      ]);
      if (reqId !== publicReqIdRef.current) return;
      if (dealsResult.error) nextErrors.push("تعذّر تحميل العروض. حاول التحديث لاحقاً.");
      else {
        setDeals((dealsResult.data ?? []) as Deal[]);
        setDealsLoaded(true);
      }
      if (placesResult.error) {
        nextErrors.push("تعذّر تحميل المدن المتاحة.");
      } else {
        setPlaces((placesResult.data ?? []) as Place[]);
        setPlacesLoaded(true);
      }
      setPublicErrors(nextErrors);
    } catch {
      if (reqId === publicReqIdRef.current) {
        setPublicErrors(["تعذّر تحميل بيانات التطبيق بسبب مشكلة اتصال غير متوقعة. حاول مجدداً."]);
      }
    }
  }, []);

  const loadPrivateData = useCallback(async (userId: string) => {
    if (!supabase) return;
    const reqId = ++privateReqIdRef.current;
    const nextErrors: string[] = [];
    try {
      const [favoriteResult, listResult] = await Promise.all([
        supabase
          .from("favorites")
          .select("deal_key")
          .eq("user_id", userId)
          .order("created_at", { ascending: false }),
        supabase
          .from("shopping_items")
          .select("id,item,qty,store")
          .eq("user_id", userId)
          .order("created_at", { ascending: false }),
      ]);
      if (reqId !== privateReqIdRef.current) return;
      if (favoriteResult.error) {
        nextErrors.push("تعذّر تحميل المفضلة حالياً.");
      } else {
        setFavorites((favoriteResult.data ?? []).map((row) => row.deal_key));
      }
      if (listResult.error) {
        nextErrors.push("تعذّر تحميل قائمة التسوق حالياً.");
      } else {
        setItems((listResult.data ?? []) as ShoppingItem[]);
      }
      setPrivateErrors(nextErrors);
    } catch {
      if (reqId === privateReqIdRef.current) {
        setPrivateErrors(["تعذّر تحميل بيانات حسابك بسبب مشكلة اتصال غير متوقعة. حاول مجدداً."]);
      }
    }
  }, []);

  const favoriteSet = useMemo(() => new Set(favorites), [favorites]);

  const missingFavoriteKeysKey = useMemo(() => {
    if (!favorites.length) return "[]";
    const loadedKeys = new Set(deals.map((deal) => deal.deal_key));
    return JSON.stringify(favorites.filter((key) => !loadedKeys.has(key)).sort());
  }, [deals, favorites]);

  // Immediately evict unfavorited deals from extraFavoriteDeals to avoid retaining stale rows.
  useEffect(() => {
    setExtraFavoriteDeals((current) => {
      const next = current.filter((deal) => favoriteSet.has(deal.deal_key));
      return next.length === current.length ? current : next;
    });
  }, [favoriteSet]);

  // Fetch older favorited deals only when the serialized set of missing keys changes.
  useEffect(() => {
    if (!supabase || !session || missingFavoriteKeysKey === "[]") {
      extraFavReqIdRef.current++;
      setExtraFavoriteDeals([]);
      setExtraFavError("");
      return;
    }
    const keysToFetch = JSON.parse(missingFavoriteKeysKey) as string[];
    const reqId = ++extraFavReqIdRef.current;
    // Narrowed client captured locally so the batched callbacks keep the non-null type.
    const client = supabase;
    // Fetch in small batches so a large saved list never exceeds URL length limits.
    const chunks: string[][] = [];
    for (let i = 0; i < keysToFetch.length; i += DEAL_KEY_CHUNK_SIZE) {
      chunks.push(keysToFetch.slice(i, i + DEAL_KEY_CHUNK_SIZE));
    }
    Promise.all(
      chunks.map((chunk) =>
        client
          .from("deals")
          .select(DEAL_COLUMNS)
          .eq("hidden", false)
          .or(notExpiredFilter())
          .in("deal_key", chunk),
      ),
    ).then(
      (results) => {
        if (reqId !== extraFavReqIdRef.current) return;
        const failed = results.find((result) => result.error);
        if (failed) {
          setExtraFavError("تعذّر تحميل بعض العروض القديمة المحفوظة في المفضلة.");
          return;
        }
        setExtraFavError("");
        setExtraFavoriteDeals(results.flatMap((result) => (result.data ?? []) as Deal[]));
      },
      () => {
        if (reqId === extraFavReqIdRef.current) {
          setExtraFavError("تعذّر تحميل بعض العروض القديمة المحفوظة بسبب مشكلة اتصال غير متوقعة.");
        }
      },
    );
  }, [missingFavoriteKeysKey, session, refreshTick]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    setRefreshTick((tick) => tick + 1);
    try {
      await loadPublicData();
      if (session?.user.id) await loadPrivateData(session.user.id);
    } catch {
      Alert.alert("تعذّر التحديث", "تحقق من اتصالك بالإنترنت وحاول مرة أخرى.");
    } finally {
      setRefreshing(false);
    }
  }, [loadPublicData, loadPrivateData, session]);

  // Resolve the persisted session once before revealing the UI, then hide the splash.
  // The ?? guard never lets this startup snapshot overwrite a fresher auth event.
  useEffect(() => {
    let cancelled = false;
    const reveal = () => {
      if (!cancelled) void hideSplash();
    };
    if (!supabase) {
      reveal();
      return () => {
        cancelled = true;
      };
    }
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (cancelled) return;
        setSession((current) => current ?? data.session);
      })
      .catch(() => {})
      .finally(reveal);
    return () => {
      cancelled = true;
    };
  }, []);

  // Official supabase-js React Native pattern: pause token auto-refresh while the
  // app is backgrounded (avoids refresh attempts in suspended state) and resume on return.
  useEffect(() => {
    const client = supabase;
    if (!client) return;
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        client.auth.startAutoRefresh();
      } else {
        client.auth.stopAutoRefresh();
      }
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (!supabase) return;
    // Verified @supabase/supabase-js ^2.90.0 (>= 2.38.0) emits INITIAL_SESSION on subscribe.
    const { data: listener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      setSession(nextSession);
      if (event === "TOKEN_REFRESHED" || event === "USER_UPDATED" || event === "PASSWORD_RECOVERY") {
        // Keep the session in state without triggering redundant data fetches:
        // these events never change which rows the user can see.
        return;
      }
      void loadPublicData();
      if (nextSession?.user.id) {
        void loadPrivateData(nextSession.user.id);
      } else {
        privateReqIdRef.current++;
        extraFavReqIdRef.current++;
        pendingFavoriteKeysRef.current.clear();
        setFavorites([]);
        setExtraFavoriteDeals([]);
        setItems([]);
        setPrivateErrors([]);
        setExtraFavError("");
      }
    });
    return () => {
      publicReqIdRef.current++;
      privateReqIdRef.current++;
      extraFavReqIdRef.current++;
      pendingFavoriteKeysRef.current.clear();
      listener.subscription.unsubscribe();
    };
  }, [loadPublicData, loadPrivateData]);

  // Reset selectedPlace if the user signed out or lost access to a non-preset city.
  useEffect(() => {
    if (
      placesLoaded &&
      selectedPlace !== "all" &&
      !places.some((place) => place.place_key === selectedPlace)
    ) {
      setSelectedPlace("all");
    }
  }, [places, placesLoaded, selectedPlace]);

  const visibleDeals = useMemo(() => deals.filter((deal) => {
    const matchesCategory = category === "all" || deal.category === category;
    const matchesPlace = selectedPlace === "all" || deal.place_key === selectedPlace;
    const term = query.trim().toLocaleLowerCase();
    const matchesQuery =
      !term ||
      [deal.title, deal.store, deal.summary, deal.city].some((value) =>
        value?.toLocaleLowerCase().includes(term),
      );
    return matchesCategory && matchesPlace && matchesQuery;
  }), [deals, category, selectedPlace, query]);

  const favoriteDeals = useMemo(() => {
    const byKey = new Map<string, Deal>();
    for (const deal of deals) byKey.set(deal.deal_key, deal);
    for (const deal of extraFavoriteDeals) byKey.set(deal.deal_key, deal);
    return favorites.map((key) => byKey.get(key)).filter((deal): deal is Deal => Boolean(deal));
  }, [deals, extraFavoriteDeals, favorites]);

  async function toggleFavorite(dealKey: string) {
    if (!supabase || !session) {
      Alert.alert("تسجيل الدخول مطلوب", "سجّل الدخول لحفظ العروض في المفضلة.");
      setTab("account");
      return;
    }
    // Guard against rapid double-taps on the same dealKey causing conflicting insert/delete calls.
    if (pendingFavoriteKeysRef.current.has(dealKey)) return;
    const lockToken = Symbol(dealKey);
    pendingFavoriteKeysRef.current.set(dealKey, lockToken);
    const exists = favoriteSet.has(dealKey);
    setFavorites((current) =>
      exists ? current.filter((key) => key !== dealKey) : [dealKey, ...current],
    );
    try {
      const result = exists
        ? await supabase.from("favorites").delete().eq("user_id", session.user.id).eq("deal_key", dealKey)
        : await supabase.from("favorites").insert({ user_id: session.user.id, deal_key: dealKey });
      if (result.error) {
        if (pendingFavoriteKeysRef.current.get(dealKey) === lockToken) {
          setFavorites((current) =>
            exists ? [dealKey, ...current] : current.filter((key) => key !== dealKey),
          );
          Alert.alert("لم يتم حفظ التغيير", "تحقق من الاتصال ثم حاول مرة أخرى.");
        }
      }
    } catch {
      if (pendingFavoriteKeysRef.current.get(dealKey) === lockToken) {
        setFavorites((current) =>
          exists ? [dealKey, ...current] : current.filter((key) => key !== dealKey),
        );
        Alert.alert("لم يتم حفظ التغيير", "حدث خطأ غير متوقع. تحقق من الاتصال وحاول مرة أخرى.");
      }
    } finally {
      if (pendingFavoriteKeysRef.current.get(dealKey) === lockToken) {
        pendingFavoriteKeysRef.current.delete(dealKey);
      }
    }
  }

  async function addShoppingItem() {
    const value = newItem.trim();
    if (!value || !supabase || !session) return;
    if (value.length > 200) {
      Alert.alert("النص طويل جداً", "اختصر اسم المنتج إلى 200 حرف أو أقل.");
      return;
    }
    if (addItemBusyRef.current) return;
    addItemBusyRef.current = true;
    try {
      const result = await supabase
        .from("shopping_items")
        .insert({ user_id: session.user.id, item: value, qty: 1, store: "" })
        .select("id,item,qty,store")
        .single();
      if (result.error) Alert.alert("تعذرت الإضافة", "حاول مرة أخرى.");
      else {
        setItems((current) => [result.data as ShoppingItem, ...current]);
        setNewItem("");
      }
    } catch {
      Alert.alert("تعذرت الإضافة", "حدث خطأ غير متوقع. تحقق من الاتصال وحاول مرة أخرى.");
    } finally {
      addItemBusyRef.current = false;
    }
  }

  async function removeShoppingItem(id: number) {
    if (!supabase || !session) return;
    try {
      const result = await supabase
        .from("shopping_items")
        .delete()
        .eq("id", id)
        .eq("user_id", session.user.id);
      if (result.error) Alert.alert("تعذر الحذف", "حاول مرة أخرى.");
      else setItems((current) => current.filter((item) => item.id !== id));
    } catch {
      Alert.alert("تعذر الحذف", "حدث خطأ غير متوقع. تحقق من الاتصال وحاول مرة أخرى.");
    }
  }

  async function submitAuth() {
    if (!supabase) return;
    const normalizedEmail = email.trim();
    if (!isLikelyEmail(normalizedEmail)) {
      Alert.alert("تحقق من البيانات", "أدخل بريداً إلكترونيًا صالحًا.");
      return;
    }
    // Enforce minimum 8-character password ONLY on signup so legacy accounts can still sign in.
    if (authMode === "signup" && password.length < 8) {
      Alert.alert("تحقق من البيانات", "يجب أن تتكون كلمة المرور من 8 أحرف على الأقل.");
      return;
    }
    if (authMode === "login" && !password) {
      Alert.alert("تحقق من البيانات", "أدخل كلمة المرور للمتابعة.");
      return;
    }
    setAuthBusy(true);
    try {
      const result = authMode === "signup"
        ? await supabase.auth.signUp({
            email: normalizedEmail,
            password,
            options: { data: { display_name: displayName.trim().slice(0, 100) } },
          })
        : await supabase.auth.signInWithPassword({ email: normalizedEmail, password });
      if (result.error) {
        Alert.alert("تعذر إكمال العملية", mapAuthError(result.error.message));
        return;
      }
      setPassword("");
      if (authMode === "signup" && !result.data.session) {
        Alert.alert("تحقق من بريدك", "أرسلنا رسالة تحقق إذا كان تأكيد البريد مفعلاً في إعدادات المشروع.");
      }
    } catch {
      Alert.alert("تعذر إكمال العملية", "حدث خطأ غير متوقع. تحقق من الاتصال وحاول مرة أخرى.");
    } finally {
      setAuthBusy(false);
    }
  }

  // Sends the recovery email for the address already typed in the login form.
  // The success message is intentionally generic: GoTrue never reveals whether the
  // address is registered, so the UI must not either.
  async function resetPassword() {
    if (!supabase) return;
    const normalizedEmail = email.trim();
    if (!isLikelyEmail(normalizedEmail)) {
      Alert.alert("تحقق من البيانات", "أدخل بريدك الإلكتروني في الحقل أعلاه ثم اضغط \"نسيت كلمة المرور؟\".");
      return;
    }
    setAuthBusy(true);
    try {
      const result = await supabase.auth.resetPasswordForEmail(normalizedEmail);
      if (result.error) {
        Alert.alert("تعذر إرسال الرابط", mapAuthError(result.error.message));
        return;
      }
      Alert.alert(
        "تحقق من بريدك",
        "إذا كان هذا البريد مسجلاً لدينا فأرسلنا إليه رابطاً لإعادة تعيين كلمة المرور. تفقّد صندوق الرسائل غير المرغوبة أيضاً.",
      );
    } catch {
      Alert.alert("تعذر إرسال الرابط", "حدث خطأ غير متوقع. تحقق من الاتصال وحاول مرة أخرى.");
    } finally {
      setAuthBusy(false);
    }
  }

  // In-app password change via updateUser: completes the recovery loop once the user
  // returns with a fresh session, and serves as everyday self-service.
  async function updatePassword() {
    if (!supabase || !session || passwordBusy) return;
    if (newPassword.length < 8) {
      Alert.alert("تحقق من البيانات", "يجب أن تتكون كلمة المرور الجديدة من 8 أحرف على الأقل.");
      return;
    }
    setPasswordBusy(true);
    try {
      const result = await supabase.auth.updateUser({ password: newPassword });
      if (result.error) {
        Alert.alert("تعذر تحديث كلمة المرور", mapAuthError(result.error.message));
        return;
      }
      setNewPassword("");
      Alert.alert("تم التحديث", "تم تغيير كلمة المرور بنجاح.");
    } catch {
      Alert.alert("تعذر تحديث كلمة المرور", "حدث خطأ غير متوقع. تحقق من الاتصال وحاول مرة أخرى.");
    } finally {
      setPasswordBusy(false);
    }
  }

  async function signOut() {
    if (!supabase) return;
    try {
      const result = await supabase.auth.signOut();
      if (result.error) {
        Alert.alert("تعذر تسجيل الخروج", mapAuthError(result.error.message));
        return;
      }
      pendingFavoriteKeysRef.current.clear();
      setPassword("");
      setDisplayName("");
    } catch {
      Alert.alert("تعذر تسجيل الخروج", "حدث خطأ غير متوقع. حاول مرة أخرى.");
    }
  }

  const combinedErrors = [
    ...publicErrors,
    ...privateErrors,
    ...(extraFavError ? [extraFavError] : []),
  ];
  const title = tabTitles[tab];

  return (
    <ErrorBoundary>
      <SafeAreaProvider>
        <SafeAreaView style={styles.safe}>
          <StatusBar barStyle="dark-content" />
      <View style={styles.topbar}>
        <View>
          <Text style={styles.brand}>دِلّتنا</Text>
          <Text style={styles.topSubtitle}>التوفير أقرب</Text>
        </View>
        <View style={styles.locationChip}>
          <Text style={styles.locationIcon}>⌖</Text>
          <Text style={styles.locationText}>
            {selectedPlace === "all"
              ? "كل المدن"
              : (places.find((place) => place.place_key === selectedPlace)?.label || "المدينة")}
          </Text>
        </View>
      </View>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.page}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} tintColor={C.blue} />}
      >
        <Text style={styles.pageTitle}>{title}</Text>
        {NEEDS_RTL_RESTART && (
          <Notice text="تم تفعيل اتجاه الواجهة العربية. أعد تشغيل التطبيق مرة واحدة لتطبيق الاتجاه الكامل." />
        )}
        {!supabase && <Notice text="أضف إعدادات Supabase في ملف البيئة لتفعيل البيانات والحسابات." />}
        {combinedErrors.map((message) => (
          <Notice key={message} text={message} />
        ))}
        {tab === "home" && (
          <HomeScreen
            visibleDeals={visibleDeals}
            dealsLoaded={dealsLoaded}
            favoriteSet={favoriteSet}
            places={places}
            category={category}
            selectedPlace={selectedPlace}
            setCategory={setCategory}
            setSelectedPlace={setSelectedPlace}
            setTab={setTab}
            toggleFavorite={toggleFavorite}
          />
        )}
        {tab === "deals" && (
          <DealsScreen
            visibleDeals={visibleDeals}
            dealsLoaded={dealsLoaded}
            favoriteSet={favoriteSet}
            places={places}
            query={query}
            setQuery={setQuery}
            category={category}
            setCategory={setCategory}
            selectedPlace={selectedPlace}
            setSelectedPlace={setSelectedPlace}
            toggleFavorite={toggleFavorite}
          />
        )}
        {tab === "saved" && (
          <SavedScreen
            session={session}
            favoriteDeals={favoriteDeals}
            setTab={setTab}
            toggleFavorite={toggleFavorite}
          />
        )}
        {tab === "list" && (
          <ListScreen
            session={session}
            items={items}
            newItem={newItem}
            setNewItem={setNewItem}
            addShoppingItem={addShoppingItem}
            removeShoppingItem={removeShoppingItem}
            setTab={setTab}
          />
        )}
        {tab === "account" && (
          <AccountScreen
            session={session}
            authMode={authMode}
            setAuthMode={setAuthMode}
            displayName={displayName}
            setDisplayName={setDisplayName}
            email={email}
            setEmail={setEmail}
            password={password}
            setPassword={setPassword}
            authBusy={authBusy}
            submitAuth={submitAuth}
            signOut={signOut}
            newPassword={newPassword}
            setNewPassword={setNewPassword}
            passwordBusy={passwordBusy}
            resetPassword={resetPassword}
            updatePassword={updatePassword}
          />
        )}
      </ScrollView>
      <View style={styles.tabbar}>
        <TabButton icon="⌂" label="الرئيسية" active={tab === "home"} onPress={() => setTab("home")} />
        <TabButton icon="⌕" label="العروض" active={tab === "deals"} onPress={() => setTab("deals")} />
        <TabButton icon="♡" label="المفضلة" active={tab === "saved"} onPress={() => setTab("saved")} />
        <TabButton icon="☷" label="التسوق" active={tab === "list"} onPress={() => setTab("list")} />
        <TabButton icon="○" label="حسابي" active={tab === "account"} onPress={() => setTab("account")} />
      </View>
        </SafeAreaView>
      </SafeAreaProvider>
    </ErrorBoundary>
  );
}
