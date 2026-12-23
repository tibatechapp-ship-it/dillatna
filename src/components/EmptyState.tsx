import { Pressable, Text, View } from "react-native";

import { styles } from "../theme/styles";

export function EmptyState({ title, detail, action, onAction }: { title: string; detail: string; action?: string; onAction?: () => void }) {
  return <View style={styles.empty}><Text style={styles.emptyIcon}>✦</Text><Text style={styles.emptyTitle}>{title}</Text><Text style={styles.emptyText}>{detail}</Text>{action && <Pressable style={styles.outlineButton} onPress={onAction}><Text style={styles.outlineButtonText}>{action}</Text></Pressable>}</View>;
}
