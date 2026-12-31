import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "domely-wood — дерев’яні вироби для кухні",
  description:
    "Кухонне приладдя з натурального дерева від domely. Каталог, фото, розміри та запити на співпрацю.",
  icons: { icon: "/favicon.svg" },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="uk">
      <body>{children}</body>
    </html>
  );
}
