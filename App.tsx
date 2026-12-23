import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "./src/lib/supabase";

type Tab = "home" | "deals" | "saved" | "list" | "account";
type Category = "all" | "groceries" | "electronics" | "home" | "fashion" | "other";
type Deal = {
  deal_key: string;
  place_key: string;
  store: string;
  title: string;
  category: Exclude<Category, "all">;
  summary: string;
  city: string;
  country: string;
  end_date: string | null;
  source_url: string;
  source_name: string;
};
type Place = { place_key: string; country: string; city: string; label: string; is_preset: boolean };
type ShoppingItem = { id: number; item: string; qty: number; store: string };

const C = {
  navy: "#142B52", blue: "#356AE6", purple: "#7654C8",
  bg: "#F5F7FB", white: "#FFFFFF", ink: "#26364F",
  muted: "#75839A", line: "#E6EAF1", pale: "#EAF0FF",
  green: "#19866B", red: "#C24B55",
};
const categories: { key: Category; label: string }[] = [
  { key: "all", label: "الكل" }, { key: "groceries", label: "مواد غذائية" },
  { key: "electronics", label: "إلكترونيات" }, { key: "home", label: "المنزل" },
  { key: "fashion", label: "الأزياء" }, { key: "other", label: "أخرى" },
];
const categoryLabels: Record<Exclude<Category, "all">, string> = {
  groceries: "مواد غذائية", electronics: "إلكترونيات", home: "المنزل",
  fashion: "الأزياء", other: "أخرى",
};

export default function App() {
  const [tab, setTab] = useState<Tab>("home");
  const [deals, setDeals] = useState<Deal[]>([]);
  const [places, setPlaces] = useState<Place[]>([]);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [items, setItems] = useState<ShoppingItem[]>([]);
  const [session, setSession] = useState<Session | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<Category>("all");
  const [selectedPlace, setSelectedPlace] = useState("all");
  const [newItem, setNewItem] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [authMode, setAuthMode] = useState<"login" | "signup">("login");
  const [authBusy, setAuthBusy] = useState(false);
  const [error, setError] = useState("");

  const loadPublicData = useCallback(async () => {
    if (!supabase) return;
    setError("");
    const [dealsResult, placesResult] = await Promise.all([
      supabase.from("deals")
        .select("deal_key,place_key,store,title,category,summary,city,country,end_date,source_url,source_name")
        .eq("hidden", false).order("fetched_at", { ascending: false }).limit(100),
      supabase.from("places")
        .select("place_key,country,city,label,is_preset")
        .order("sort_order", { ascending: true }),
    ]);
    if (dealsResult.error) setError("تعذّر تحميل العروض. حاول التحديث لاحقاً.");
    else setDeals((dealsResult.data ?? []) as Deal[]);
    if (placesResult.error) setError("تعذّر تحميل المدن المتاحة.");
    else setPlaces((placesResult.data ?? []) as Place[]);
  }, []);

  const loadPrivateData = useCallback(async (userId: string) => {
    if (!supabase) return;
    const [favoriteResult, listResult] = await Promise.all([
      supabase.from("favorites").select("deal_key").eq("user_id", userId),
      supabase.from("shopping_items").select("id,item,qty,store").eq("user_id", userId).order("created_at", { ascending: false }),
    ]);
    if (!favoriteResult.error) setFavorites((favoriteResult.data ?? []).map((row) => row.deal_key));
    if (!listResult.error) setItems((listResult.data ?? []) as ShoppingItem[]);
  }, []);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await loadPublicData();
    if (session?.user.id) await loadPrivateData(session.user.id);
    setRefreshing(false);
  }, [loadPublicData, loadPrivateData, session]);

  useEffect(() => {
    if (!supabase) return;
    let alive = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!alive) return;
      setSession(data.session);
      if (data.session?.user.id) void loadPrivateData(data.session.user.id);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      if (nextSession?.user.id) void loadPrivateData(nextSession.user.id);
      else { setFavorites([]); setItems([]); }
    });
    void loadPublicData();
    return () => { alive = false; listener.subscription.unsubscribe(); };
  }, [loadPublicData, loadPrivateData]);

  const visibleDeals = useMemo(() => deals.filter((deal) => {
    const matchesCategory = category === "all" || deal.category === category;
    const matchesPlace = selectedPlace === "all" || deal.place_key === selectedPlace;
    const term = query.trim().toLocaleLowerCase();
    const matchesQuery = !term || [deal.title, deal.store, deal.summary, deal.city]
      .some((value) => value?.toLocaleLowerCase().includes(term));
    return matchesCategory && matchesPlace && matchesQuery;
  }), [deals, category, selectedPlace, query]);

  const favoriteDeals = useMemo(
    () => deals.filter((deal) => favorites.includes(deal.deal_key)),
    [deals, favorites],
  );

  async function toggleFavorite(dealKey: string) {
    if (!supabase || !session) {
      Alert.alert("تسجيل الدخول مطلوب", "سجّل الدخول لحفظ العروض في المفضلة.");
      setTab("account");
      return;
    }
    const exists = favorites.includes(dealKey);
    setFavorites((current) => exists ? current.filter((key) => key !== dealKey) : [...current, dealKey]);
    const result = exists
      ? await supabase.from("favorites").delete().eq("user_id", session.user.id).eq("deal_key", dealKey)
      : await supabase.from("favorites").insert({ user_id: session.user.id, deal_key: dealKey });
    if (result.error) {
      setFavorites((current) => exists ? [...current, dealKey] : current.filter((key) => key !== dealKey));
      Alert.alert("لم يتم حفظ التغيير", "تحقق من الاتصال ثم حاول مرة أخرى.");
    }
  }

  async function addShoppingItem() {
    const value = newItem.trim();
    if (!value || !supabase || !session) return;
    const result = await supabase.from("shopping_items")
      .insert({ user_id: session.user.id, item: value, qty: 1, store: "" })
      .select("id,item,qty,store").single();
    if (result.error) Alert.alert("تعذرت الإضافة", "حاول مرة أخرى.");
    else { setItems((current) => [result.data as ShoppingItem, ...current]); setNewItem(""); }
  }

  async function removeShoppingItem(id: number) {
    if (!supabase || !session) return;
    const result = await supabase.from("shopping_items").delete().eq("id", id).eq("user_id", session.user.id);
    if (result.error) Alert.alert("تعذر الحذف", "حاول مرة أخرى.");
    else setItems((current) => current.filter((item) => item.id !== id));
  }

  async function submitAuth() {
    if (!supabase) return;
    if (!email.trim() || password.length < 8) {
      Alert.alert("تحقق من البيانات", "أدخل بريداً إلكترونياً وكلمة مرور من 8 أحرف على الأقل.");
      return;
    }
    setAuthBusy(true);
    const result = authMode === "signup"
      ? await supabase.auth.signUp({ email: email.trim(), password, options: { data: { display_name: displayName.trim() } } })
      : await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setAuthBusy(false);
    if (result.error) Alert.alert("تعذر إكمال العملية", result.error.message);
    else if (authMode === "signup" && !result.data.session) Alert.alert("تحقق من بريدك", "أرسلنا رسالة تحقق إذا كان تأكيد البريد مفعلاً في إعدادات المشروع.");
  }

  async function signOut() {
    if (!supabase) return;
    const result = await supabase.auth.signOut();
    if (result.error) Alert.alert("تعذر تسجيل الخروج", result.error.message);
  }

  const title = ({ home: "الرئيسية", deals: "اكتشف العروض", saved: "المفضلة", list: "قائمة التسوق", account: "حسابي" } as const)[tab];

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" />
      <View style={styles.topbar}>
        <View>
          <Text style={styles.brand}>دِلّتنا</Text>
          <Text style={styles.topSubtitle}>التوفير أقرب</Text>
        </View>
        <View style={styles.locationChip}>
          <Text style={styles.locationIcon}>⌖</Text>
          <Text style={styles.locationText}>{selectedPlace === "all" ? "كل المدن" : (places.find((place) => place.place_key === selectedPlace)?.label || "المدينة")}</Text>
        </View>
      </View>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.page}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} tintColor={C.blue} />}
      >
        <Text style={styles.pageTitle}>{title}</Text>
        {!supabase && <Notice text="أضف إعدادات Supabase في ملف البيئة لتفعيل البيانات والحسابات." />}
        {!!error && <Notice text={error} />}
        {tab === "home" && (
          <>
            <View style={styles.hero}>
              <View style={styles.heroOrb} />
              <View style={styles.heroPill}><View style={styles.heroPulse} /><Text style={styles.heroEyebrow}>دِلّتنا تجمع لك الزين</Text></View>
              <Text style={styles.heroTitle}>لقطتك الحلوة،{ "\n" }تبدأ من هنا.</Text>
              <Text style={styles.heroText}>اكتشف عروض المتاجر حولك، قارن، واحفظ اللي يعجبك — بدون لف ودوران.</Text>
              <Pressable style={styles.heroButton} onPress={() => setTab("deals")}><Text style={styles.heroButtonText}>خلّنا نوفّر لك <Text style={styles.heroArrow}>←</Text></Text></Pressable>
              <Text style={styles.heroFootnote}>تسوّق بذكاء. وخلك قريب من كل جديد.</Text>
            </View>
            <View style={styles.valueRow}>
              <View style={styles.valueCard}><Text style={styles.valueIcon}>⌕</Text><Text style={styles.valueTitle}>اكتشف</Text><Text style={styles.valueText}>عروض من مصادرها</Text></View>
              <View style={styles.valueCard}><Text style={styles.valueIcon}>♡</Text><Text style={styles.valueTitle}>احفظ</Text><Text style={styles.valueText}>اللي يستاهل</Text></View>
              <View style={styles.valueCard}><Text style={styles.valueIcon}>✓</Text><Text style={styles.valueTitle}>وفّر</Text><Text style={styles.valueText}>على مشترياتك</Text></View>
            </View>
            <SectionTitle title="وين تتسوّق؟" />
            <PlacePicker places={places} selected={selectedPlace} onSelect={setSelectedPlace} />
            <SectionTitle title="اختر اهتمامك" />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryRail}>
              {categories.filter((item) => item.key !== "all").map((item, index) => (
                <Pressable key={item.key} onPress={() => { setCategory(item.key); setTab("deals"); }} style={styles.categoryTile}>
                  <Text style={styles.categoryEmoji}>{["🛒","📱","🏡","👟","✦"][index]}</Text>
                  <Text style={styles.categoryTileText}>{item.label}</Text>
                </Pressable>
              ))}
            </ScrollView>
            <PlacePicker places={places} selected={selectedPlace} onSelect={setSelectedPlace} />
            <SectionTitle title="أحدث العروض" action="عرض الكل" onAction={() => setTab("deals")} />
            {visibleDeals.slice(0, 4).map((deal) =>
              <DealCard key={deal.deal_key} deal={deal} saved={favorites.includes(deal.deal_key)} onFavorite={() => void toggleFavorite(deal.deal_key)} />
            )}
            {!visibleDeals.length && <EmptyState title="لا توجد عروض منشورة حالياً" detail="ستظهر هنا العروض المتاحة بعد إضافتها إلى قاعدة البيانات." />}
          </>
        )}
        {tab === "deals" && (
          <>
            <TextInput value={query} onChangeText={setQuery} placeholder="ابحث عن متجر أو عرض..." placeholderTextColor={C.muted} style={styles.search} />
            <PlacePicker places={places} selected={selectedPlace} onSelect={setSelectedPlace} />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
              {categories.map((item) => <Pressable key={item.key} onPress={() => setCategory(item.key)} style={[styles.chip, category === item.key && styles.chipActive]}><Text style={[styles.chipText, category === item.key && styles.chipTextActive]}>{item.label}</Text></Pressable>)}
            </ScrollView>
            {visibleDeals.map((deal) => <DealCard key={deal.deal_key} deal={deal} saved={favorites.includes(deal.deal_key)} onFavorite={() => void toggleFavorite(deal.deal_key)} />)}
            {!visibleDeals.length && <EmptyState title="لم نعثر على عروض مطابقة" detail="لا توجد بيانات منشورة تطابق بحثك حالياً. جرّب تغيير المدينة أو التصنيف." />}
          </>
        )}
        {tab === "saved" && (
          session ? favoriteDeals.length
            ? favoriteDeals.map((deal) => <DealCard key={deal.deal_key} deal={deal} saved onFavorite={() => void toggleFavorite(deal.deal_key)} />)
            : <EmptyState title="قائمتك بانتظار اختياراتك" detail="احفظ العروض التي تعجبك لتعود إليها بسهولة." />
            : <EmptyState title="سجّل الدخول لعرض المفضلة" detail="العروض المحفوظة مرتبطة بحسابك وتبقى خاصة بك." action="الانتقال إلى الحساب" onAction={() => setTab("account")} />
        )}
        {tab === "list" && (
          session ? <>
            <Text style={styles.helper}>دوّن احتياجاتك واجمعها في قائمة واحدة.</Text>
            <View style={styles.addRow}>
              <TextInput value={newItem} onChangeText={setNewItem} placeholder="أضف منتجاً إلى القائمة" placeholderTextColor={C.muted} style={styles.addInput} returnKeyType="done" onSubmitEditing={() => void addShoppingItem()} />
              <Pressable style={styles.addButton} onPress={() => void addShoppingItem()}><Text style={styles.addButtonText}>＋</Text></Pressable>
            </View>
            {items.map((item) => <View key={item.id} style={styles.listItem}><View style={styles.listBullet} /><Text style={styles.listText}>{item.item}</Text><Text style={styles.qty}>×{item.qty}</Text><Pressable onPress={() => void removeShoppingItem(item.id)}><Text style={styles.remove}>حذف</Text></Pressable></View>)}
            {!items.length && <EmptyState title="قائمة التسوق فارغة" detail="أضف أول منتج تحتاجه." />}
          </> : <EmptyState title="قائمة التسوق مرتبطة بحسابك" detail="سجّل الدخول لحفظ قائمتك ومزامنتها." action="تسجيل الدخول" onAction={() => setTab("account")} />
        )}
        {tab === "account" && (
          <>
          {session ? <View style={styles.accountCard}>
            <View style={styles.avatar}><Text style={styles.avatarText}>{(session.user.email ?? "د").slice(0, 1).toUpperCase()}</Text></View>
            <Text style={styles.accountEmail}>{session.user.email}</Text>
            <Text style={styles.helper}>حسابك متصل. بياناتك الشخصية محفوظة وفق سياسات الوصول في قاعدة البيانات.</Text>
            <Pressable style={styles.outlineButton} onPress={() => void signOut()}><Text style={styles.outlineButtonText}>تسجيل الخروج</Text></Pressable>
          </View> : <View style={styles.accountCard}>
            <Text style={styles.formTitle}>{authMode === "login" ? "مرحباً بعودتك" : "أنشئ حسابك في دِلّتنا"}</Text>
            {authMode === "signup" && <TextInput value={displayName} onChangeText={setDisplayName} placeholder="الاسم" placeholderTextColor={C.muted} style={styles.search} />}
            <TextInput value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" placeholder="البريد الإلكتروني" placeholderTextColor={C.muted} style={styles.search} />
            <TextInput value={password} onChangeText={setPassword} secureTextEntry placeholder="كلمة المرور (8 أحرف على الأقل)" placeholderTextColor={C.muted} style={styles.search} />
            <Pressable style={styles.primaryButton} disabled={authBusy || !supabase} onPress={() => void submitAuth()}>{authBusy ? <ActivityIndicator color={C.white} /> : <Text style={styles.primaryButtonText}>{authMode === "login" ? "تسجيل الدخول" : "إنشاء الحساب"}</Text>}</Pressable>
            <Pressable onPress={() => setAuthMode(authMode === "login" ? "signup" : "login")}><Text style={styles.switchText}>{authMode === "login" ? "ليس لديك حساب؟ أنشئ حساباً" : "لديك حساب؟ سجّل الدخول"}</Text></Pressable>
            <Text style={styles.formNote}>يتطلب التسجيل إعداد مزود البريد الإلكتروني في Supabase.</Text>
          </View>}
          <View style={styles.contactCard}>
            <Text style={styles.contactTitle}>تواصل معنا</Text>
            <Text style={styles.contactText}>للاستفسارات أو الملاحظات، يسعدنا تواصلك عبر البريد الإلكتروني.</Text>
            <Pressable accessibilityRole="button" style={styles.contactButton} onPress={() => void Linking.openURL("mailto:dillatnaapp@gmail.com").catch(() => Alert.alert("تعذر فتح البريد", "يمكنك مراسلتنا مباشرة على dillatnaapp@gmail.com."))}>
              <Text style={styles.contactButtonText}>راسلنا عبر البريد</Text>
            </Pressable>
            <Text selectable style={styles.contactEmail}>dillatnaapp@gmail.com</Text>
          </View>
          </>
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
  );
}

function Notice({ text }: { text: string }) {
  return <View style={styles.notice}><Text style={styles.noticeText}>{text}</Text></View>;
}
function SectionTitle({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return <View style={styles.sectionRow}><Text style={styles.sectionTitle}>{title}</Text>{action && <Pressable onPress={onAction}><Text style={styles.sectionAction}>{action}</Text></Pressable>}</View>;
}
function PlacePicker({ places, selected, onSelect }: { places: Place[]; selected: string; onSelect: (value: string) => void }) {
  if (!places.length) return <Text style={styles.helper}>لم تُضف مدن إلى قاعدة البيانات بعد.</Text>;
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
    <Pressable onPress={() => onSelect("all")} style={[styles.chip, selected === "all" && styles.chipActive]}><Text style={[styles.chipText, selected === "all" && styles.chipTextActive]}>كل المدن</Text></Pressable>
    {places.map((place) => <Pressable key={place.place_key} onPress={() => onSelect(place.place_key)} style={[styles.chip, selected === place.place_key && styles.chipActive]}><Text style={[styles.chipText, selected === place.place_key && styles.chipTextActive]}>{place.label || place.city}</Text></Pressable>)}
  </ScrollView>;
}
function DealCard({ deal, saved, onFavorite }: { deal: Deal; saved: boolean; onFavorite: () => void }) {
  return <View style={styles.dealCard}>
    <View style={styles.dealTop}><Text style={styles.storeName}>{deal.store}</Text><Pressable onPress={onFavorite}><Text style={[styles.heart, saved && styles.heartActive]}>{saved ? "♥" : "♡"}</Text></Pressable></View>
    <Text style={styles.dealTitle}>{deal.title}</Text>
    {!!deal.summary && <Text style={styles.dealSummary}>{deal.summary}</Text>}
    <View style={styles.dealMeta}><Text style={styles.categoryTag}>{categoryLabels[deal.category] ?? "أخرى"}</Text><Text style={styles.cityText}>{deal.city || deal.country}</Text></View>
    <Text style={styles.sourceText}>المصدر: {deal.source_name}{deal.end_date ? " · ينتهي " + deal.end_date : ""}</Text>
    <Pressable onPress={() => void Linking.openURL(deal.source_url).catch(() => Alert.alert("تعذر فتح الرابط", "تحقق من اتصالك بالإنترنت."))}><Text style={styles.sourceLink}>عرض المصدر الأصلي ↗</Text></Pressable>
  </View>;
}
function EmptyState({ title, detail, action, onAction }: { title: string; detail: string; action?: string; onAction?: () => void }) {
  return <View style={styles.empty}><Text style={styles.emptyIcon}>✦</Text><Text style={styles.emptyTitle}>{title}</Text><Text style={styles.emptyText}>{detail}</Text>{action && <Pressable style={styles.outlineButton} onPress={onAction}><Text style={styles.outlineButtonText}>{action}</Text></Pressable>}</View>;
}
function TabButton({ icon, label, active, onPress }: { icon: string; label: string; active: boolean; onPress: () => void }) {
  return <Pressable style={styles.tabButton} onPress={onPress}><Text style={[styles.tabIcon, active && styles.tabActive]}>{icon}</Text><Text style={[styles.tabLabel, active && styles.tabActive]}>{label}</Text></Pressable>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  topbar: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 14, flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  brand: { color: C.navy, fontSize: 27, fontWeight: "900", writingDirection: "rtl" },
  topSubtitle: { color: C.muted, fontSize: 11, marginTop: 1 },
  locationChip: { flexDirection: "row", alignItems: "center", gap: 6, borderWidth: 1, borderColor: C.line, backgroundColor: C.white, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20 },
  locationIcon: { color: C.blue, fontSize: 17 }, locationText: { color: C.ink, fontSize: 12, fontWeight: "700" },
  scroll: { flex: 1 }, page: { paddingHorizontal: 18, paddingBottom: 28 },
  pageTitle: { color: C.navy, fontSize: 22, fontWeight: "800", marginBottom: 16, textAlign: "left" },
  hero: { backgroundColor: C.navy, borderRadius: 27, padding: 23, marginBottom: 15, overflow: "hidden", minHeight: 250, justifyContent: "center" },
  heroOrb: { position: "absolute", width: 210, height: 210, borderRadius: 105, backgroundColor: "#244779", top: -90, right: -65, borderWidth: 1, borderColor: "#42659A" },
  heroPill: { flexDirection: "row", alignItems: "center", alignSelf: "flex-start", backgroundColor: "#263F68", borderRadius: 18, paddingHorizontal: 11, paddingVertical: 7, marginBottom: 15, gap: 7 },
  heroPulse: { width: 7, height: 7, borderRadius: 4, backgroundColor: "#8CE0C3" },
  heroEyebrow: { color: "#C7D8FF", fontSize: 11, fontWeight: "800" },
  heroTitle: { color: C.white, fontSize: 31, lineHeight: 43, fontWeight: "900", textAlign: "left", letterSpacing: -0.5 },
  heroText: { color: "#D4DDED", fontSize: 13, lineHeight: 23, marginTop: 10, textAlign: "left", maxWidth: 285 },
  heroButton: { alignSelf: "flex-start", backgroundColor: "#FFFFFF", borderRadius: 14, paddingHorizontal: 17, paddingVertical: 12, marginTop: 19 },
  heroButtonText: { color: C.navy, fontWeight: "900", fontSize: 13 },
  heroArrow: { color: C.blue, fontSize: 16 },
  heroFootnote: { color: "#91A6C8", fontSize: 10, marginTop: 14 },
  valueRow: { flexDirection: "row", gap: 8, marginBottom: 22 },
  valueCard: { flex: 1, backgroundColor: C.white, borderRadius: 17, paddingVertical: 13, paddingHorizontal: 10, borderWidth: 1, borderColor: C.line, alignItems: "flex-start" },
  valueIcon: { color: C.blue, fontSize: 20, marginBottom: 5 },
  valueTitle: { color: C.navy, fontSize: 13, fontWeight: "900" },
  valueText: { color: C.muted, fontSize: 9, marginTop: 4 },
  categoryRail: { flexDirection: "row", gap: 9, paddingBottom: 14 },
  categoryTile: { width: 91, backgroundColor: C.white, borderRadius: 16, borderWidth: 1, borderColor: C.line, paddingVertical: 13, alignItems: "center", gap: 8 },
  categoryEmoji: { fontSize: 24 },
  categoryTileText: { color: C.ink, fontSize: 11, fontWeight: "700" },
  sectionRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 8, marginBottom: 12 },
  sectionTitle: { color: C.navy, fontSize: 17, fontWeight: "800" }, sectionAction: { color: C.blue, fontSize: 12, fontWeight: "700" },
  chips: { flexDirection: "row", gap: 8, paddingBottom: 14 },
  chip: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 20, backgroundColor: C.white, borderWidth: 1, borderColor: C.line },
  chipActive: { backgroundColor: C.pale, borderColor: "#C8D7FF" }, chipText: { color: C.muted, fontSize: 12, fontWeight: "600" }, chipTextActive: { color: C.blue },
  search: { backgroundColor: C.white, borderColor: C.line, borderWidth: 1, borderRadius: 14, paddingHorizontal: 15, paddingVertical: 13, fontSize: 14, color: C.ink, marginBottom: 12, textAlign: "right" },
  dealCard: { backgroundColor: C.white, borderRadius: 18, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: C.line },
  dealTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" }, storeName: { color: C.blue, fontSize: 12, fontWeight: "800" },
  heart: { fontSize: 24, color: C.muted, paddingHorizontal: 5 }, heartActive: { color: C.red },
  dealTitle: { color: C.navy, fontSize: 16, fontWeight: "800", marginTop: 8, textAlign: "left" },
  dealSummary: { color: C.muted, fontSize: 13, lineHeight: 21, marginTop: 6, textAlign: "left" },
  dealMeta: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 12 },
  categoryTag: { backgroundColor: "#F0EDFA", color: C.purple, borderRadius: 8, overflow: "hidden", paddingHorizontal: 9, paddingVertical: 5, fontSize: 10, fontWeight: "700" },
  cityText: { color: C.muted, fontSize: 11 }, sourceText: { color: C.muted, fontSize: 10, marginTop: 10 },
  sourceLink: { color: C.blue, fontSize: 10, marginTop: 3 },
  empty: { alignItems: "center", backgroundColor: C.white, borderRadius: 18, borderWidth: 1, borderColor: C.line, padding: 26, marginTop: 8 },
  emptyIcon: { color: C.purple, fontSize: 30, marginBottom: 10 }, emptyTitle: { color: C.navy, fontSize: 16, fontWeight: "800", textAlign: "center" },
  emptyText: { color: C.muted, fontSize: 12, lineHeight: 21, textAlign: "center", marginTop: 7 },
  outlineButton: { borderWidth: 1, borderColor: C.blue, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 10, marginTop: 16 },
  outlineButtonText: { color: C.blue, fontSize: 12, fontWeight: "800" },
  helper: { color: C.muted, fontSize: 12, lineHeight: 20, marginBottom: 12, textAlign: "left" },
  addRow: { flexDirection: "row", gap: 8, marginBottom: 14 }, addInput: { flex: 1, backgroundColor: C.white, borderColor: C.line, borderWidth: 1, borderRadius: 13, paddingHorizontal: 14, color: C.ink, textAlign: "right" },
  addButton: { width: 48, height: 48, borderRadius: 13, backgroundColor: C.blue, alignItems: "center", justifyContent: "center" }, addButtonText: { color: C.white, fontSize: 24 },
  listItem: { backgroundColor: C.white, borderRadius: 13, borderWidth: 1, borderColor: C.line, padding: 14, marginBottom: 8, flexDirection: "row", alignItems: "center", gap: 10 },
  listBullet: { width: 8, height: 8, borderRadius: 4, backgroundColor: C.blue }, listText: { flex: 1, color: C.ink, fontSize: 14, textAlign: "left" },
  qty: { color: C.muted, fontSize: 12 }, remove: { color: C.red, fontSize: 11, fontWeight: "700" },
  accountCard: { backgroundColor: C.white, borderRadius: 20, borderWidth: 1, borderColor: C.line, padding: 20 },
  contactCard: { backgroundColor: C.white, borderRadius: 18, borderWidth: 1, borderColor: C.line, padding: 18, marginTop: 14, marginBottom: 8 },
  contactTitle: { color: C.navy, fontSize: 16, fontWeight: "900", textAlign: "left" },
  contactText: { color: C.muted, fontSize: 12, lineHeight: 20, marginTop: 7, textAlign: "left" },
  contactButton: { backgroundColor: C.pale, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 14, alignItems: "center", marginTop: 12 },
  contactButtonText: { color: C.blue, fontSize: 13, fontWeight: "800" },
  contactEmail: { color: C.navy, fontSize: 12, fontWeight: "700", textAlign: "center", marginTop: 10 },
  avatar: { width: 54, height: 54, borderRadius: 27, backgroundColor: C.pale, alignItems: "center", justifyContent: "center", alignSelf: "center", marginBottom: 12 },
  avatarText: { color: C.blue, fontSize: 22, fontWeight: "900" }, accountEmail: { color: C.navy, fontWeight: "800", fontSize: 16, textAlign: "center", marginBottom: 12 },
  formTitle: { color: C.navy, fontSize: 20, fontWeight: "900", marginBottom: 16, textAlign: "center" },
  primaryButton: { backgroundColor: C.blue, borderRadius: 13, minHeight: 48, alignItems: "center", justifyContent: "center", marginTop: 4 },
  primaryButtonText: { color: C.white, fontWeight: "800", fontSize: 14 }, switchText: { color: C.blue, fontWeight: "700", fontSize: 12, textAlign: "center", marginTop: 18 },
  formNote: { color: C.muted, fontSize: 10, textAlign: "center", marginTop: 14 },
  notice: { backgroundColor: "#FFF5E7", borderColor: "#F2D7A8", borderWidth: 1, borderRadius: 12, padding: 12, marginBottom: 12 },
  noticeText: { color: "#815A1A", fontSize: 12, lineHeight: 19, textAlign: "left" },
  tabbar: { flexDirection: "row", backgroundColor: C.white, borderTopWidth: 1, borderTopColor: C.line, paddingTop: 9, paddingBottom: 7, paddingHorizontal: 5 },
  tabButton: { flex: 1, alignItems: "center", gap: 3 }, tabIcon: { color: C.muted, fontSize: 21, lineHeight: 24 },
  tabLabel: { color: C.muted, fontSize: 9, fontWeight: "600" }, tabActive: { color: C.blue, fontWeight: "900" },
});
