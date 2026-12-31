"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { X, ImageIcon, Search } from "lucide-react";
import { availability } from "@/lib/catalog";

export function Logo() {
  return (
    <a className="brand" href="/" aria-label="domely-wood — головна">
      <svg
        viewBox="0 0 48 48"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M22 3C12 4 3 11 3 23c0 13 8 21 20 22 13 1 22-8 22-21C45 11 34 2 22 3Z" />
        <path d="M28 8C18 6 8 12 8 23c0 10 6 17 15 17 12 0 17-9 17-16 0-5-2-9-5-12L24 24" />
        <path d="M29 14C23 10 13 14 13 23c0 7 5 12 11 12 8 0 13-7 10-16M25 18c-4-1-7 1-7 6s6 8 10 4c1-1 2-3 1-5" />
      </svg>
      domely-wood
    </a>
  );
}
export function Photo({
  src,
  alt = "",
  className = "",
}: {
  src?: string;
  alt?: string;
  className?: string;
}) {
  return src ? (
    <img src={src} alt={alt} className={className} />
  ) : (
    <span className={"noimg " + className}>
      <ImageIcon size={36} strokeWidth={1.4} />
    </span>
  );
}
export function Status({ name }: { name: string }) {
  return <span className={"stock s" + availability.indexOf(name)}>{name}</span>;
}
export function SearchBox({
  value,
  update,
  placeholder = "Пошук за назвою або артикулом",
  submit,
  onFocus,
}: {
  value: string;
  update: (s: string) => void;
  placeholder?: string;
  submit?: () => void;
  onFocus?: () => void;
}) {
  return (
    <form
      role="search"
      className="search"
      onSubmit={(e) => {
        e.preventDefault();
        submit?.();
      }}
    >
      <button type="submit" className="icon" aria-label="Шукати">
        <Search size={20} />
      </button>
      <input
        value={value}
        aria-label={placeholder}
        placeholder={placeholder}
        onChange={(e) => update(e.target.value)}
        onFocus={onFocus}
      />
      {value && (
        <button
          type="button"
          className="icon"
          aria-label="Очистити пошук"
          onClick={() => update("")}
        >
          <X size={17} />
        </button>
      )}
    </form>
  );
}
export function Modal({
  title,
  close,
  children,
  wide = false,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      className={wide ? "wide" : ""}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="dialogbody">
        <button
          type="button"
          className="icon close"
          onClick={close}
          aria-label="Закрити"
        >
          <X />
        </button>
        {children}
      </div>
    </dialog>
  );
}
export async function send<T = unknown>(
  path: string,
  body: unknown,
): Promise<T> {
  const isFile = body instanceof Blob;
  const res = await fetch(path, {
    method: "POST",
    headers: {
      "X-Domely-Request": "1",
      "Content-Type": isFile ? "image/webp" : "application/json",
    },
    body: isFile ? body : JSON.stringify(body),
  });
  const data = (await res.json().catch(() => null)) as
    (T & { error?: string }) | null;
  if (!data || !res.ok)
    throw Error(
      data?.error ||
        "Не вдалося зберегти. Перевірте з’єднання та спробуйте ще раз.",
    );
  return data;
}
export const errorText = (e: unknown) =>
  e instanceof TypeError
    ? "Немає зв’язку із сервером. Спробуйте ще раз."
    : e instanceof Error
      ? e.message
      : "Сталася помилка.";
