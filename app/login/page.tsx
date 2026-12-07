"use client";
/** Demo sign-in (legacy #loginScreen, 2108-2125): any email and password are accepted. */
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { hydrate, login, setUi } from "@/lib/actions/core";
import { useApp } from "@/lib/store";

export default function LoginPage() {
  const router = useRouter();
  const hydrated = useApp((s) => s.hydrated);
  const email = useApp((s) => s.email);
  const [value, setValue] = useState("");

  useEffect(() => {
    hydrate();
  }, []);

  useEffect(() => {
    if (hydrated && email) router.replace("/overview");
  }, [hydrated, email, router]);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    login(value);
    // The welcome walkthrough opens shortly after each sign-in (v81).
    setUi({ walkthrough: "pending" });
    router.push("/overview");
  }

  return (
    <div id="loginScreen" className="login-screen">
      <div className="login-box">
        <h1>🌾 Agrofix</h1>
        <p>Agricultural commodity intelligence and synthetic markets (demo)</p>
        <p className="mt-[0.75rem] mr-0 mb-[1rem] ml-0 rounded-[8px] [border:1px_solid_var(--gold-accent,#a5733e)] bg-[rgba(35,107,66,0.12)] px-[0.85rem] py-[0.6rem] text-[13px] text-[color:var(--gold-accent,#a5733e)]">
          🔓 Demo mode — enter any email and password to sign in
        </p>
        <form onSubmit={onSubmit}>
          <div className="form-group">
            <label>Email</label>
            <input type="email" id="email" placeholder="trader@agro.com" required value={value} onChange={(e) => setValue(e.target.value)} />
          </div>
          <div className="form-group">
            <label>Password</label>
            <input type="password" id="password" placeholder="••••••••" required />
          </div>
          <button type="submit" className="login-btn">
            Sign In
          </button>
        </form>
      </div>
    </div>
  );
}
