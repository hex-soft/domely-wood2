"use client";
import { useState, useEffect, useRef, type FormEvent } from "react";
import {
  LayoutGrid,
  Rows2,
  Heart,
  Menu,
  X,
  ChevronDown,
  Plus,
  UserRound,
  Check,
  Bookmark,
  Mail,
  Phone,
  Maximize2,
  SlidersHorizontal,
} from "lucide-react";
import {
  Logo,
  Photo,
  SearchBox,
  Status,
  Modal,
  send,
  errorText,
} from "@/components/shared";
import {
  type Catalog,
  type Product,
  type Category,
  matches,
  priceLabel,
  countLabel,
} from "@/lib/catalog";

function ContactForm({
  product,
  finish,
}: {
  product?: Product;
  finish?: () => void;
}) {
  const [error, setError] = useState(""),
    [saving, setSaving] = useState(false),
    [sent, setSent] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fields = Object.fromEntries(new FormData(e.currentTarget));
    setSaving(true);
    setError("");
    try {
      await send("/api/request", { ...fields, productId: product?.id || "" });
      setSent(true);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSaving(false);
    }
  }
  if (sent)
    return (
      <div className="sent" role="status">
        <Check size={32} />
        <h3>Дякуємо за заявку!</h3>
        <p>Команда domely отримала ваше повідомлення.</p>
        <button
          className="btn line"
          onClick={() => (finish ? finish() : setSent(false))}
        >
          {finish ? "Закрити" : "Написати ще"}
        </button>
      </div>
    );
  return (
    <form className="contactform" onSubmit={submit}>
      <div className="fields">
        <label>
          Ім’я
          <input
            required
            maxLength={100}
            name="name"
            autoComplete="name"
            placeholder="Ваше ім’я"
          />
        </label>
        <label>
          Телефон або пошта
          <input
            required
            maxLength={190}
            name="contact"
            placeholder="+380… або email"
          />
        </label>
      </div>
      <label>
        Повідомлення
        <textarea
          name="message"
          maxLength={2000}
          placeholder={
            product
              ? "Наприклад, потрібна кількість і місто доставки"
              : "Чим можемо допомогти?"
          }
          rows={3}
        />
      </label>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <button className="btn" disabled={saving}>
        {saving ? "Надсилаємо…" : "Надіслати заявку"}
      </button>
    </form>
  );
}
function Gallery({ item }: { item: Product }) {
  const [index, setIndex] = useState(0),
    [large, setLarge] = useState(false);
  return (
    <div className="gallery">
      <button
        className="zoom"
        aria-label="Збільшити фото"
        disabled={!item.photos.length}
        onClick={() => setLarge(true)}
      >
        <Photo src={item.photos[index]} alt={item.name} />
        {!!item.photos.length && <Maximize2 size={20} />}
      </button>
      {item.photos.length > 1 && (
        <div className="thumbs">
          {item.photos.map((src, i) => (
            <button
              key={src}
              onClick={() => setIndex(i)}
              className={index === i ? "chosen" : ""}
            >
              <Photo src={src} alt={"Фото " + (i + 1)} />
            </button>
          ))}
        </div>
      )}
      {large && (
        <Modal title={item.name} close={() => setLarge(false)} wide>
          <img
            className="largephoto"
            src={item.photos[index]}
            alt={item.name}
          />
        </Modal>
      )}
    </div>
  );
}
export default function Storefront({ initial }: { initial: Catalog }) {
  const [data, setData] = useState(initial);
  const { categories, products, settings, admin } = data;
  const [text, setText] = useState(""),
    [query, setQuery] = useState(""),
    [category, setCategory] = useState(""),
    [favorites, setFavorites] = useState<string[]>([]),
    [onlyFav, setOnlyFav] = useState(false);
  const [menu, setMenu] = useState(""),
    [pop, setPop] = useState(false),
    [grid, setGrid] = useState(false);
  const [item, setItem] = useState<Product>(),
    [ask, setAsk] = useState(false);
  const head = useRef<HTMLElement>(null);
  const featured =
    products.find((p) => p.id === "oak") ||
    products.find((p) => p.categoryId === "boards");
  const active = categories.find((c) => c.id === category);
  const visible = products.filter(
    (p) =>
      (!active || p.categoryId === active.id) &&
      (!onlyFav || favorites.includes(p.id)) &&
      matches(p, query, categories),
  );
  const results = products.filter((p) => matches(p, text, categories));
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("domely-favs") || "[]");
      if (Array.isArray(saved)) setFavorites(saved);
    } catch {}
    const reset = (e: Event) => {
      if (!head.current?.contains(e.target as Node)) {
        setMenu("");
        setPop(false);
      }
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenu("");
        setPop(false);
      }
    };
    const refresh = () => {
      fetch("/api/catalog", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((c) => {
          if (c) setData(c as Catalog);
        })
        .catch(() => {});
    };
    const linked = new URLSearchParams(window.location.search).get("product");
    if (linked) setItem(initial.products.find((p) => p.id === linked));
    window.addEventListener("focus", refresh);
    window.addEventListener("pageshow", refresh);
    document.addEventListener("pointerdown", reset);
    document.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("focus", refresh);
      window.removeEventListener("pageshow", refresh);
      document.removeEventListener("pointerdown", reset);
      document.removeEventListener("keydown", key);
    };
  }, [initial]);
  function catalog(cat = "", q = "", fav = false) {
    setText(q);
    setQuery(q);
    setCategory(cat);
    setOnlyFav(fav);
    setMenu("");
    setPop(false);
    requestAnimationFrame(() =>
      document
        .getElementById("catalog")
        ?.scrollIntoView({ behavior: "smooth" }),
    );
  }
  function show(p: Product) {
    setPop(false);
    setMenu("");
    setAsk(false);
    setItem(p);
    window.history.replaceState(
      null,
      "",
      "/?product=" + encodeURIComponent(p.id) + location.hash,
    );
  }
  function close() {
    setItem(undefined);
    setAsk(false);
    window.history.replaceState(null, "", "/" + location.hash);
  }
  function toggle(id: string) {
    const ids = favorites.includes(id)
      ? favorites.filter((i) => i !== id)
      : [...favorites, id];
    setFavorites(ids);
    try {
      localStorage.setItem("domely-favs", JSON.stringify(ids));
    } catch {}
  }
  const heart = (p: Product) => (
    <button
      className={"icon save " + (favorites.includes(p.id) ? "on" : "")}
      aria-label={
        favorites.includes(p.id) ? "Вилучити з обраного" : "Додати в обране"
      }
      aria-pressed={favorites.includes(p.id)}
      onClick={() => toggle(p.id)}
    >
      <Heart
        size={22}
        fill={favorites.includes(p.id) ? "currentColor" : "none"}
      />
    </button>
  );
  const categoryChoice = (c: Category) => (
    <button key={c.id} onClick={() => catalog(c.id)}>
      <Photo src={c.image} />
      {c.name}
    </button>
  );
  const favoriteCount = products.filter((p) => favorites.includes(p.id)).length;
  return (
    <>
      {data.demo && (
        <div className="preview-label">
          Демокаталог · Прийом заявок вимкнено.{" "}
          <a href="/admin">Налаштувати сайт</a>
        </div>
      )}
      <header ref={head} className="mainhead">
        <div className="wrap headerrow">
          <Logo />
          <nav className={menu === "mobile" ? "open" : ""}>
            <a href="/" className="home">
              Головна
            </a>
            <div className="navcat">
              <button
                className="navbtn"
                onClick={() => {
                  setMenu(menu === "cats" ? "" : "cats");
                  setPop(false);
                }}
                aria-expanded={menu === "cats"}
              >
                Каталог <ChevronDown size={16} />
              </button>
              {menu === "cats" && (
                <div className="dropdown cats">
                  <button onClick={() => catalog()}>Усі товари</button>
                  {categories.map(categoryChoice)}
                </div>
              )}
            </div>
            <button className="mobilecat" onClick={() => catalog()}>
              Каталог
            </button>
            <a href="#about" onClick={() => setMenu("")}>
              Про нас
            </a>
            <a href="#contacts" onClick={() => setMenu("")}>
              Контакти
            </a>
          </nav>
          <div className="searchwrap">
            <SearchBox
              value={text}
              update={(v) => {
                setText(v);
                setPop(!!v.trim());
                setMenu("");
                if (!v.trim()) setQuery("");
              }}
              submit={() => catalog("", text.trim())}
              onFocus={() => {
                setPop(true);
                setMenu("");
              }}
            />
            {pop && text.trim() && (
              <div className="dropdown suggestions">
                {results.slice(0, 5).map((p) => (
                  <button key={p.id} onClick={() => show(p)}>
                    <Photo src={p.photos[0]} />
                    <span>
                      {p.name}
                      <small>Арт. {p.sku}</small>
                    </span>
                  </button>
                ))}
                {results.length ? (
                  <button
                    className="allresults"
                    onClick={() => catalog("", text.trim())}
                  >
                    Показати результати ({results.length})
                  </button>
                ) : (
                  <p>Нічого не знайдено. Перевірте назву або артикул.</p>
                )}
              </div>
            )}
          </div>
          <div className="actions">
            <button
              className="icon fav"
              title="Обране"
              aria-label="Обране"
              onClick={() => catalog("", "", true)}
            >
              <Heart fill={onlyFav ? "currentColor" : "none"} />
              {favoriteCount > 0 && <b>{favoriteCount}</b>}
            </button>
            {admin && (
              <a
                className="icon account"
                href="/admin"
                title="Адмінпанель"
                aria-label="Адмінпанель"
              >
                <UserRound />
              </a>
            )}
            <button
              className="icon menu"
              aria-label="Меню"
              aria-expanded={menu === "mobile"}
              onClick={() => {
                setMenu(menu === "mobile" ? "" : "mobile");
                setPop(false);
              }}
            >
              {menu === "mobile" ? <X /> : <Menu />}
            </button>
          </div>
        </div>
      </header>
      <main>
        <section className="hero">
          <div className="wrap hero-inner">
            <div className="eyebrow">
              <svg
                width="39"
                height="22"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.25"
                strokeLinecap="round"
                strokeLinejoin="round"
                viewBox="0 0 39 22"
              >
                <path d="M1 18Q21 16 34 5M12 16C6 16 6 9 3 6c7 2 9 5 9 10ZM21 13C16 11 17 6 14 2c6 2 9 6 7 11ZM15 15c5 5 9 6 15 5-4-4-8-6-15-5ZM25 11c6-4 9-1 13 0-4 3-8 3-13 0ZM26 10c1-5 5-7 11-8-3 5-6 7-11 8Z" />
              </svg>
              Майстерня domely
            </div>
            <h1>
              Дерев’яні вироби
              <br />
              для кухні
            </h1>
            <p>
              Кухонне приладдя з натурального дерева для
              <br className="desktop" /> приготування та подачі улюблених страв.
            </p>
            <button className="btn cream" onClick={() => catalog()}>
              <LayoutGrid size={19} />
              Переглянути каталог
            </button>
          </div>
          {featured && (
            <button
              className="spot"
              aria-label={"Переглянути товар — " + featured.name}
              onClick={() => show(featured)}
            >
              <Plus size={21} />
              <span>{featured.name}</span>
            </button>
          )}
        </section>
        <section id="catalog" className="wrap section">
          <div className="sectionbar">
            <h2>
              {onlyFav
                ? "Обране"
                : query
                  ? "Результати пошуку"
                  : "Каталог товарів"}
            </h2>
            <div className="display" aria-label="Вигляд товарів">
              <button
                className="icon"
                aria-label="Плиткою"
                aria-pressed={grid}
                onClick={() => setGrid(true)}
              >
                <LayoutGrid size={21} />
              </button>
              <button
                className="icon"
                aria-label="Списком"
                aria-pressed={!grid}
                onClick={() => setGrid(false)}
              >
                <Rows2 size={21} />
              </button>
            </div>
          </div>
          <div className="browse">
            <aside>
              {categories.map((c) => (
                <button
                  key={c.id}
                  className={"catcard" + (active === c ? " active" : "")}
                  onClick={() => catalog(active === c ? "" : c.id)}
                  aria-pressed={active === c}
                >
                  <Photo src={c.image} alt="" />
                  <span className="catcaption">
                    <strong>{c.name}</strong>
                    <small>
                      {countLabel(
                        products.filter((p) => p.categoryId === c.id).length,
                      )}
                    </small>
                  </span>
                  {active === c && <Check size={25} />}
                </button>
              ))}
            </aside>
            <div className="results">
              {(active || query || onlyFav) && (
                <div className="filter">
                  <div>
                    <strong>
                      {active?.name ||
                        (query ? "«" + query + "»" : "Збережені товари")}{" "}
                      · {countLabel(visible.length)}
                    </strong>
                    {active?.description && <p>{active.description}</p>}
                  </div>
                  <button className="clear" onClick={() => catalog()}>
                    <X size={16} />
                    Показати всі
                  </button>
                </div>
              )}
              <div className={grid ? "cards grid" : "cards"}>
                {visible.map((p) => (
                  <article className="product" key={p.id}>
                    <button className="pimage" onClick={() => show(p)}>
                      <Photo src={p.photos[0]} alt={p.name} />
                    </button>
                    <div className="info">
                      <div className="infotop">
                        <Status name={p.stock} />
                        {heart(p)}
                      </div>
                      <h3>
                        <button onClick={() => show(p)}>{p.name}</button>
                      </h3>
                      <span className="sku">Артикул {p.sku}</span>
                      {(p.material || p.size) && (
                        <div className="attributes">
                          {[p.material, p.size].filter(Boolean).join("  ·  ")}
                        </div>
                      )}
                      <div className="buy">
                        <strong>{priceLabel(p.price)}</strong>
                        <button className="btn" onClick={() => show(p)}>
                          Детальніше
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
              {!visible.length && (
                <div className="empty">
                  {onlyFav ? <Bookmark /> : <SlidersHorizontal />}
                  <h3>
                    {onlyFav
                      ? "В обраному поки порожньо"
                      : query
                        ? "Нічого не знайдено"
                        : "Товарів поки немає"}
                  </h3>
                  <p>
                    {onlyFav
                      ? "Натисніть на сердечко біля товару, щоб зберегти його тут."
                      : query
                        ? "Перевірте написання назви або артикула."
                        : "Ми оновлюємо асортимент."}
                  </p>
                  {(active || onlyFav || query) && (
                    <button className="btn line" onClick={() => catalog()}>
                      До каталогу
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>
        <section id="about" className="about">
          <div className="wrap section aboutinner">
            <div>
              <div className="eyebrow">Про нас</div>
              <h2>Компанія domely</h2>
            </div>
            <div>
              <p>
                Ми створюємо дерев’яне приладдя для кухні. Нам подобається, коли
                на одній дошці можна нарізати хліб до сніданку, а ввечері подати
                сир і фрукти.
              </p>
              <p>
                Обираєте вироби для дому, магазину чи ресторану? Розкажіть, що
                шукаєте, і ми підкажемо розміри та умови замовлення.
              </p>
            </div>
          </div>
        </section>
        <section id="contacts" className="wrap section contact">
          <div>
            <div className="eyebrow">Контакти</div>
            <h2>Зв’яжіться з нами</h2>
            <p>
              Залиште запитання про товар або пропозицію співпраці та вкажіть,
              як із вами зв’язатися.
            </p>
            {settings.phone && (
              <a href={"tel:" + settings.phone.replace(/[^+0-9]/g, "")}>
                <Phone />
                {settings.phone}
              </a>
            )}
            {settings.email && (
              <a href={"mailto:" + settings.email}>
                <Mail />
                {settings.email}
              </a>
            )}
          </div>
          {data.demo ? (
            <p>
              Форма запрацює після налаштування бази та входу в адмінпанель.
            </p>
          ) : (
            <ContactForm />
          )}
        </section>
      </main>
      <footer>
        <div className="wrap foot">
          <Logo />
          <a href="#catalog">Каталог</a>
          <a href="#contacts">Контакти</a>
          {admin && <a href="/admin">Адмінпанель</a>}
          <small>© domely {new Date().getFullYear()}</small>
        </div>
      </footer>
      {item && (
        <Modal title={item.name} close={close} wide={!ask}>
          {ask ? (
            <div className="ask">
              <h2>Запит на товар</h2>
              <p>
                {item.name} · {item.sku}
              </p>
              <ContactForm product={item} finish={close} />
              <button className="under" onClick={() => setAsk(false)}>
                Повернутися до товару
              </button>
            </div>
          ) : (
            <div className="detail">
              <Gallery item={item} />
              <div className="detailinfo">
                <Status name={item.stock} />
                <h2>{item.name}</h2>
                <div className="sku">Артикул {item.sku}</div>
                <p>{item.description}</p>
                <dl>
                  {[
                    [
                      "Категорія",
                      categories.find((c) => c.id === item.categoryId)?.name,
                    ],
                    ["Матеріал", item.material],
                    ["Розмір", item.size],
                  ].map(
                    ([k, v]) =>
                      v && (
                        <div key={k}>
                          <dt>{k}</dt>
                          <dd>{v}</dd>
                        </div>
                      ),
                  )}
                </dl>
                <div className="price">{priceLabel(item.price)}</div>
                <div className="detailbuttons">
                  {!data.demo && (
                    <button className="btn" onClick={() => setAsk(true)}>
                      {item.stock === "Немає в наявності"
                        ? "Уточнити наявність"
                        : "Залишити заявку"}
                    </button>
                  )}
                  {heart(item)}
                </div>
              </div>
            </div>
          )}
        </Modal>
      )}
    </>
  );
}
