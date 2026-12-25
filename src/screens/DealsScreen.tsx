import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from "react-native";

import { DealCard } from "../components/DealCard";
import { EmptyState } from "../components/EmptyState";
import { PlacePicker } from "../components/PlacePicker";
import { categories } from "../data/categories";
import { C } from "../theme/colors";
import { styles } from "../theme/styles";
import type { Category, Deal, Place } from "../types";

type DealsScreenProps = {
  visibleDeals: Deal[];
  dealsLoaded: boolean;
  favoriteSet: Set<string>;
  places: Place[];
  query: string;
  setQuery: (value: string) => void;
  category: Category;
  setCategory: (category: Category) => void;
  selectedPlace: string;
  setSelectedPlace: (value: string) => void;
  toggleFavorite: (dealKey: string) => void;
};

export function DealsScreen({
  visibleDeals,
  dealsLoaded,
  favoriteSet,
  places,
  query,
  setQuery,
  category,
  setCategory,
  selectedPlace,
  setSelectedPlace,
  toggleFavorite,
}: DealsScreenProps) {
  return (
    <>
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder="ابحث عن متجر أو عرض..."
        placeholderTextColor={C.muted}
        style={styles.search}
        returnKeyType="search"
        autoCapitalize="none"
        autoCorrect={false}
        clearButtonMode="while-editing"
      />
      <PlacePicker places={places} selected={selectedPlace} onSelect={setSelectedPlace} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {categories.map((item) => (
          <Pressable
            key={item.key}
            onPress={() => setCategory(item.key)}
            style={[styles.chip, category === item.key && styles.chipActive]}
          >
            <Text style={[styles.chipText, category === item.key && styles.chipTextActive]}>
              {item.label}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
      {!dealsLoaded && (
        <View style={styles.loadingBlock}>
          <ActivityIndicator color={C.blue} />
          <Text style={styles.loadingText}>جارٍ تحميل العروض...</Text>
        </View>
      )}
      {dealsLoaded && !visibleDeals.length && (
        <EmptyState
          title="لم نعثر على عروض مطابقة"
          detail="لا توجد بيانات منشورة تطابق بحثك حالياً. جرّب تغيير المدينة أو التصنيف."
        />
      )}
      {dealsLoaded &&
        visibleDeals.map((deal) => (
          <DealCard
            key={deal.deal_key}
            deal={deal}
            saved={favoriteSet.has(deal.deal_key)}
            onFavorite={() => void toggleFavorite(deal.deal_key)}
          />
        ))}
    </>
  );
}
