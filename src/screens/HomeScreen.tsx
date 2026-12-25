import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";

import { DealCard } from "../components/DealCard";
import { EmptyState } from "../components/EmptyState";
import { PlacePicker } from "../components/PlacePicker";
import { SectionTitle } from "../components/SectionTitle";
import { categories } from "../data/categories";
import { C } from "../theme/colors";
import { styles } from "../theme/styles";
import type { Category, Deal, Place, Tab } from "../types";

type HomeScreenProps = {
  visibleDeals: Deal[];
  dealsLoaded: boolean;
  favoriteSet: Set<string>;
  places: Place[];
  category: Category;
  selectedPlace: string;
  setCategory: (category: Category) => void;
  setSelectedPlace: (value: string) => void;
  setTab: (tab: Tab) => void;
  toggleFavorite: (dealKey: string) => void;
};

const categoryIcons = ["🛒", "📱", "🏡", "👟", "✦"] as const;

export function HomeScreen({
  visibleDeals,
  dealsLoaded,
  favoriteSet,
  places,
  category,
  selectedPlace,
  setCategory,
  setSelectedPlace,
  setTab,
  toggleFavorite,
}: HomeScreenProps) {
  return (
    <>
      <View style={styles.hero}>
        <View style={styles.heroOrb} />
        <View style={styles.heroPill}>
          <View style={styles.heroPulse} />
          <Text style={styles.heroEyebrow}>دِلّتنا تجمع لك الزين</Text>
        </View>
        <Text style={styles.heroTitle}>لقطتك الحلوة،{"\n"}تبدأ من هنا.</Text>
        <Text style={styles.heroText}>
          اكتشف عروض المتاجر حولك، قارن، واحفظ اللي يعجبك — بدون لف ودوران.
        </Text>
        <Pressable style={styles.heroButton} onPress={() => setTab("deals")}>
          <Text style={styles.heroButtonText}>
            خلّنا نوفّر لك <Text style={styles.heroArrow}>←</Text>
          </Text>
        </Pressable>
        <Text style={styles.heroFootnote}>تسوّق بذكاء. وخلك قريب من كل جديد.</Text>
      </View>

      <View style={styles.valueRow}>
        <View style={styles.valueCard}>
          <Text style={styles.valueIcon}>⌕</Text>
          <Text style={styles.valueTitle}>اكتشف</Text>
          <Text style={styles.valueText}>عروض من مصادرها</Text>
        </View>
        <View style={styles.valueCard}>
          <Text style={styles.valueIcon}>♡</Text>
          <Text style={styles.valueTitle}>احفظ</Text>
          <Text style={styles.valueText}>اللي يستاهل</Text>
        </View>
        <View style={styles.valueCard}>
          <Text style={styles.valueIcon}>✓</Text>
          <Text style={styles.valueTitle}>وفّر</Text>
          <Text style={styles.valueText}>على مشترياتك</Text>
        </View>
      </View>

      <SectionTitle title="وين تتسوّق؟" />
      <PlacePicker places={places} selected={selectedPlace} onSelect={setSelectedPlace} />

      <SectionTitle title="اختر اهتمامك" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryRail}>
        {categories.filter((item) => item.key !== "all").map((item, index) => {
          const active = category === item.key;
          return (
            <Pressable
              key={item.key}
              onPress={() => { setCategory(item.key); setTab("deals"); }}
              style={[styles.categoryTile, active && styles.categoryTileActive]}
            >
              <Text style={styles.categoryEmoji}>{categoryIcons[index] ?? "✦"}</Text>
              <Text style={[styles.categoryTileText, active && styles.chipTextActive]}>{item.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <SectionTitle title="أحدث العروض" action="عرض الكل" onAction={() => setTab("deals")} />
      {!dealsLoaded && (
        <View style={styles.loadingBlock}>
          <ActivityIndicator color={C.blue} />
          <Text style={styles.loadingText}>جارٍ تحميل العروض...</Text>
        </View>
      )}
      {dealsLoaded &&
        visibleDeals.slice(0, 4).map((deal) => (
          <DealCard
            key={deal.deal_key}
            deal={deal}
            saved={favoriteSet.has(deal.deal_key)}
            onFavorite={() => void toggleFavorite(deal.deal_key)}
          />
        ))}
      {dealsLoaded && !visibleDeals.length && (
        <EmptyState
          title="لا توجد عروض منشورة حالياً"
          detail="ستظهر هنا العروض المتاحة بعد إضافتها إلى قاعدة البيانات."
        />
      )}
    </>
  );
}
