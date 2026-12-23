import { Alert, Linking, Pressable, Text, View } from "react-native";

import type { Deal } from "../types";
import { categoryLabels } from "../data/categories";
import { styles } from "../theme/styles";

export function DealCard({ deal, saved, onFavorite }: { deal: Deal; saved: boolean; onFavorite: () => void }) {
  return <View style={styles.dealCard}>
    <View style={styles.dealTop}><Text style={styles.storeName}>{deal.store}</Text><Pressable onPress={onFavorite}><Text style={[styles.heart, saved && styles.heartActive]}>{saved ? "♥" : "♡"}</Text></Pressable></View>
    <Text style={styles.dealTitle}>{deal.title}</Text>
    {!!deal.summary && <Text style={styles.dealSummary}>{deal.summary}</Text>}
    <View style={styles.dealMeta}><Text style={styles.categoryTag}>{categoryLabels[deal.category] ?? "أخرى"}</Text><Text style={styles.cityText}>{deal.city || deal.country}</Text></View>
    <Text style={styles.sourceText}>المصدر: {deal.source_name}{deal.end_date ? " · ينتهي " + deal.end_date : ""}</Text>
    <Pressable onPress={() => void Linking.openURL(deal.source_url).catch(() => Alert.alert("تعذر فتح الرابط", "تحقق من اتصالك بالإنترنت."))}><Text style={styles.sourceLink}>عرض المصدر الأصلي ↗</Text></Pressable>
  </View>;
}
