export type Tab = "home" | "deals" | "saved" | "list" | "account";
export type Category = "all" | "groceries" | "electronics" | "home" | "fashion" | "other";
export type Deal = {
  deal_key: string;
  place_key: string;
  store: string;
  title: string;
  category: Exclude<Category, "all">;
  summary: string;
  city: string;
  country: string;
  end_date: string | null;
  source_url: string;
  source_name: string;
};
export type Place = { place_key: string; country: string; city: string; label: string; is_preset: boolean };
export type ShoppingItem = { id: number; item: string; qty: number; store: string };
