import type { Category } from "../types";

export const categories: { key: Category; label: string }[] = [
  { key: "all", label: "الكل" }, { key: "groceries", label: "مواد غذائية" },
  { key: "electronics", label: "إلكترونيات" }, { key: "home", label: "المنزل" },
  { key: "fashion", label: "الأزياء" }, { key: "other", label: "أخرى" },
];
export const categoryLabels: Record<Exclude<Category, "all">, string> = {
  groceries: "مواد غذائية", electronics: "إلكترونيات", home: "المنزل",
  fashion: "الأزياء", other: "أخرى",
};
