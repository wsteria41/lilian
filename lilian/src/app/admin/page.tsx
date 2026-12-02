"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";

import { API } from "../lib/api";

interface Variant {
  id: number;
  size: string;
  color: string;
  stock: number;
}
interface Img {
  id: number;
  image_url: string;
}
interface Info {
  name: string;
  description: string;
  price: string;
  category: string;
}
interface Product {
  id: number;
  name: string;
  price: string;
  category: string;
  images?: { image_url: string }[];
}

interface Order {
  id: number;
  user_id: number;
  total_price: string;
  status: string;
  created_at: string;
  user_name: string;
  payment_method: string;
  payment_status: string;
  address: string | null;
  phone: string | null;
  note: string | null;
}

const SIZE_PRESETS: Record<string, string[]> = {
  clothes: ["XS", "S", "M", "L", "XL", "XXL", "XXXL", "Free size"],
  shoes: ["35", "36", "37", "38", "39", "40", "41", "42"],
  jewelry: ["Free size"],
};

const CATEGORY_FILTERS = [
  ["all", "Бүгд"],
  ["clothes", "Хувцас"],
  ["shoes", "Гутал"],
  ["jewelry", "Зүүлт"],
];

const STATUSES = [
  { value: "pending", label: "Хүлээгдэж байна" },
  { value: "preparing", label: "Бэлдэж байна" },
  { value: "shipping", label: "Хүргэж байна" },
  { value: "delivered", label: "Хүргэгдсэн" },
  { value: "cancelled", label: "Цуцлагдсан" },
];

const PAGE_SIZE = 8;

const infoFrom = (d: any): Info => ({
  name: d.name || "",
  description: d.description || "",
  price: String(Number(d.price) || ""),
  category: d.category || "clothes",
});

export default function AdminPage() {
  const router = useRouter();
  const [tab, setTab] = useState<"products" | "orders">("products");
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({
    name: "",
    description: "",
    price: "",
    category: "clothes",
  });
  const [editing, setEditing] = useState<number | null>(null);
  const [detail, setDetail] = useState<{
    variants: Variant[];
    images: Img[];
    info: Info;
  } | null>(null);
  const [vForm, setVForm] = useState<{
    sizes: string[];
    color: string;
    stock: string;
  }>({ sizes: [], color: "", stock: "" });
  const [uploading, setUploading] = useState(false);

  // Жагсаалтын хайлт, шүүлтүүр
  const [q, setQ] = useState("");
  const [catFilter, setCatFilter] = useState("all");
  const [limit, setLimit] = useState(PAGE_SIZE);

  const token = () => localStorage.getItem("token") || "";
  const authHeaders = () => ({
    "Content-Type": "application/json",
    Authorization: `Bearer ${token()}`,
  });

  const flash = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(""), 2000);
  };

  const loadProducts = useCallback(async () => {
    const res = await fetch(`${API}/products`);
    const data = await res.json();
    setProducts(Array.isArray(data) ? data : []);
  }, []);

  const loadOrders = useCallback(async () => {
    const res = await fetch(`${API}/orders`, { headers: authHeaders() });
    const data = await res.json();
    setOrders(Array.isArray(data) ? data : []);
  }, []);

  useEffect(() => {
    try {
      const user = JSON.parse(localStorage.getItem("user") || "null");
      if (!user || user.role !== "admin") {
        router.push("/account");
        return;
      }
    } catch {
      router.push("/auth");
      return;
    }
    setReady(true);
    loadProducts();
    loadOrders();
  }, [router, loadProducts, loadOrders]);

  const createProduct = async () => {
    if (creating) return;
    setError("");
    if (!form.name.trim() || !form.price) {
      setError("Нэр болон үнийг оруулна уу");
      return;
    }
    setCreating(true);
    try {
      const res = await fetch(`${API}/products`, {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ ...form, price: Number(form.price) }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Алдаа гарлаа");
        return;
      }
      setForm({ name: "", description: "", price: "", category: "clothes" });
      loadProducts();
    } finally {
      setCreating(false);
    }
  };

  const deleteProduct = async (id: number) => {
    if (!confirm("Энэ бүтээгдэхүүнийг устгах уу?")) return;
    const res = await fetch(`${API}/products/${id}`, {
      method: "DELETE",
      headers: authHeaders(),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error || "Устгаж чадсангүй");
      return;
    }
    if (editing === id) {
      setEditing(null);
      setDetail(null);
    }
    loadProducts();
  };

  const updateStatus = async (id: number, status: string) => {
    const res = await fetch(`${API}/orders/${id}/status`, {
      method: "PUT",
      headers: authHeaders(),
      body: JSON.stringify({ status }),
    });
    if (res.ok) loadOrders();
  };

  const togglePaid = async (o: Order) => {
    const next = o.payment_status === "paid" ? "unpaid" : "paid";
    const res = await fetch(`${API}/orders/${o.id}/payment`, {
      method: "PUT",
      headers: authHeaders(),
      body: JSON.stringify({ payment_status: next }),
    });
    if (res.ok) loadOrders();
  };

  const openEdit = async (id: number) => {
    if (editing === id) {
      setEditing(null);
      setDetail(null);
      return;
    }
    setEditing(id);
    setError("");
    setVForm({ sizes: [], color: "", stock: "" });
    try {
      const res = await fetch(`${API}/products/${id}`);
      if (!res.ok) throw new Error("Мэдээлэл татаж чадсангүй");
      const d = await res.json();
      setDetail({
        variants: d.variants || [],
        images: d.images || [],
        info: infoFrom(d),
      });
      setTimeout(
        () =>
          document
            .getElementById(`prod-${id}`)
            ?.scrollIntoView({ behavior: "smooth", block: "nearest" }),
        80,
      );
    } catch (e: any) {
      setError(e.message);
      setEditing(null);
    }
  };

  // Зураг, variant өөрчлөгдөхөд бичиж буй мэдээллийг (info) хэвээр үлдээнэ
  const reloadDetail = async (id: number) => {
    const res = await fetch(`${API}/products/${id}`);
    const d = await res.json();
    setDetail((prev) => ({
      variants: d.variants || [],
      images: d.images || [],
      info: prev?.info ?? infoFrom(d),
    }));
    loadProducts(); // жагсаалтын жижиг зураг шинэчлэгдэнэ
  };

  const saveInfo = async (id: number) => {
    if (!detail) return;
    setError("");
    const i = detail.info;
    if (!i.name.trim() || !i.price) {
      setError("Нэр болон үнийг оруулна уу");
      return;
    }
    const res = await fetch(`${API}/products/${id}`, {
      method: "PUT",
      headers: authHeaders(),
      body: JSON.stringify({ ...i, price: Number(i.price) }),
    });
    if (!res.ok) {
      const d = await res.json().catch(() => ({}));
      setError(d.error || "Хадгалж чадсангүй");
      return;
    }
    flash("Хадгаллаа ✓");
    loadProducts();
  };

  const addVariants = async (p: Product) => {
    setError("");
    if (vForm.sizes.length === 0 || !vForm.color.trim() || vForm.stock === "") {
      setError("Хэмжээ (нэг буюу хэд хэдэн), өнгө, тоо ширхэгийг оруулна уу");
      return;
    }
    const results = await Promise.all(
      vForm.sizes.map((size) =>
        fetch(`${API}/products/${p.id}/variants`, {
          method: "POST",
          headers: authHeaders(),
          body: JSON.stringify({
            size,
            color: vForm.color.trim(),
            stock: Number(vForm.stock),
          }),
        }),
      ),
    );
    if (results.some((r) => !r.ok))
      setError("Зарим variant нэмэгдсэнгүй, жагсаалтаа шалгана уу");
    setVForm({ sizes: [], color: "", stock: "" });
    reloadDetail(p.id);
  };

  const updateStock = async (
    productId: number,
    variantId: number,
    stock: string,
  ) => {
    setError("");
    const res = await fetch(`${API}/products/variants/${variantId}`, {
      method: "PUT",
      headers: authHeaders(),
      body: JSON.stringify({ stock: Number(stock) }),
    });
    if (!res.ok) {
      setError("Үлдэгдэл хадгалж чадсангүй");
    } else {
      flash("Үлдэгдэл хадгаллаа ✓");
    }
    reloadDetail(productId);
  };

  const uploadImage = async (id: number, file: File) => {
    setError("");
    setUploading(true);
    const fd = new FormData();
    fd.append("image", file);
    const res = await fetch(`${API}/products/${id}/images`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token()}` },
      body: fd,
    });
    setUploading(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error || "Зураг upload хийж чадсангүй");
      return;
    }
    reloadDetail(id);
  };

  const deleteImage = async (productId: number, imageId: number) => {
    if (!confirm("Энэ зургийг устгах уу?")) return;
    const res = await fetch(`${API}/products/images/${imageId}`, {
      method: "DELETE",
      headers: authHeaders(),
    });
    if (!res.ok) {
      setError("Зураг устгаж чадсангүй");
      return;
    }
    reloadDetail(productId);
  };

  const deleteVariant = async (productId: number, variantId: number) => {
    if (!confirm("Энэ variant-ийг устгах уу?")) return;
    const res = await fetch(`${API}/products/variants/${variantId}`, {
      method: "DELETE",
      headers: authHeaders(),
    });
    if (!res.ok) {
      setError("Variant устгаж чадсангүй");
      return;
    }
    reloadDetail(productId);
  };

  if (!ready) return null;

  const filtered = products.filter(
    (p) =>
      (catFilter === "all" || p.category === catFilter) &&
      p.name.toLowerCase().includes(q.trim().toLowerCase()),
  );
  const visible = filtered.slice(0, limit);

  const inputClass =
    "w-full px-4 py-3 rounded-xl border border-lily-border bg-lily-white text-sm text-lily-text placeholder:text-lily-muted focus:outline-none focus:border-lily-accent";

  return (
    <div className="pt-16 min-h-screen bg-lily-blush">
      <div className="max-w-6xl mx-auto px-6 py-10">
        <h1 className="font-display text-3xl font-medium text-lily-text mb-6">
          Админ самбар
        </h1>

        <div className="flex gap-2 mb-8">
          {(["products", "orders"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`px-6 py-2.5 rounded-full text-sm font-semibold transition-all ${
                tab === t
                  ? "bg-lily-rose text-white"
                  : "bg-white text-lily-muted hover:text-lily-rose"
              }`}
            >
              {t === "products" ? "Бүтээгдэхүүн" : "Захиалга"}
            </button>
          ))}
        </div>

        {error && (
          <div className="mb-4 px-4 py-3 rounded-xl text-sm bg-red-50 text-red-500">
            {error}
          </div>
        )}
        {notice && (
          <div className="mb-4 px-4 py-3 rounded-xl text-sm bg-green-50 text-green-600">
            {notice}
          </div>
        )}

        {tab === "products" ? (
          <div className="grid lg:grid-cols-3 gap-6 items-start">
            {/* Шинэ бүтээгдэхүүн */}
            <div className="bg-white rounded-3xl p-6 space-y-3 lg:sticky lg:top-24">
              <h2 className="font-display text-xl text-lily-text">
                Шинэ бүтээгдэхүүн
              </h2>
              <input
                className={inputClass}
                placeholder="Нэр"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
              <textarea
                rows={3}
                className={inputClass + " resize-none"}
                placeholder="Тайлбар"
                value={form.description}
                onChange={(e) =>
                  setForm({ ...form, description: e.target.value })
                }
              />
              <input
                type="number"
                className={inputClass}
                placeholder="Үнэ (₮)"
                value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value })}
              />
              <select
                className={inputClass}
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              >
                <option value="clothes">Хувцас</option>
                <option value="shoes">Гутал</option>
                <option value="jewelry">Зүүлт</option>
              </select>
              <button
                onClick={createProduct}
                disabled={creating}
                className="w-full bg-lily-rose text-white font-semibold text-sm py-3.5 rounded-2xl hover:bg-lily-deep disabled:opacity-60"
              >
                {creating ? "Түр хүлээнэ үү..." : "Нэмэх"}
              </button>
            </div>

            {/* Жагсаалт */}
            <div className="lg:col-span-2 bg-white rounded-3xl p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <h2 className="font-display text-xl text-lily-text">
                  Бүтээгдэхүүн ({filtered.length})
                </h2>
                <input
                  className="px-4 py-2 rounded-xl border border-lily-border text-sm w-56 focus:outline-none focus:border-lily-accent"
                  placeholder="Нэрээр хайх"
                  value={q}
                  onChange={(e) => {
                    setQ(e.target.value);
                    setLimit(PAGE_SIZE);
                  }}
                />
              </div>

              <div className="flex gap-2 flex-wrap mb-4">
                {CATEGORY_FILTERS.map(([k, l]) => (
                  <button
                    key={k}
                    onClick={() => {
                      setCatFilter(k);
                      setLimit(PAGE_SIZE);
                    }}
                    className={`px-4 py-1.5 rounded-full text-xs font-semibold border transition-all ${
                      catFilter === k
                        ? "bg-lily-rose text-white border-lily-rose"
                        : "border-lily-border text-lily-muted hover:border-lily-pink"
                    }`}
                  >
                    {l}
                  </button>
                ))}
              </div>

              {filtered.length === 0 ? (
                <p className="text-sm text-lily-muted py-8 text-center">
                  Бүтээгдэхүүн олдсонгүй
                </p>
              ) : (
                <div className="space-y-2">
                  {visible.map((p) => (
                    <div
                      id={`prod-${p.id}`}
                      key={p.id}
                      className={`rounded-2xl border transition-colors ${
                        editing === p.id
                          ? "border-lily-pink"
                          : "border-lily-border"
                      }`}
                    >
                      {/* Мөр: дарахад нээгдэнэ */}
                      <div
                        onClick={() => openEdit(p.id)}
                        className="flex items-center gap-4 p-3 cursor-pointer rounded-2xl hover:bg-lily-blush/40"
                      >
                        <div className="w-12 h-14 rounded-lg overflow-hidden bg-lily-blush shrink-0">
                          {p.images?.[0]?.image_url && (
                            <img
                              src={p.images[0].image_url}
                              alt=""
                              className="w-full h-full object-cover"
                            />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-lily-text truncate">
                            {p.name}
                          </p>
                          <p className="text-xs text-lily-muted capitalize">
                            {p.category}
                          </p>
                        </div>
                        <span className="text-sm font-semibold text-lily-rose whitespace-nowrap">
                          {Number(p.price).toLocaleString()}₮
                        </span>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteProduct(p.id);
                          }}
                          className="text-xs text-lily-muted hover:text-red-500"
                        >
                          Устгах
                        </button>
                        <span
                          className={`text-lily-muted text-xs transition-transform ${
                            editing === p.id ? "rotate-180" : ""
                          }`}
                        >
                          ▾
                        </span>
                      </div>

                      {/* Самбар */}
                      {editing === p.id && detail && (
                        <div className="border-t border-lily-border p-4 space-y-6 bg-lily-blush/40 rounded-b-2xl">
                          {/* Мэдээлэл */}
                          <div>
                            <p className="text-[10px] font-semibold tracking-widest uppercase text-lily-muted mb-2">
                              Мэдээлэл
                            </p>
                            <div className="grid grid-cols-2 gap-2">
                              <input
                                className={inputClass}
                                placeholder="Нэр"
                                value={detail.info.name}
                                onChange={(e) =>
                                  setDetail({
                                    ...detail,
                                    info: { ...detail.info, name: e.target.value },
                                  })
                                }
                              />
                              <input
                                type="number"
                                className={inputClass}
                                placeholder="Үнэ (₮)"
                                value={detail.info.price}
                                onChange={(e) =>
                                  setDetail({
                                    ...detail,
                                    info: { ...detail.info, price: e.target.value },
                                  })
                                }
                              />
                              <select
                                className={inputClass}
                                value={detail.info.category}
                                onChange={(e) =>
                                  setDetail({
                                    ...detail,
                                    info: { ...detail.info, category: e.target.value },
                                  })
                                }
                              >
                                <option value="clothes">Хувцас</option>
                                <option value="shoes">Гутал</option>
                                <option value="jewelry">Зүүлт</option>
                              </select>
                              <button
                                onClick={() => saveInfo(p.id)}
                                className="bg-lily-rose text-white text-sm font-semibold rounded-xl hover:bg-lily-deep py-3"
                              >
                                Хадгалах
                              </button>
                              <textarea
                                rows={2}
                                className={inputClass + " resize-none col-span-2"}
                                placeholder="Тайлбар"
                                value={detail.info.description}
                                onChange={(e) =>
                                  setDetail({
                                    ...detail,
                                    info: { ...detail.info, description: e.target.value },
                                  })
                                }
                              />
                            </div>
                          </div>

                          {/* Зураг */}
                          <div>
                            <p className="text-[10px] font-semibold tracking-widest uppercase text-lily-muted mb-2">
                              Зураг
                            </p>
                            <div className="flex flex-wrap gap-2 items-center">
                              {detail.images.map((img) => (
                                <div key={img.id} className="relative group">
                                  <img
                                    src={img.image_url}
                                    alt=""
                                    className="w-16 h-20 object-cover rounded-lg"
                                  />
                                  <button
                                    onClick={() => deleteImage(p.id, img.id)}
                                    className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-red-500 text-white text-xs leading-none opacity-0 group-hover:opacity-100 transition-opacity"
                                  >
                                    ×
                                  </button>
                                </div>
                              ))}
                              <label className="w-16 h-20 rounded-lg border-2 border-dashed border-lily-pink flex items-center justify-center text-xs text-lily-rose cursor-pointer hover:bg-white text-center">
                                {uploading ? "..." : "+ Нэмэх"}
                                <input
                                  type="file"
                                  accept="image/*"
                                  className="hidden"
                                  onChange={(e) => {
                                    const f = e.target.files?.[0];
                                    if (f) uploadImage(p.id, f);
                                    e.target.value = "";
                                  }}
                                />
                              </label>
                            </div>
                          </div>

                          {/* Хэмжээ / Өнгө / Үлдэгдэл */}
                          <div>
                            <p className="text-[10px] font-semibold tracking-widest uppercase text-lily-muted mb-2">
                              Хэмжээ / Өнгө / Үлдэгдэл
                            </p>
                            <div className="space-y-1.5 mb-3">
                              {detail.variants.length === 0 && (
                                <p className="text-xs text-lily-muted">
                                  Variant байхгүй
                                </p>
                              )}
                              {detail.variants.map((v) => (
                                <div
                                  key={v.id}
                                  className="flex items-center justify-between text-sm text-lily-text"
                                >
                                  <span className="flex items-center gap-2">
                                    {v.size} · {v.color} ·
                                    <input
                                      key={`${v.id}-${v.stock}`}
                                      type="number"
                                      min={0}
                                      defaultValue={v.stock}
                                      onKeyDown={(e) => {
                                        if (e.key === "Enter") e.currentTarget.blur();
                                      }}
                                      onBlur={(e) => {
                                        if (
                                          e.target.value !== "" &&
                                          e.target.value !== String(v.stock)
                                        ) {
                                          updateStock(p.id, v.id, e.target.value);
                                        }
                                      }}
                                      className="w-16 px-2 py-1 rounded-lg border border-lily-border text-xs bg-white"
                                    />
                                    <span className="text-lily-muted">ширхэг</span>
                                  </span>
                                  <button
                                    onClick={() => deleteVariant(p.id, v.id)}
                                    className="text-xs text-lily-muted hover:text-red-500"
                                  >
                                    Устгах
                                  </button>
                                </div>
                              ))}
                            </div>
                            <div className="flex flex-wrap gap-2 mb-3">
                              {(SIZE_PRESETS[p.category] || []).map((s) => {
                                const on = vForm.sizes.includes(s);
                                return (
                                  <button
                                    key={s}
                                    type="button"
                                    onClick={() =>
                                      setVForm({
                                        ...vForm,
                                        sizes: on
                                          ? vForm.sizes.filter((x) => x !== s)
                                          : [...vForm.sizes, s],
                                      })
                                    }
                                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                                      on
                                        ? "bg-lily-text text-white border-lily-text"
                                        : "bg-white text-lily-muted border-lily-border hover:border-lily-pink"
                                    }`}
                                  >
                                    {s}
                                  </button>
                                );
                              })}
                            </div>
                            <div className="grid grid-cols-3 gap-2">
                              <input
                                className={inputClass}
                                placeholder="Өнгө (Цагаан)"
                                value={vForm.color}
                                onChange={(e) =>
                                  setVForm({ ...vForm, color: e.target.value })
                                }
                              />
                              <input
                                type="number"
                                className={inputClass}
                                placeholder="Тоо (хэмжээ бүрт)"
                                value={vForm.stock}
                                onChange={(e) =>
                                  setVForm({ ...vForm, stock: e.target.value })
                                }
                              />
                              <button
                                onClick={() => addVariants(p)}
                                className="bg-lily-text text-white text-sm font-semibold rounded-xl hover:bg-lily-rose"
                              >
                                Нэмэх ({vForm.sizes.length})
                              </button>
                            </div>
                            <p className="text-[11px] text-lily-muted mt-2">
                              Сонгосон хэмжээ бүрт нэг мөр үүснэ. Хэмжээ тус
                              бүрийн тоо өөр бол тусад нь нэм. Үлдэгдлийн тоог
                              өөрчлөөд өөр газар дарвал (эсвэл Enter) хадгалагдана.
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {filtered.length > limit && (
                <button
                  onClick={() => setLimit(limit + PAGE_SIZE)}
                  className="w-full mt-4 py-3 rounded-2xl border border-lily-border text-sm text-lily-muted hover:border-lily-pink hover:text-lily-rose"
                >
                  Дахиад {Math.min(PAGE_SIZE, filtered.length - limit)} харуулах
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-3xl p-6">
            <h2 className="font-display text-xl text-lily-text mb-4">
              Захиалга ({orders.length})
            </h2>
            {orders.length === 0 ? (
              <p className="text-sm text-lily-muted py-8 text-center">
                Захиалга байхгүй
              </p>
            ) : (
              <div className="space-y-2">
                {orders.map((o) => (
                  <div
                    key={o.id}
                    className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-2xl border border-lily-border"
                  >
                    <div>
                      <p className="text-sm font-semibold text-lily-text">
                        Захиалга #{o.id}
                      </p>
                      <p className="text-xs text-lily-muted">
                        {o.user_name} · {o.phone} ·{" "}
                        {new Date(o.created_at).toLocaleDateString("en-CA")}
                      </p>
                      <p className="text-xs text-lily-text mt-1">{o.address}</p>
                      {o.note && (
                        <p className="text-xs text-lily-muted">
                          Тайлбар: {o.note}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-4">
                      <span className="text-sm font-semibold text-lily-rose">
                        {Number(o.total_price).toLocaleString()}₮
                      </span>
                      <span className="text-[11px] text-lily-muted">
                        {o.payment_method === "transfer" ? "Данс" : "Бэлэн"}
                      </span>
                      <button
                        onClick={() => togglePaid(o)}
                        className={`text-[11px] font-semibold px-3 py-1 rounded-full ${
                          o.payment_status === "paid"
                            ? "bg-green-50 text-green-600"
                            : "bg-amber-50 text-amber-600"
                        }`}
                      >
                        {o.payment_status === "paid" ? "Төлсөн" : "Төлөөгүй"}
                      </button>
                      <select
                        value={o.status}
                        onChange={(e) => updateStatus(o.id, e.target.value)}
                        className="px-3 py-2 rounded-xl border border-lily-border text-xs bg-white"
                      >
                        {STATUSES.map((s) => (
                          <option key={s.value} value={s.value}>
                            {s.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}