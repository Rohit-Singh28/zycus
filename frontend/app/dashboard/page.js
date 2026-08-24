"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  acceptPricingSuggestion,
  acceptReorderSuggestion,
  fetchCurrentUser,
  listProducts,
  logoutUser,
  rejectPricingSuggestion,
  rejectReorderSuggestion,
  simulateSale,
  updateProductStock,
} from "../../lib/api";

const STORAGE_KEY = "stockpulse_auth_token";
const USER_KEY = "stockpulse_auth_user";
const PAGE_SIZE = 6;

const TRIGGER_BADGE_STYLE = {
  INVENTORY_LOW: "bg-amber-50 text-amber-700 border border-amber-200",
  DEMAND_SPIKE: "bg-violet-50 text-violet-700 border border-violet-200",
  MANUAL: "bg-cyan-50 text-cyan-700 border border-cyan-200",
  default: "bg-slate-100 text-slate-600 border border-slate-200",
};

function formatCurrency(value) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
  }).format(Number(value || 0));
}

function getStatusTone(status) {
  const tones = {
    HEALTHY: "bg-emerald-50 text-emerald-700 border border-emerald-200",
    LOW_STOCK: "bg-amber-50 text-amber-700 border border-amber-200",
    DEMAND_SPIKE: "bg-violet-50 text-violet-700 border border-violet-200",
    CRITICAL: "bg-rose-50 text-rose-700 border border-rose-200",
  };
  return tones[status] || "bg-slate-100 text-slate-600 border border-slate-200";
}

function normalizeSuggestions(product) {
  const pricing = Array.isArray(product?.pricingSuggestions) ? product.pricingSuggestions : [];
  const reorder = Array.isArray(product?.reorderSuggestions) ? product.reorderSuggestions : [];

  return {
    pricing: pricing.filter((item) => item?.status === "PENDING").map((item) => ({
      ...item,
      triggerReason: item.triggerReason || item.trigger || "MANUAL",
      kind: "pricing",
    })),
    reorder: reorder.filter((item) => item?.status === "PENDING").map((item) => ({
      ...item,
      triggerReason: item.triggerReason || item.trigger || "MANUAL",
      kind: "reorder",
    })),
  };
}

export default function DashboardPage() {
  const router = useRouter();
  const [token, setToken] = useState("");
  const [user, setUser] = useState(null);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionState, setActionState] = useState({});
  const [currentPage, setCurrentPage] = useState(1);

  const derivePending = useMemo(() => {
    return products.flatMap((product) => {
      const { pricing, reorder } = normalizeSuggestions(product);
      return [
        ...pricing.map((suggestion) => ({ ...suggestion, productId: product.id, productName: product.name })),
        ...reorder.map((suggestion) => ({ ...suggestion, productId: product.id, productName: product.name })),
      ];
    });
  }, [products]);

  const pageCount = Math.max(1, Math.ceil(products.length / PAGE_SIZE));
  const visibleProducts = products.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const fetchDashboard = async () => {
    const currentToken = typeof window !== "undefined" ? localStorage.getItem(STORAGE_KEY) : "";
    if (!currentToken) {
      router.push("/login");
      return;
    }

    setToken(currentToken);

    try {
      const [userResponse, productsResponse] = await Promise.all([
        fetchCurrentUser(currentToken),
        listProducts(currentToken),
      ]);

      const nextUser = userResponse?.data || null;
      const productList = Array.isArray(productsResponse?.data) ? productsResponse.data : [];

      setUser(nextUser);
      setProducts(productList);
      setCurrentPage((page) => Math.min(page, Math.max(1, Math.ceil(productList.length / PAGE_SIZE))));
      setError("");
    } catch (requestError) {
      setError(requestError.message || "Unable to load dashboard data.");
      if (requestError.message?.includes("Authentication") || requestError.message?.includes("token")) {
        localStorage.removeItem(STORAGE_KEY);
        localStorage.removeItem(USER_KEY);
        router.push("/login");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const initialLoad = setTimeout(() => fetchDashboard(), 0);
    const interval = setInterval(() => {
      fetchDashboard();
    }, 4000);

    return () => {
      clearTimeout(initialLoad);
      clearInterval(interval);
    };
  // The polling callback reads current browser auth state on each invocation.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router]);

  const handleLogout = async () => {
    try {
      if (token) {
        await logoutUser(token);
      }
    } finally {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(USER_KEY);
      router.push("/login");
    }
  };

  const handleApproval = async (suggestion, action) => {
    if (!token || !suggestion?.id) return;
    const key = `${suggestion.kind}:${suggestion.id}`;

    setActionState((current) => ({ ...current, [key]: "processing" }));

    try {
      if (suggestion.kind === "pricing") {
        const result = action === "accept"
          ? await acceptPricingSuggestion(suggestion.id, token)
          : await rejectPricingSuggestion(suggestion.id, token);

        if (result?.success) {
          setProducts((currentProducts) =>
            currentProducts.map((product) => {
              if (product.id !== suggestion.productId) return product;
              const nextStatus = result.data?.product?.status || product.status;
              return { ...product, status: nextStatus, currentPrice: result.data?.product?.currentPrice || product.currentPrice };
            }),
          );
        }
      }

      if (suggestion.kind === "reorder") {
        const result = action === "accept"
          ? await acceptReorderSuggestion(suggestion.id, token)
          : await rejectReorderSuggestion(suggestion.id, token);

        if (result?.success) {
          setProducts((currentProducts) =>
            currentProducts.map((product) => {
              if (product.id !== suggestion.productId) return product;
              const nextProduct = result.data?.product || product;
              return { ...product, ...nextProduct };
            }),
          );
        }
      }

      await fetchDashboard();
    } catch (requestError) {
      setError(requestError.message || "Unable to process approval.");
    } finally {
      setActionState((current) => ({ ...current, [key]: "idle" }));
    }
  };

  const handleStockUpdate = async (productId, adjustment) => {
    if (!token) return;

    try {
      await updateProductStock(productId, adjustment, "manual adjustment", token);
      await fetchDashboard();
    } catch (requestError) {
      setError(requestError.message || "Unable to update stock.");
    }
  };

  const handleSimulatedSale = async (productId, quantity) => {
    if (!token) return;

    try {
      await simulateSale(productId, quantity, token);
      await fetchDashboard();
    } catch (requestError) {
      setError(requestError.message || "Unable to simulate sale.");
    }
  };

  if (loading) {
    return (
      <main className="min-h-screen bg-slate-100 p-8 text-slate-900">
        <div className="mx-auto max-w-6xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="animate-pulse space-y-4">
            <div className="h-8 w-48 rounded bg-slate-200" />
            <div className="h-4 w-80 rounded bg-slate-200" />
            <div className="h-64 rounded bg-slate-100" />
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-100 px-4 py-6 text-slate-900">
      <div className="mx-auto max-w-7xl space-y-6">
        <header className="rounded-3xl border border-cyan-100 bg-gradient-to-br from-white via-white to-cyan-50 p-6 shadow-sm shadow-cyan-100/50">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-cyan-700">StockPulse</p>
              <h1 className="mt-2 text-3xl font-bold text-slate-900">Merchandising Console</h1>
            </div>

            <div className="flex items-center gap-3">
              <Link href="/dashboard/new" className="rounded-xl bg-cyan-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-cyan-500">
                + Add product
              </Link>
              <div className="rounded-full border border-slate-200 bg-slate-100 px-3 py-1 text-sm text-slate-700">
                {user?.email || "Merchandiser"}
              </div>
              <button
                onClick={handleLogout}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 font-medium text-slate-700 transition hover:border-rose-300 hover:text-rose-600"
              >
                Logout
              </button>
            </div>
          </div>
        </header>

        {error ? (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>
        ) : null}

        <section className="grid gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Products in catalog</p>
            <p className="mt-3 text-3xl font-bold text-slate-900">{products.length}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Pending reviews</p>
            <p className="mt-3 text-3xl font-bold text-slate-900">{derivePending.length}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Current view</p>
            <p className="mt-3 text-lg font-semibold text-cyan-700">{visibleProducts.length} of {products.length} products</p>
          </div>
        </section>

        <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-xl font-semibold text-slate-900">Pending human approvals</h2>
            <div className="rounded-full border border-cyan-200 bg-cyan-50 px-3 py-1 text-xs font-medium text-cyan-700">
              Auto polling every 4s
            </div>
          </div>

          {derivePending.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-sm text-slate-500">
              No pending reviews. System is stable.
            </div>
          ) : (
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {derivePending.map((suggestion) => (
                <div key={`${suggestion.kind}-${suggestion.id}`} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900">{suggestion.productName}</span>
                    <span className={`rounded-full px-2 py-1 text-[10px] font-semibold uppercase ${TRIGGER_BADGE_STYLE[suggestion.triggerReason] || TRIGGER_BADGE_STYLE.default}`}>
                      {suggestion.triggerReason}
                    </span>
                  </div>

                  <div className="space-y-2 text-sm text-slate-600">
                    <p>
                      <span className="text-slate-500">Type:</span> {suggestion.kind === "pricing" ? "Pricing" : "Reorder"}
                    </p>
                    <p>
                      <span className="text-slate-500">Confidence:</span> {Number(suggestion.confidence || 0).toFixed(2)}
                    </p>
                    <p>
                      <span className="text-slate-500">Reason:</span> {suggestion.reasoning || "No rationale provided."}
                    </p>
                    {suggestion.kind === "pricing" ? (
                      <p>
                        <span className="text-slate-500">Price:</span> {formatCurrency(suggestion.recommendedPrice)}
                      </p>
                    ) : (
                      <p>
                        <span className="text-slate-500">Qty:</span> {suggestion.recommendedQuantity}
                      </p>
                    )}
                  </div>

                  <div className="mt-4 flex gap-2">
                    <button
                      disabled={actionState[`${suggestion.kind}:${suggestion.id}`] === "processing"}
                      onClick={() => handleApproval(suggestion, "accept")}
                      className="disabled:cursor-not-allowed disabled:opacity-60 flex-1 rounded-xl bg-emerald-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-emerald-500"
                    >
                      {actionState[`${suggestion.kind}:${suggestion.id}`] === "processing" ? "Processing..." : "Accept"}
                    </button>
                    <button
                      disabled={actionState[`${suggestion.kind}:${suggestion.id}`] === "processing"}
                      onClick={() => handleApproval(suggestion, "reject")}
                      className="disabled:cursor-not-allowed disabled:opacity-60 flex-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-700 transition hover:bg-rose-100"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 px-5 py-4">
            <h2 className="text-xl font-semibold text-slate-900">Product list</h2>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-slate-700">
                <tr>
                  <th className="px-4 py-3 font-medium">SKU</th>
                  <th className="px-4 py-3 font-medium">Category</th>
                  <th className="px-4 py-3 font-medium">Price</th>
                  <th className="px-4 py-3 font-medium">Stock</th>
                  <th className="px-4 py-3 font-medium">Threshold</th>
                  <th className="px-4 py-3 font-medium">Demand</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-slate-700">
                {visibleProducts.map((product) => {
                  const pricing = normalizeSuggestions(product).pricing;
                  const reorder = normalizeSuggestions(product).reorder;
                  return (
                    <tr key={product.id} className="align-top transition-colors hover:bg-cyan-50/40">
                      <td className="px-4 py-4">
                        <div className="font-medium text-slate-900">{product.sku}</div>
                        <div className="mt-1 text-xs text-slate-500">{product.name}</div>
                      </td>
                      <td className="px-4 py-4">{product.category}</td>
                      <td className="px-4 py-4">{formatCurrency(product.currentPrice)}</td>
                      <td className="px-4 py-4">{product.stockLevel}</td>
                      <td className="px-4 py-4">{product.reorderThreshold}</td>
                      <td className="px-4 py-4">{Number(product.demandVelocity || 0).toFixed(2)}</td>
                      <td className="px-4 py-4">
                        <span className={`inline-flex rounded-full px-2 py-1 text-xs font-semibold ${getStatusTone(product.status)}`}>
                          {product.status}
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex flex-col gap-2">
                          <div className="flex gap-2">
                            <Link
                              href={`/dashboard/${product.id}`}
                              className="rounded-lg bg-cyan-600 px-2 py-1.5 text-xs font-medium text-white hover:bg-cyan-500"
                            >
                              Open
                            </Link>
                            <button
                              onClick={() => handleStockUpdate(product.id, 5)}
                              className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-medium text-slate-700 hover:border-cyan-400 hover:text-cyan-700"
                            >
                              +5 stock
                            </button>
                            <button
                              onClick={() => handleSimulatedSale(product.id, 1)}
                              className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-medium text-slate-700 hover:border-violet-400 hover:text-violet-700"
                            >
                              Simulate Sale
                            </button>
                          </div>
                          <div className="flex gap-2 text-[10px] text-slate-600">
                            {pricing.length > 0 ? <span className="rounded-full bg-amber-50 px-2 py-1 text-amber-700">{pricing.length} pricing</span> : null}
                            {reorder.length > 0 ? <span className="rounded-full bg-violet-50 px-2 py-1 text-violet-700">{reorder.length} reorder</span> : null}
                          </div>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex flex-col gap-3 border-t border-slate-200 bg-slate-50 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-slate-500">{products.length ? `Showing ${(currentPage - 1) * PAGE_SIZE + 1}-${Math.min(currentPage * PAGE_SIZE, products.length)} of ${products.length}` : "No products"}</p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={currentPage === 1}
                onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
                className="disabled:cursor-not-allowed disabled:opacity-40 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:border-cyan-400"
              >
                Previous
              </button>
              <span className="min-w-20 text-center text-sm font-medium text-slate-700">Page {currentPage} / {pageCount}</span>
              <button
                type="button"
                disabled={currentPage === pageCount}
                onClick={() => setCurrentPage((page) => Math.min(pageCount, page + 1))}
                className="disabled:cursor-not-allowed disabled:opacity-40 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:border-cyan-400"
              >
                Next
              </button>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
