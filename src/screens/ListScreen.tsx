import type { Session } from "@supabase/supabase-js";
import { Pressable, Text, TextInput, View } from "react-native";

import { EmptyState } from "../components/EmptyState";
import { C } from "../theme/colors";
import { styles } from "../theme/styles";
import type { ShoppingItem, Tab } from "../types";

type ListScreenProps = {
  session: Session | null;
  items: ShoppingItem[];
  newItem: string;
  setNewItem: (value: string) => void;
  addShoppingItem: () => void;
  removeShoppingItem: (id: number) => void;
  setTab: (tab: Tab) => void;
};

export function ListScreen({ session, items, newItem, setNewItem, addShoppingItem, removeShoppingItem, setTab }: ListScreenProps) {
  return (
    <>
      {session ? <>
        <Text style={styles.helper}>دوّن احتياجاتك واجمعها في قائمة واحدة.</Text>
        <View style={styles.addRow}>
          <TextInput value={newItem} onChangeText={setNewItem} placeholder="أضف منتجاً إلى القائمة" placeholderTextColor={C.muted} style={styles.addInput} returnKeyType="done" onSubmitEditing={() => void addShoppingItem()} />
          <Pressable style={styles.addButton} onPress={() => void addShoppingItem()}><Text style={styles.addButtonText}>＋</Text></Pressable>
        </View>
        {items.map((item) => <View key={item.id} style={styles.listItem}><View style={styles.listBullet} /><Text style={styles.listText}>{item.item}</Text><Text style={styles.qty}>×{item.qty}</Text><Pressable onPress={() => void removeShoppingItem(item.id)}><Text style={styles.remove}>حذف</Text></Pressable></View>)}
        {!items.length && <EmptyState title="قائمة التسوق فارغة" detail="أضف أول منتج تحتاجه." />}
      </> : <EmptyState title="قائمة التسوق مرتبطة بحسابك" detail="سجّل الدخول لحفظ قائمتك ومزامنتها." action="تسجيل الدخول" onAction={() => setTab("account")} />}
    </>
  );
}
