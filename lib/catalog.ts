export type Category = {
  id: string;
  name: string;
  description: string;
  image: string;
  version: number;
};
export type Product = {
  id: string;
  categoryId: string;
  sku: string;
  name: string;
  description: string;
  material: string;
  size: string;
  price: number | null;
  stock: string;
  photos: string[];
  version: number;
};
export type Settings = { phone: string; email: string; version: number };
export type Catalog = {
  categories: Category[];
  products: Product[];
  settings: Settings;
  admin: boolean;
  demo?: boolean;
};
export type Lead = {
  id: string;
  created: number;
  name: string;
  contact: string;
  message: string;
  product: string;
  done: number;
};
export const availability = [
  "В наявності",
  "Під замовлення",
  "Немає в наявності",
];
export const normalize = (value: string) =>
  value
    .normalize("NFKC")
    .toLocaleLowerCase("uk-UA")
    .replace(/[\s’ʼ'`\-‐–—_.]/g, "");
export function matches(p: Product, query: string, cats: Category[]) {
  const q = normalize(query);
  return [
    p.name,
    p.sku,
    cats.find((c) => c.id === p.categoryId)?.name || "",
  ].some((v) => normalize(v).includes(q));
}
export const priceLabel = (price: number | null) =>
  price === null
    ? "Ціна за запитом"
    : (price / 100).toLocaleString("uk-UA", { maximumFractionDigits: 2 }) +
      " ₴";
export const countLabel = (n: number) =>
  n +
  " " +
  (n % 100 >= 11 && n % 100 <= 14
    ? "товарів"
    : n % 10 === 1
      ? "товар"
      : n % 10 >= 2 && n % 10 <= 4
        ? "товари"
        : "товарів");
