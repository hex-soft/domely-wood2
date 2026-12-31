"use client";
import { useEffect, useState, useRef, type FormEvent } from "react";
import {
  Boxes,
  FolderOpen,
  Inbox,
  Settings,
  Plus,
  Pencil,
  Trash2,
  Check,
  X,
  ImagePlus,
  Star,
  Store,
  RefreshCw,
  Undo2,
} from "lucide-react";
import {
  Logo,
  Photo,
  Modal,
  Status,
  SearchBox,
  send,
  errorText,
} from "@/components/shared";
import {
  availability,
  matches,
  normalize,
  priceLabel,
  countLabel,
  type Catalog,
  type Product,
  type Category,
  type Lead,
} from "@/lib/catalog";
type Tab = "product" | "category" | "lead" | "settings";
type Edit =
  { type: "category"; row?: Category } | { type: "product"; row?: Product };
type Removal = {
  type: "category" | "product" | "lead";
  row: Category | Product | Lead;
};
async function upload(file: File) {
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    file.size > 15 * 1024 * 1024
  )
    throw Error("Виберіть фото JPG, PNG або WebP до 15 МБ.");
  const image = await createImageBitmap(file).catch(() => {
    throw Error("Не вдалося відкрити це зображення.");
  });
  const scale = Math.min(1, 1800 / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  let blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/webp", 0.88),
  );
  if (blob && blob.size > 4000000)
    blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/webp", 0.72),
    );
  if (blob && blob.size > 4000000)
    throw Error("Зменште роздільну здатність фото.");
  if (!blob) throw Error("Не вдалося підготувати фото.");
  return (await send<{ src: string }>("/api/photo", blob)).src as string;
}
function Editor({
  edit,
  categories,
  save,
  close,
}: {
  edit: Edit;
  categories: Category[];
  save: (v: unknown) => Promise<void>;
  close: () => void;
}) {
  const isProduct = edit.type === "product";
  const p = edit.type === "product" ? edit.row : undefined;
  const fileInput = useRef<HTMLInputElement>(null);
  const [photos, setPhotos] = useState<string[]>(
    edit.type === "category"
      ? edit.row?.image
        ? [edit.row.image]
        : []
      : p?.photos || [],
  );
  const [busy, setBusy] = useState(""),
    [error, setError] = useState("");
  const title =
    (edit.row ? "Редагувати " : "Додати ") +
    (isProduct ? "товар" : "категорію");
  const max = isProduct ? 6 : 1;
  async function addFiles(list: File[]) {
    if (busy || !list.length) return;
    setError("");
    if (list.length + (isProduct ? photos.length : 0) > max) {
      setError("Максимальна кількість фото — " + max);
      return;
    }
    setBusy("Завантажуємо фото…");
    try {
      const values = isProduct ? [...photos] : [];
      for (const f of list) {
        values.push(await upload(f));
        setPhotos([...values]);
      }
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy("");
    }
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const entries = Object.fromEntries(new FormData(e.currentTarget));
    const price = String(entries.price || "")
      .trim()
      .replace(",", ".");
    if (isProduct && price && !/^\d{1,9}([.]\d{1,2})?$/.test(price)) {
      setError("Вкажіть ціну у гривнях, наприклад 450,50.");
      return;
    }
    setError("");
    setBusy("Зберігаємо…");
    try {
      await save({
        ...entries,
        action: edit.type,
        id: edit.row?.id || "",
        version: edit.row?.version || 0,
        ...(isProduct
          ? { photos, price: price ? Math.round(Number(price) * 100) : null }
          : { image: photos[0] || "" }),
      });
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy("");
    }
  }
  return (
    <Modal
      title={title}
      close={() => {
        if (!busy) close();
      }}
    >
      <h2>{title}</h2>
      <form className="editor" onSubmit={submit}>
        <label>
          Назва *
          <input
            name="name"
            maxLength={150}
            required
            defaultValue={edit.row?.name}
            placeholder={isProduct ? "Назва товару" : "Назва категорії"}
          />
        </label>
        {isProduct && (
          <>
            <div className="fields">
              <label>
                Категорія *
                <select
                  name="categoryId"
                  defaultValue={p?.categoryId || categories[0]?.id}
                  required
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Артикул *
                <input
                  name="sku"
                  required
                  maxLength={80}
                  placeholder="DW-002"
                  defaultValue={p?.sku}
                />
              </label>
            </div>
            <div className="fields">
              <label>
                Ціна, грн
                <input
                  name="price"
                  inputMode="decimal"
                  maxLength={12}
                  defaultValue={p?.price != null ? p.price / 100 : ""}
                  placeholder="За запитом"
                />
              </label>
              <label>
                Наявність
                <select name="stock" defaultValue={p?.stock}>
                  {availability.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
            </div>
            <div className="fields">
              <label>
                Матеріал
                <input
                  name="material"
                  maxLength={150}
                  defaultValue={p?.material}
                  placeholder="Наприклад, дуб"
                />
              </label>
              <label>
                Розмір
                <input
                  name="size"
                  maxLength={150}
                  defaultValue={p?.size}
                  placeholder="38 × 20 × 2 см"
                />
              </label>
            </div>
          </>
        )}
        <label>
          Опис
          <textarea
            name="description"
            maxLength={5000}
            rows={3}
            defaultValue={edit.row?.description}
            placeholder={
              isProduct ? "Особливості виробу" : "Що входить до категорії"
            }
          />
        </label>
        <div className="photofield">
          <b>{isProduct ? "Фото товару" : "Фото категорії"}</b>
          {photos.length > 0 && (
            <div className="photolist">
              {photos.map((src, i) => (
                <div key={src}>
                  <Photo src={src} alt={"Фото " + (i + 1)} />
                  <button
                    disabled={!!busy}
                    type="button"
                    aria-label="Видалити фото"
                    onClick={() => setPhotos(photos.filter((x) => x !== src))}
                  >
                    <X size={16} />
                  </button>
                  {isProduct && (
                    <button
                      className="mainphoto"
                      type="button"
                      title={i ? "Зробити головним" : "Головне фото"}
                      aria-label={i ? "Зробити головним" : "Головне фото"}
                      disabled={!i || !!busy}
                      onClick={() =>
                        setPhotos([src, ...photos.filter((x) => x !== src)])
                      }
                    >
                      <Star size={15} fill={i ? "none" : "currentColor"} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple={isProduct}
            hidden
            ref={fileInput}
            onChange={(e) => {
              addFiles(Array.from(e.target.files || []));
              e.target.value = "";
            }}
          />
          {(!isProduct || photos.length < max) && (
            <button
              type="button"
              className="uploader"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                addFiles(Array.from(e.dataTransfer.files));
              }}
              disabled={!!busy}
              onClick={() => fileInput.current?.click()}
            >
              <ImagePlus size={20} />
              {!isProduct && photos.length
                ? "Замінити фото"
                : "Завантажити фото"}
            </button>
          )}
          <small>
            JPG, PNG, WebP до 15 МБ{" "}
            {isProduct && "· До 6 фото. Зірочкою позначено головне."}
          </small>
        </div>
        {error && (
          <div className="error" role="alert">
            {error}
          </div>
        )}
        <div className="formbuttons">
          <button
            className="btn line"
            disabled={!!busy}
            type="button"
            onClick={close}
          >
            Скасувати
          </button>
          <button className="btn" disabled={!!busy}>
            {busy || "Зберегти"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
export default function Admin({
  initial,
  requests,
}: {
  initial: Catalog;
  requests: Lead[];
}) {
  const [data, setData] = useState(initial),
    [leads, setLeads] = useState(requests);
  const [tab, setTab] = useState<Tab>("product"),
    [q, setQ] = useState(""),
    [filter, setFilter] = useState("");
  const [edit, setEdit] = useState<Edit | null>(null),
    [removal, setRemoval] = useState<Removal | null>(null);
  const [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false);
  const { categories, products, settings } = data;
  const items = products.filter(
    (p) => (!filter || filter === p.categoryId) && matches(p, q, categories),
  );
  const cats = categories.filter((c) =>
    normalize(c.name).includes(normalize(q)),
  );
  const messages = leads.filter((l) =>
    normalize([l.name, l.contact, l.message, l.product].join(" ")).includes(
      normalize(q),
    ),
  );
  const tabs: [Tab, string, typeof Boxes, number?][] = [
    ["product", "Товари", Boxes, products.length],
    ["category", "Категорії", FolderOpen, categories.length],
    ["lead", "Заявки", Inbox, leads.filter((l) => !l.done).length],
    ["settings", "Контакти", Settings],
  ];
  useEffect(() => {
    if (notice) {
      const t = setTimeout(() => setNotice(""), 3000);
      return () => clearTimeout(t);
    }
  }, [notice]);
  function switchTab(t: Tab) {
    setTab(t);
    setQ("");
    setFilter("");
    setError("");
  }
  function update(r: { catalog: Catalog; leads: Lead[] }) {
    setData(r.catalog);
    setLeads(r.leads);
  }
  async function refresh() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/manage", { cache: "no-store" });
      if (!res.ok) throw Error("Не вдалося оновити дані.");
      update(await res.json());
      setNotice("Дані оновлено");
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  async function save(v: unknown) {
    const result = await send<{ catalog: Catalog; leads: Lead[] }>(
      "/api/manage",
      v,
    );
    update(result);
    setEdit(null);
    setRemoval(null);
    setError("");
    setNotice("Зміни збережено");
  }
  async function saveOther(v: unknown) {
    if (busy) return;
    setError("");
    setBusy(true);
    try {
      await save(v);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  function ask(type: Removal["type"], row: Removal["row"]) {
    setError("");
    setRemoval({ type, row });
  }
  const removeButton = (type: Removal["type"], row: Removal["row"]) => (
    <button
      className="icon danger"
      title="Видалити"
      aria-label={"Видалити — " + row.name}
      onClick={() => ask(type, row)}
    >
      <Trash2 size={19} />
    </button>
  );
  function editButton(v: Edit) {
    return (
      <button
        className="icon"
        aria-label={"Редагувати — " + v.row?.name}
        title="Редагувати"
        onClick={() => setEdit(v)}
      >
        <Pencil size={19} />
      </button>
    );
  }
  const isProduct = tab === "product";
  return (
    <div className="admin">
      <header>
        <div className="wrap headerrow">
          <Logo />
          <div className="adminlinks">
            <a className="btn line" href="/">
              <Store size={18} />
              На сайт
            </a>
            <button
              className="under"
              onClick={async () => {
                try {
                  await send("/api/session", { logout: true });
                  window.location.replace("/admin");
                } catch (e) {
                  setError(errorText(e));
                }
              }}
            >
              Вийти
            </button>
          </div>
        </div>
      </header>
      <main className="wrap">
        <div className="sectionbar">
          <h1>Адмінпанель</h1>
          <button
            className="icon"
            disabled={busy}
            onClick={refresh}
            title="Оновити"
            aria-label="Оновити"
          >
            <RefreshCw size={20} />
          </button>
        </div>
        <div className="tabs">
          {tabs.map(([t, title, Icon, n]) => (
            <button
              key={t}
              aria-pressed={tab === t}
              onClick={() => switchTab(t)}
            >
              <Icon size={19} />
              {title}
              {n != null && <small>{n}</small>}
            </button>
          ))}
        </div>
        {error && !removal && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        {tab === "settings" ? (
          <section className="settingpanel">
            <h2>Контакти domely</h2>
            <p>
              Заповнені поля з’являться в розділі «Контакти» на сайті. Заявки з
              форми доступні у вкладці «Заявки».
            </p>
            <form
              className="editor"
              key={settings.version}
              onSubmit={(e) => {
                e.preventDefault();
                saveOther({
                  action: "settings",
                  version: settings.version,
                  ...Object.fromEntries(new FormData(e.currentTarget)),
                });
              }}
            >
              <label>
                Телефон
                <input
                  type="tel"
                  name="phone"
                  maxLength={32}
                  defaultValue={settings.phone}
                  placeholder="+380…"
                />
              </label>
              <label>
                Пошта
                <input
                  type="email"
                  name="email"
                  maxLength={190}
                  defaultValue={settings.email}
                  placeholder="Електронна адреса компанії"
                />
              </label>
              <button className="btn" disabled={busy}>
                Зберегти
              </button>
            </form>
          </section>
        ) : (
          <>
            <div className="tools">
              <SearchBox
                value={q}
                update={setQ}
                placeholder={
                  isProduct
                    ? undefined
                    : tab === "category"
                      ? "Пошук за назвою"
                      : "Пошук у заявках"
                }
              />
              {isProduct && (
                <select
                  aria-label="Категорія"
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                >
                  <option value="">Усі категорії</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              )}
              {tab !== "lead" && (
                <button
                  className="btn"
                  onClick={() => {
                    if (isProduct && !categories.length) {
                      switchTab("category");
                      setEdit({ type: "category" });
                    } else setEdit({ type: tab });
                  }}
                >
                  <Plus size={19} />
                  {isProduct && categories.length
                    ? "Додати товар"
                    : "Додати категорію"}
                </button>
              )}
            </div>
            <div className="records">
              {isProduct &&
                items.map((p) => (
                  <div className="record" key={p.id}>
                    <button
                      className="recordname"
                      onClick={() => setEdit({ type: "product", row: p })}
                    >
                      <Photo src={p.photos[0]} />
                      <span>
                        {p.name}
                        <small>
                          {p.sku} ·{" "}
                          {categories.find((c) => c.id === p.categoryId)?.name}
                        </small>
                      </span>
                    </button>
                    <strong>{priceLabel(p.price)}</strong>
                    <Status name={p.stock} />
                    <div className="recordbtn">
                      {editButton({ type: "product", row: p })}
                      {removeButton("product", p)}
                    </div>
                  </div>
                ))}
              {tab === "category" &&
                cats.map((c) => (
                  <div className="record categoryrecord" key={c.id}>
                    <button
                      className="recordname"
                      onClick={() => setEdit({ type: "category", row: c })}
                    >
                      <Photo src={c.image} />
                      <span>
                        {c.name}
                        <small>{c.description}</small>
                      </span>
                    </button>
                    <button
                      className="under"
                      onClick={() => {
                        switchTab("product");
                        setFilter(c.id);
                      }}
                    >
                      {countLabel(
                        products.filter((p) => p.categoryId === c.id).length,
                      )}
                    </button>
                    <div className="recordbtn">
                      {editButton({ type: "category", row: c })}
                      {removeButton("category", c)}
                    </div>
                  </div>
                ))}
              {tab === "lead" &&
                messages.map((l) => (
                  <div className="lead" key={l.id}>
                    <div>
                      <h3>{l.name}</h3>
                      <small>
                        {new Date(l.created).toLocaleString("uk-UA", {
                          timeZone: "Europe/Kyiv",
                        })}{" "}
                        · {l.done ? "Опрацьовано" : "Нова заявка"}
                      </small>
                      <a
                        className="under"
                        href={
                          l.contact.includes("@")
                            ? "mailto:" + l.contact
                            : "tel:" + l.contact.replace(/[^+0-9]/g, "")
                        }
                      >
                        {l.contact}
                      </a>
                      {l.product && <strong>{l.product}</strong>}
                      <p>{l.message}</p>
                    </div>
                    <div className="recordbtn">
                      <button
                        className="btn line"
                        disabled={busy}
                        onClick={() =>
                          saveOther({ action: "lead", id: l.id, done: !l.done })
                        }
                      >
                        {l.done ? <Undo2 size={17} /> : <Check size={17} />}
                        {l.done ? "Повернути" : "Опрацьовано"}
                      </button>
                      {removeButton("lead", l)}
                    </div>
                  </div>
                ))}
              {(isProduct
                ? !items.length
                : tab === "category"
                  ? !cats.length
                  : !messages.length) && (
                <div className="empty">
                  {q || filter
                    ? "Нічого не знайдено"
                    : tab === "lead"
                      ? "Заявок поки немає"
                      : tab === "category"
                        ? "Додайте першу категорію"
                        : categories.length
                          ? "Додайте перший товар"
                          : "Щоб додати товар, спочатку створіть категорію."}
                </div>
              )}
            </div>
          </>
        )}
      </main>
      {edit && (
        <Editor
          edit={edit}
          categories={categories}
          save={async (v) => {
            await save(v);
            setQ("");
            setFilter("");
          }}
          close={() => setEdit(null)}
        />
      )}
      {removal && (
        <Modal
          title="Підтвердити видалення"
          close={() => {
            if (!busy) {
              setRemoval(null);
              setError("");
            }
          }}
        >
          <h2>
            Видалити{" "}
            {removal.type === "product"
              ? "товар"
              : removal.type === "lead"
                ? "заявку"
                : "категорію"}
            ?
          </h2>
          <p>«{removal.row.name}» буде видалено без можливості відновлення.</p>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <div className="formbuttons">
            <button
              className="btn line"
              disabled={busy}
              onClick={() => {
                setRemoval(null);
                setError("");
              }}
            >
              Скасувати
            </button>
            <button
              className="btn red"
              disabled={busy}
              onClick={() =>
                saveOther({
                  action: "remove",
                  type: removal.type,
                  id: removal.row.id,
                  version: "version" in removal.row ? removal.row.version : 0,
                })
              }
            >
              Видалити
            </button>
          </div>
        </Modal>
      )}
      {notice && (
        <div className="notice" role="status">
          <Check size={18} />
          {notice}
        </div>
      )}
    </div>
  );
}
