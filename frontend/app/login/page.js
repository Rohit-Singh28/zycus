"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { loginUser } from "../../lib/api";

const STORAGE_KEY = "stockpulse_auth_token";
const USER_KEY = "stockpulse_auth_user";

export default function LoginPage() {
  const router = useRouter();
  const [form, setForm] = useState({ email: "alice@test.com", password: "Password123!" });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError("");

    try {
      const response = await loginUser(form);
      const token = response?.data?.token;
      const user = response?.data?.user;

      if (!token) {
        throw new Error("Login succeeded but no token was returned.");
      }

      localStorage.setItem(STORAGE_KEY, token);
      if (user) {
        localStorage.setItem(USER_KEY, JSON.stringify(user));
      }
      router.push("/dashboard");
      router.refresh();
    } catch (requestError) {
      setError(requestError.message || "Unable to login right now.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-slate-100 px-4 py-10 text-slate-900">
      <div className="mx-auto max-w-5xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl shadow-cyan-200/50">
        <div className="grid md:grid-cols-2">
          <section className="border-b border-slate-200 bg-gradient-to-br from-cyan-50 via-white to-sky-50 p-8 md:border-b-0 md:border-r">
            <div className="mb-8 inline-flex rounded-full border border-cyan-200 bg-cyan-100 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-cyan-700">
              StockPulse
            </div>
            <h1 className="text-4xl font-bold tracking-tight text-slate-900">Merchandising command center</h1>
            <p className="mt-5 max-w-md text-sm leading-7 text-slate-600">
              Observe demand signals, trigger recommendations, reason about risk, and finalize approval decisions in one place.
            </p>

            <div className="mt-10 space-y-4">
              {[
                "OBSERVE inventory and demand shifts",
                "TRIGGER pricing and reorder logic",
                "REASON with confidence and signal context",
                "APPROVE final business actions",
              ].map((label) => (
                <div key={label} className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3 text-sm text-slate-700 shadow-sm">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-cyan-100 text-cyan-700">✓</span>
                  {label}
                </div>
              ))}
            </div>
          </section>

          <section className="p-8 md:p-10">
            <div className="mb-8 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">Welcome back</p>
                <h2 className="mt-2 text-3xl font-semibold text-slate-900">Login</h2>
              </div>
              <div className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
                Secure session
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              <label className="block">
                <span className="mb-2 block text-sm text-slate-700">Email</span>
                <input
                  name="email"
                  type="email"
                  value={form.email}
                  onChange={handleChange}
                  className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none transition focus:border-cyan-500"
                  placeholder="merch@example.com"
                  required
                />
              </label>

              <label className="block">
                <span className="mb-2 block text-sm text-slate-700">Password</span>
                <input
                  name="password"
                  type="password"
                  value={form.password}
                  onChange={handleChange}
                  className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none transition focus:border-cyan-500"
                  placeholder="••••••••"
                  required
                />
              </label>

              {error ? (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div>
              ) : null}

              <button
                type="submit"
                disabled={loading}
                className="disabled:cursor-not-allowed disabled:opacity-60 flex w-full items-center justify-center rounded-xl bg-cyan-600 px-4 py-3 font-semibold text-white transition hover:bg-cyan-500"
              >
                {loading ? "Signing in..." : "Login"}
              </button>
            </form>

            <p className="mt-6 text-center text-sm text-slate-600">
              Need an account?{" "}
              <Link href="/register" className="font-semibold text-cyan-700 hover:text-cyan-600">
                Register here
              </Link>
            </p>
          </section>
        </div>
      </div>
    </main>
  );
}
