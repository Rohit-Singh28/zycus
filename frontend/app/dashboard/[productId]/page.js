"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  fetchCurrentUser,
  generateAIPricing,
  generateAIReorder,
  getProductById,
  logoutUser,
  simulateSale,
  updateProductStock,
} from "../../../lib/api";

const STORAGE_KEY = "stockpulse_auth_token";

function formatCurrency(value) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2 }).format(Number(value || 0));
}

function getStatusTone(status) {
  const tones = {
    HEALTHY: "bg-emerald-100 text-emerald-700 border border-emerald-200",
    LOW_STOCK: "bg-amber-100 text-amber-700 border border-amber-200",
    DEMAND_SPIKE: "bg-violet-100 text-violet-700 border border-violet-200",
    CRITICAL: "bg-rose-100 text-rose-700 border border-rose-200",
  };
  return tones[status] || "bg-slate-100 text-slate-700 border border-slate-200";
}

function Sparkline({ values }) {
  const safeValues = Array.isArray(values) && values.length ? values : [0, 1, 2, 3, 2, 4, 3];
  const width = 280;
  const height = 80;
  const min = Math.min(...safeValues);
  const max = Math.max(...safeValues);
  const step = safeValues.length > 1 ? width / (safeValues.length - 1) : width;

  const points = safeValues.map((value, index) => {
    const x = index * step;
    const y = height - ((value - min) / (max - min || 1)) * (height - 12) - 6;
    return `${x},${y}`;
  }).join(" ");

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="h-20 w-full overflow-visible">
      <defs>
        <linearGradient id="sparkline-fill" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#22c55e" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#22c55e" stopOpacity="0.04" />
        </linearGradient>
      </defs>
      <polyline fill="none" stroke="#0ea5e9" strokeWidth="3" points={points} strokeLinejoin="round" strokeLinecap="round" />
      <polyline fill="url(#sparkline-fill)" stroke="none" points={`${points} ${width},${height} 0,${height}`} />
    </svg>
  );
}

export default function ProductDetailPage() {
  const router = useRouter();
  const params = useParams();
  const productId = params?.productId;

  const [token, setToken] = useState("");
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [stockAdjustment, setStockAdjustment] = useState(5);
  const [saleQty, setSaleQty] = useState(1);
  const [priceAdvice, setPriceAdvice] = useState(null);
  const [reorderAdvice, setReorderAdvice] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);

  const chartValues = useMemo(() => {
    if (!product) return [2, 4, 3, 6, 4, 7, 6];
    const base = Number(product.stockLevel || 0);
    const demand = Number(product.demandVelocity || 1);
    return Array.from({ length: 7 }, (_, index) => Math.max(0, base - index + Math.round(demand * (index + 1) / 2)));
  }, [product]);

  const fetchProduct = async () => {
    const currentToken = typeof window !== "undefined" ? localStorage.getItem(STORAGE_KEY) : "";
    if (!currentToken) {
      router.push("/login");
      return;
    }

    setToken(currentToken);

    try {
      const [productResponse, userResponse] = await Promise.all([
        getProductById(productId, currentToken),
        fetchCurrentUser(currentToken),
      ]);

      setProduct(productResponse?.data || null);
      setError("");
      if (userResponse?.data) {
        // no-op to ensure auth is valid
      }
    } catch (requestError) {
      setError(requestError.message || "Unable to load product details.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!productId) return;
    const initialLoad = setTimeout(() => fetchProduct(), 0);
    return () => clearTimeout(initialLoad);
  // The loader reads the current browser token each time it runs.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productId, router]);

  const handleStockUpdate = async () => {
    if (!productId || !token) return;
    try {
      await updateProductStock(productId, Number(stockAdjustment), "manual adjustment", token);
      await fetchProduct();
    } catch (requestError) {
      setError(requestError.message || "Unable to update stock.");
    }
  };

  const handleSale = async () => {
    if (!productId || !token) return;
    try {
      await simulateSale(productId, Number(saleQty), token);
      await fetchProduct();
    } catch (requestError) {
      setError(requestError.message || "Unable to simulate sale.");
    }
  };

  const handleAIRecommendations = async () => {
    if (!product || !token) return;
    setAiLoading(true);
    setError("");
    const requestId = crypto.randomUUID();

    try {
      const [pricingResponse, reorderResponse] = await Promise.all([
        generateAIPricing(product, product.stockLevel <= product.reorderThreshold ? "INVENTORY_LOW" : "DEMAND_SPIKE", token, requestId),
        generateAIReorder(product, product.stockLevel <= product.reorderThreshold ? "INVENTORY_LOW" : "DEMAND_SPIKE", token, requestId),
      ]);

      setPriceAdvice(pricingResponse?.data || null);
      setReorderAdvice(reorderResponse?.data || null);
    } catch (requestError) {
      setError(requestError.message || "Unable to generate AI recommendations.");
    } finally {
      setAiLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      if (token) {
        await logoutUser(token);
      }
    } finally {
      localStorage.removeItem(STORAGE_KEY);
      router.push("/login");
    }
  };

  if (loading) {
    return (
      <main className="min-h-screen bg-slate-100 p-8 text-slate-900">
        <div className="mx-auto max-w-5xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="animate-pulse space-y-4">
            <div className="h-8 w-48 rounded bg-slate-200" />
            <div className="h-64 rounded bg-slate-100" />
          </div>
        </div>
      </main>
    );
  }

  if (!product) {
    return (
      <main className="min-h-screen bg-slate-100 p-8 text-slate-900">
        <div className="mx-auto max-w-4xl rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <p className="text-xl font-semibold">Product not found.</p>
          <Link href="/dashboard" className="mt-4 inline-block rounded-xl bg-cyan-600 px-4 py-2 font-medium text-white">
            Back to dashboard
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-100 px-4 py-6 text-slate-900">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <Link href="/dashboard" className="text-sm font-medium text-cyan-700">← Back to dashboard</Link>
              <h1 className="mt-2 text-3xl font-bold text-slate-900">{product.name}</h1>
              <p className="text-sm text-slate-500">{product.sku} · {product.category}</p>
            </div>

            <div className="flex items-center gap-3">
              <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${getStatusTone(product.status)}`}>{product.status}</span>
              <button onClick={handleLogout} className="rounded-xl border border-slate-300 bg-slate-100 px-4 py-2 text-sm font-medium text-slate-700 hover:border-slate-400">
                Logout
              </button>
            </div>
          </div>
        </header>

        {error ? (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>
        ) : null}

        <section className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
          <div className="space-y-6">
            <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-lg font-semibold text-slate-900">Demand signal</h2>
                <span className="rounded-full bg-sky-100 px-2 py-1 text-xs font-medium text-sky-700">Live</span>
              </div>
              <Sparkline values={chartValues} />
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                <div className="rounded-2xl bg-slate-50 p-3">
                  <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Current price</p>
                  <p className="mt-2 text-xl font-bold text-slate-900">{formatCurrency(product.currentPrice)}</p>
                </div>
                <div className="rounded-2xl bg-slate-50 p-3">
                  <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Stock level</p>
                  <p className="mt-2 text-xl font-bold text-slate-900">{product.stockLevel}</p>
                </div>
                <div className="rounded-2xl bg-slate-50 p-3">
                  <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Demand velocity</p>
                  <p className="mt-2 text-xl font-bold text-slate-900">{Number(product.demandVelocity || 0).toFixed(2)}</p>
                </div>
              </div>
            </div>

            <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-lg font-semibold text-slate-900">Inventory actions</h2>
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                <div className="rounded-2xl bg-slate-50 p-4">
                  <label className="mb-2 block text-sm font-medium text-slate-700">Stock adjustment</label>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      value={stockAdjustment}
                      onChange={(event) => setStockAdjustment(Number(event.target.value))}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900"
                    />
                    <button onClick={handleStockUpdate} className="rounded-xl bg-cyan-600 px-4 py-2 font-medium text-white hover:bg-cyan-500">
                      Update
                    </button>
                  </div>
                </div>

                <div className="rounded-2xl bg-slate-50 p-4">
                  <label className="mb-2 block text-sm font-medium text-slate-700">Simulated sale</label>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min="1"
                      value={saleQty}
                      onChange={(event) => setSaleQty(Number(event.target.value))}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900"
                    />
                    <button onClick={handleSale} className="rounded-xl bg-violet-600 px-4 py-2 font-medium text-white hover:bg-violet-500">
                      Sell
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <aside className="space-y-6">
            <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-lg font-semibold text-slate-900">Product information</h2>
              <dl className="mt-4 space-y-3 text-sm text-slate-600">
                <div className="flex justify-between gap-3 border-b border-slate-100 pb-2"><dt>SKU</dt><dd className="font-medium text-slate-900">{product.sku}</dd></div>
                <div className="flex justify-between gap-3 border-b border-slate-100 pb-2"><dt>Category</dt><dd className="font-medium text-slate-900">{product.category}</dd></div>
                <div className="flex justify-between gap-3 border-b border-slate-100 pb-2"><dt>Current price</dt><dd className="font-medium text-slate-900">{formatCurrency(product.currentPrice)}</dd></div>
                <div className="flex justify-between gap-3 border-b border-slate-100 pb-2"><dt>Reorder threshold</dt><dd className="font-medium text-slate-900">{product.reorderThreshold}</dd></div>
                <div className="flex justify-between gap-3 border-b border-slate-100 pb-2"><dt>Demand velocity</dt><dd className="font-medium text-slate-900">{Number(product.demandVelocity || 0).toFixed(2)}</dd></div>
                <div className="flex justify-between gap-3"><dt>Status</dt><dd><span className={`inline-flex rounded-full px-2 py-1 text-xs font-semibold ${getStatusTone(product.status)}`}>{product.status}</span></dd></div>
              </dl>
            </div>

            <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold text-slate-900">AI recommendations</h2>
                <button
                  onClick={handleAIRecommendations}
                  disabled={aiLoading}
                  className="disabled:cursor-not-allowed disabled:opacity-60 rounded-xl bg-cyan-600 px-3 py-2 text-sm font-medium text-white hover:bg-cyan-500"
                >
                  {aiLoading ? "Generating..." : "Generate"}
                </button>
              </div>

              <div className="mt-4 space-y-4">
                <div className="rounded-2xl bg-slate-50 p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">Pricing insight</p>
                  {priceAdvice ? (
                    <div className="mt-3 space-y-2 text-sm text-slate-700">
                      <p><span className="font-semibold">Recommended:</span> {formatCurrency(priceAdvice.data?.recommendedPrice ?? priceAdvice.recommendedPrice)}</p>
                      <p><span className="font-semibold">Direction:</span> {priceAdvice.data?.direction ?? priceAdvice.direction}</p>
                      <p><span className="font-semibold">Confidence:</span> {Number(priceAdvice.data?.confidence ?? (priceAdvice.confidence || 0)).toFixed(2)}</p>
                      <p><span className="font-semibold">Reason:</span> {priceAdvice.data?.reasoning ?? priceAdvice.reasoning}</p>
                    </div>
                  ) : (
                    <p className="mt-3 text-sm text-slate-500">No AI pricing recommendation yet.</p>
                  )}
                </div>

                <div className="rounded-2xl bg-slate-50 p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">Reorder insight</p>
                  {reorderAdvice ? (
                    <div className="mt-3 space-y-2 text-sm text-slate-700">
                      <p><span className="font-semibold">Recommended qty:</span> {reorderAdvice.data?.recommendedQuantity ?? reorderAdvice.recommendedQuantity}</p>
                      <p><span className="font-semibold">Confidence:</span> {Number(reorderAdvice.data?.confidence ?? (reorderAdvice.confidence || 0)).toFixed(2)}</p>
                      <p><span className="font-semibold">Reason:</span> {reorderAdvice.data?.reasoning ?? reorderAdvice.reasoning}</p>
                    </div>
                  ) : (
                    <p className="mt-3 text-sm text-slate-500">No AI reorder recommendation yet.</p>
                  )}
                </div>
              </div>
            </div>
          </aside>
        </section>
      </div>
    </main>
  );
}
