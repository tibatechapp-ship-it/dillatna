import type { Session } from "@supabase/supabase-js";

import { DealCard } from "../components/DealCard";
import { EmptyState } from "../components/EmptyState";
import type { Deal, Tab } from "../types";

type SavedScreenProps = {
  session: Session | null;
  favoriteDeals: Deal[];
  setTab: (tab: Tab) => void;
  toggleFavorite: (dealKey: string) => void;
};

export function SavedScreen({ session, favoriteDeals, setTab, toggleFavorite }: SavedScreenProps) {
  return (
    <>
      {session ? favoriteDeals.length
        ? favoriteDeals.map((deal) => <DealCard key={deal.deal_key} deal={deal} saved onFavorite={() => void toggleFavorite(deal.deal_key)} />)
        : <EmptyState title="قائمتك بانتظار اختياراتك" detail="احفظ العروض التي تعجبك لتعود إليها بسهولة." />
        : <EmptyState title="سجّل الدخول لعرض المفضلة" detail="العروض المحفوظة مرتبطة بحسابك وتبقى خاصة بك." action="الانتقال إلى الحساب" onAction={() => setTab("account")} />}
    </>
  );
}
