import { Text, View } from "react-native";

import { styles } from "../theme/styles";

export function Notice({ text }: { text: string }) {
  return <View style={styles.notice}><Text style={styles.noticeText}>{text}</Text></View>;
}
