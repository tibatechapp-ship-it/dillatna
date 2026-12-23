import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StatusBar,
  Text,
  View,
} from "react-native";
import type { Session } from "@supabase/supabase-js";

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

  const title = tabTitles[tab];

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
          <HomeScreen
            visibleDeals={visibleDeals}
            favorites={favorites}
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
            favorites={favorites}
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
  );
}
