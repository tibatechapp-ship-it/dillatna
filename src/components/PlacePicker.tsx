import { Pressable, ScrollView, Text } from "react-native";

import type { Place } from "../types";
import { styles } from "../theme/styles";

export function PlacePicker({ places, selected, onSelect }: { places: Place[]; selected: string; onSelect: (value: string) => void }) {
  if (!places.length) return <Text style={styles.helper}>لم تُضف مدن إلى قاعدة البيانات بعد.</Text>;
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
    <Pressable onPress={() => onSelect("all")} style={[styles.chip, selected === "all" && styles.chipActive]}><Text style={[styles.chipText, selected === "all" && styles.chipTextActive]}>كل المدن</Text></Pressable>
    {places.map((place) => <Pressable key={place.place_key} onPress={() => onSelect(place.place_key)} style={[styles.chip, selected === place.place_key && styles.chipActive]}><Text style={[styles.chipText, selected === place.place_key && styles.chipTextActive]}>{place.label || place.city}</Text></Pressable>)}
  </ScrollView>;
}
