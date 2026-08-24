"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createProduct } from "../../../lib/api";

const STORAGE_KEY = "stockpulse_auth_token";

export default function NewProductPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    sku: "",
    name: "",
    category: "Electronics",
    currentPrice: 99,
    stockLevel: 25,
    reorderThreshold: 10,
    demandVelocity: 1.2,
    status: "HEALTHY",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: name === "currentPrice" || name === "stockLevel" || name === "reorderThreshold" || name === "demandVelocity" ? Number(value) : value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError("");

    try {
      const token = localStorage.getItem(STORAGE_KEY);
      if (!token) {
        router.push("/login");
        return;
      }

      await createProduct(form, token);
      router.push("/dashboard");
    } catch (requestError) {
      setError(requestError.message || "Unable to create product.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900">
      <div className="mx-auto max-w-3xl rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <Link href="/dashboard" className="text-sm font-medium text-cyan-700">← Back</Link>
            <h1 className="mt-2 text-3xl font-bold text-slate-900">Add product</h1>
          </div>
        </div>

        {error ? <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div> : null}

        <form onSubmit={handleSubmit} className="grid gap-4 md:grid-cols-2">
          <label className="block md:col-span-2">
            <span className="mb-2 block text-sm font-medium text-slate-700">Product name</span>
            <input name="name" value={form.name} onChange={handleChange} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-slate-900" required />
          </label>

          <label className="block">
            <span className="mb-2 block text-sm font-medium text-slate-700">SKU</span>
            <input name="sku" value={form.sku} onChange={handleChange} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-slate-900" required />
          </label>

          <label className="block">
            <span className="mb-2 block text-sm font-medium text-slate-700">Category</span>
            <select name="category" value={form.category} onChange={handleChange} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-slate-900">
              <option>Electronics</option>
              <option>Home Goods</option>
              <option>Apparel</option>
              <option>Accessories</option>
            </select>
          </label>

          <label className="block">
            <span className="mb-2 block text-sm font-medium text-slate-700">Current price</span>
            <input type="number" step="0.01" name="currentPrice" value={form.currentPrice} onChange={handleChange} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-slate-900" required />
          </label>

          <label className="block">
            <span className="mb-2 block text-sm font-medium text-slate-700">Stock level</span>
            <input type="number" name="stockLevel" value={form.stockLevel} onChange={handleChange} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-slate-900" required />
          </label>

          <label className="block">
            <span className="mb-2 block text-sm font-medium text-slate-700">Reorder threshold</span>
            <input type="number" name="reorderThreshold" value={form.reorderThreshold} onChange={handleChange} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-slate-900" required />
          </label>

          <label className="block">
            <span className="mb-2 block text-sm font-medium text-slate-700">Demand velocity</span>
            <input type="number" step="0.1" name="demandVelocity" value={form.demandVelocity} onChange={handleChange} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-slate-900" required />
          </label>

          <label className="block">
            <span className="mb-2 block text-sm font-medium text-slate-700">Status</span>
            <select name="status" value={form.status} onChange={handleChange} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-slate-900">
              <option>HEALTHY</option>
              <option>LOW_STOCK</option>
              <option>DEMAND_SPIKE</option>
              <option>CRITICAL</option>
            </select>
          </label>

          <div className="md:col-span-2 flex justify-end gap-3 pt-2">
            <Link href="/dashboard" className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 font-medium text-slate-700">Cancel</Link>
            <button type="submit" disabled={loading} className="disabled:cursor-not-allowed disabled:opacity-60 rounded-xl bg-cyan-600 px-5 py-2.5 font-medium text-white hover:bg-cyan-500">
              {loading ? "Saving..." : "Create product"}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}
