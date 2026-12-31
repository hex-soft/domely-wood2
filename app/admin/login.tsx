"use client";
import { useState } from "react";
import { send, errorText } from "@/components/shared";
export default function Login() {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  return (
    <form
      className="editor"
      onSubmit={async (e) => {
        e.preventDefault();
        const password = new FormData(e.currentTarget).get("password");
        setBusy(true);
        try {
          await send("/api/session", { password });
          window.location.replace("/admin");
        } catch (err) {
          setError(errorText(err));
          setBusy(false);
        }
      }}
    >
      <label>
        Пароль
        <input
          type="password"
          autoComplete="current-password"
          name="password"
          required
          maxLength={256}
        />
      </label>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <button className="btn" disabled={busy}>
        {busy ? "Перевірка…" : "Увійти"}
      </button>
    </form>
  );
}
