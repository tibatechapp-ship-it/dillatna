import { Component } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { C } from "../theme/colors";

type ErrorBoundaryProps = { children: React.ReactNode };
type ErrorBoundaryState = { hasError: boolean };

// آخر خط دفاع أمام أخطاء العرض: بدل الشاشة الحمراء رسالة عربية مع زر إعادة محاولة.
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: unknown): void {
    if (__DEV__) {
      console.log("ErrorBoundary caught:", error);
    }
  }

  private reset = (): void => {
    this.setState({ hasError: false });
  };

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <View style={styles.screen}>
        <Text style={styles.title}>حدث خطأ غير متوقع</Text>
        <Text style={styles.body}>
          تعذّر عرض هذا الجزء من التطبيق. جرّب إعادة المحاولة، وإذا تكرر الخطأ أعد تشغيل التطبيق.
        </Text>
        <Pressable style={styles.button} onPress={this.reset}>
          <Text style={styles.buttonText}>إعادة المحاولة</Text>
        </Pressable>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg, alignItems: "center", justifyContent: "center", padding: 24, gap: 12 },
  title: { color: C.navy, fontSize: 20, fontWeight: "900" },
  body: { color: C.ink, fontSize: 14, lineHeight: 22, textAlign: "center" },
  button: { backgroundColor: C.blue, borderRadius: 14, paddingHorizontal: 20, paddingVertical: 12, marginTop: 8 },
  buttonText: { color: C.white, fontWeight: "800", fontSize: 14 },
});
