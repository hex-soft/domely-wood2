import {
  getCatalog,
  getLeads,
  isAdmin,
  configured,
  hasAdmin,
} from "@/lib/server";
import { Logo } from "@/components/shared";
import Login from "./login";
import Admin from "./admin";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Адмінпанель · domely-wood",
  robots: { index: false },
};
export default async function AdminPage() {
  if (!(await isAdmin()))
    return (
      <main className="wrap login">
        <Logo />
        <section className="settingpanel">
          <h2>Вхід в адмінпанель</h2>
          {!configured || !hasAdmin ? (
            <>
              <p>Панель ще не налаштовано.</p>
              {!configured && (
                <p>
                  Підключіть PostgreSQL до проєкту Vercel через DATABASE_URL.
                </p>
              )}
              {!hasAdmin && (
                <p>
                  У налаштуваннях Vercel задайте ADMIN_PASSWORD довжиною від 16
                  до 256 символів.
                </p>
              )}
              <p>Після зміни налаштувань запустіть Redeploy.</p>
            </>
          ) : (
            <Login />
          )}
          <a className="under" href="/">
            На головну
          </a>
        </section>
      </main>
    );
  return <Admin initial={await getCatalog()} requests={await getLeads()} />;
}
