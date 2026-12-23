import { Alert, Linking, Pressable, Text, View } from "react-native";

import type { Deal } from "../types";
import { categoryLabels } from "../data/categories";
import { styles } from "../theme/styles";
import { isSafeHttpsUrl } from "../utils/security";

export function DealCard({ deal, saved, onFavorite }: { deal: Deal; saved: boolean; onFavorite: () => void }) {
  function openSource() {
    if (!isSafeHttpsUrl(deal.source_url)) {
      Alert.alert("رابط غير صالح", "تم منع فتح هذا الرابط لأنه لا يستخدم عنوان HTTPS آمناً.");
      return;
    }
    Linking.openURL(deal.source_url.trim()).catch(() =>
      Alert.alert("تعذر فتح الرابط", "تحقق من اتصالك بالإنترنت."),
    );
  }

  return (
    <View style={styles.dealCard}>
      <View style={styles.dealTop}>
        <Text style={styles.storeName}>{deal.store}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={saved ? "إزالة من المفضلة" : "حفظ في المفضلة"}
          onPress={onFavorite}
        >
          <Text style={[styles.heart, saved && styles.heartActive]}>{saved ? "♥" : "♡"}</Text>
        </Pressable>
      </View>
      <Text style={styles.dealTitle}>{deal.title}</Text>
      {!!deal.summary && <Text style={styles.dealSummary}>{deal.summary}</Text>}
      <View style={styles.dealMeta}>
        <Text style={styles.categoryTag}>{categoryLabels[deal.category] ?? "أخرى"}</Text>
        <Text style={styles.cityText}>{deal.city || deal.country}</Text>
      </View>
      <Text style={styles.sourceText}>
        المصدر: {deal.source_name}
        {deal.end_date ? " · ينتهي " + deal.end_date : ""}
      </Text>
      <Pressable accessibilityRole="link" onPress={openSource}>
        <Text style={styles.sourceLink}>عرض المصدر الأصلي ↗</Text>
      </Pressable>
    </View>
  );
}
