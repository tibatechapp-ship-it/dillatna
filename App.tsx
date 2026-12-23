import { StatusBar } from "expo-status-bar";
import { StyleSheet, Text, View } from "react-native";

export default function App() {
  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <View style={styles.header}>
        <Text style={styles.brand}>دِلّتنا</Text>
        <Text style={styles.tagline}>وفّر بذكاء، وتسوق بالقرب منك</Text>
      </View>

      <View style={styles.content}>
        <Text style={styles.eyebrow}>منصتك للعروض والتوفير</Text>
        <Text style={styles.title}>كل ما يستحق التوفير، في مكان واحد.</Text>
        <Text style={styles.description}>
          نبني لك تجربة تجمع عروض المتاجر القريبة منك، وتسهّل اكتشاف الأفضل
          ومتابعة ما يهمك.
        </Text>
        <View style={styles.status}>
          <View style={styles.dot} />
          <Text style={styles.statusText}>مرحلة التأسيس — قريباً</Text>
        </View>
      </View>

      <Text style={styles.footer}>دِلّتنا · التوفير أقرب</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#F7F8FC",
    paddingHorizontal: 24,
    paddingTop: 72,
    paddingBottom: 28,
    writingDirection: "rtl",
  },
  header: { alignItems: "flex-start" },
  brand: { color: "#142B52", fontSize: 30, fontWeight: "800" },
  tagline: { color: "#64748B", fontSize: 14, marginTop: 6 },
  content: { flex: 1, justifyContent: "center", alignItems: "flex-start" },
  eyebrow: { color: "#356AE6", fontSize: 14, fontWeight: "700", marginBottom: 14 },
  title: { color: "#142B52", fontSize: 32, lineHeight: 44, fontWeight: "800", textAlign: "left" },
  description: { color: "#53627A", fontSize: 16, lineHeight: 28, marginTop: 16, textAlign: "left" },
  status: { flexDirection: "row", alignItems: "center", gap: 9, marginTop: 28, backgroundColor: "#EAF0FF", paddingHorizontal: 14, paddingVertical: 10, borderRadius: 24 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: "#356AE6" },
  statusText: { color: "#244B9B", fontSize: 13, fontWeight: "600" },
  footer: { color: "#8A95A8", fontSize: 12, textAlign: "center" },
});
