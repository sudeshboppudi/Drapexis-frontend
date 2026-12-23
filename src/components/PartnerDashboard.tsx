"use client";

import AdminReview from "./AdminReview";
import { label, useOrderRefresh, OrderStatus } from "./OrderControls";
import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import {
  Box,
  Clock,
  Layers,
  ShoppingBag,
  IndianRupee,
  MousePointerClick,
  Link2,
  Copy,
  LogOut,
} from "lucide-react";
import { getStoredToken, clearStoredToken } from "../lib/api";
import { request, normalizeProduct, uploadProductImage } from "../lib/shopApi";
import { roleHome } from "../lib/roleHome";
import { money, type Product } from "../lib/catalogue";
import "../app/partner.css";

type Role = "seller" | "reseller" | "admin";
type Item = {
  id: string;
  name: string;
  slug: string;
  sellingPrice: number;
  stock: number;
  approvalStatus: string;
  isActive: boolean;
  images: string[];
};
type Listing = {
  id: string;
  productId: string;
  product: Item;
  shareCode: string;
  resellerPrice: number;
  estimatedMargin: number;
};
type Sale = {
  id: string;
  orderNumber: string;
  status: string;
  createdAt: string;
  paymentStatus: string;
  paymentMethod?: string;
  customer?: { name: string };
};
type Line = {
  id: string;
  quantity: number;
  price: number;
  size?: string;
  color?: string;
  product: { name: string };
};
type SellerLine = Line & { order: Sale };
type Order = Sale & {
  items: Line[];
  totalAmount: number;
  estimatedResellerMargin: number;
};

function InventoryRow({
  item,
  onSaved,
}: {
  item: Item;
  onSaved: (product: Item) => void;
}) {
  const [price, setPrice] = useState(String(item.sellingPrice));
  const [stock, setStock] = useState(String(item.stock));
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
  const dirty =
    Number(price) !== item.sellingPrice ||
    Number(stock) !== item.stock ||
    !stock ||
    !price;
  async function save(toggle: boolean) {
    if (saving) return;
    const body = {
      sellingPrice: toggle ? item.sellingPrice : Number(price),
      stock: toggle ? item.stock : Number(stock),
      isActive: toggle ? !item.isActive : item.isActive,
    };
    setSaving(true);
    setMessage("");
    setFailed(false);
    try {
      const { product } = await request(
        "/seller/products/" + encodeURIComponent(item.id),
        undefined,
        "PATCH",
        body,
        true,
      );
      onSaved(product);
      setMessage(
        toggle
          ? product.isActive
            ? "Listing enabled."
            : "Listing disabled."
          : "Price and stock saved.",
      );
    } catch {
      setFailed(true);
      setMessage("Update not confirmed. Refresh to check the saved values.");
    } finally {
      setSaving(false);
    }
  }
  return (
    <form
      className="inventoryEdit"
      method="post"
      onSubmit={(e) => {
        e.preventDefault();
        save(false);
      }}
    >
      <div className="inventoryTitle">
        <h3>{item.name}</h3>
        <small>{item.approvalStatus}</small>
      </div>
      <div className="ptPair">
        <label>
          Selling price (₹)
          <input
            required
            type="number"
            min="0.01"
            step="0.01"
            disabled={saving}
            value={price}
            onChange={(e) => {
              setPrice(e.target.value);
              setMessage("");
            }}
          />
        </label>
        <label>
          Stock
          <input
            required
            type="number"
            min="0"
            step="1"
            max="2147483647"
            disabled={saving}
            value={stock}
            onChange={(e) => {
              setStock(e.target.value);
              setMessage("");
            }}
          />
        </label>
      </div>
      <div className="inventoryActions">
        <button
          type="button"
          role="switch"
          aria-checked={item.isActive}
          aria-label={"Listing active for " + item.name}
          disabled={saving}
          onClick={() => save(true)}
        >
          <span />
          {item.isActive ? "Active" : "Inactive"}
        </button>
        <button className="ptGold" disabled={saving || !dirty}>
          {saving ? "Saving…" : "Save changes"}
        </button>
      </div>
      {message && <p role={failed ? "alert" : "status"}>{message}</p>}
    </form>
  );
}

function OrderDetails({
  order,
  lines,
  changed,
}: {
  changed?: () => void;
  order: Sale;
  lines: Line[];
}) {
  const total = lines.reduce((sum, l) => sum + l.price * l.quantity, 0);
  return (
    <details className="partnerSale">
      <summary>
        {order.orderNumber} ·{" "}
        {new Date(order.createdAt).toLocaleDateString("en-IN")} ·{" "}
        {label(order.status)} · {money(total)}
      </summary>
      {changed && <OrderStatus role="seller" order={order} changed={changed} />}
      <p>
        {order.customer?.name} · Payment{" "}
        {order.paymentMethod === "SANDBOX_MOCK" ? "(simulation) " : ""}
        {order.paymentStatus.toLowerCase().replaceAll("_", " ")}
      </p>
      {lines.map((line) => (
        <div className="saleLine" key={line.id}>
          <span>
            {[line.product.name, line.size, line.color]
              .filter(Boolean)
              .join(" · ")}
          </span>
          <strong>
            {line.quantity} × {money(line.price)}
          </strong>
        </div>
      ))}
    </details>
  );
}

function SellerOrders() {
  const [items, setItems] = useState<SellerLine[]>();
  const [attempt, retry] = useState(0);
  const tick = useOrderRefresh();
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    setError(false);
    auth("/seller/orders")
      .then((result) => {
        if (active) setItems(result.items);
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
    };
  }, [attempt, tick]);
  const groups = new Map<string, SellerLine[]>();
  for (const line of items || []) {
    const group = groups.get(line.order.id) || [];
    group.push(line);
    groups.set(line.order.id, group);
  }
  return (
    <section className="ptPanel" id="partner-orders">
      <h2>Seller Orders</h2>
      {error ? (
        <p role="alert">
          Could not load orders.{" "}
          <button onClick={() => retry((v) => v + 1)}>Retry</button>
        </p>
      ) : !items ? (
        <p>Loading orders…</p>
      ) : !items.length ? (
        <p>No orders for your products yet.</p>
      ) : (
        Array.from(groups, ([key, lines]) => (
          <OrderDetails
            key={key}
            order={lines[0].order}
            lines={lines}
            changed={() => retry((v) => v + 1)}
          />
        ))
      )}
    </section>
  );
}
type Category = { id: string; name: string };
type Numbers = Record<string, number>;
const auth = (path: string, body?: Record<string, unknown>) =>
  request(path, undefined, body ? "POST" : "GET", body, true);
const split = (value: string) =>
  Array.from(
    new Set(
      value
        .split(",")
        .map((x) => x.trim())
        .filter(Boolean),
    ),
  );
function Overview({ rows }: { rows: [string, number | string, typeof Box][] }) {
  return (
    <section aria-label="Overview" className="ptMetrics">
      {rows.map(([label, n, Icon]) => (
        <div key={label}>
          <Icon size={20} />
          <span>{label}</span>
          <strong>{n}</strong>
        </div>
      ))}
    </section>
  );
}

export default function PartnerDashboard({ portal }: { portal: Role }) {
  const [identity, setIdentity] = useState("");
  const [error, setError] = useState("");
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let active = true;
    const login = "/login?role=" + portal.toUpperCase();
    if (!getStoredToken()) {
      location.replace(login);
      return;
    }
    setError("");
    auth("/auth/me")
      .then(({ user }) => {
        if (!active) return;
        if (!user) {
          location.replace(login);
          return;
        }
        if (user.role !== portal.toUpperCase()) {
          location.replace(roleHome(user.role));
          return;
        }
        const profile = user[portal + "Profile"];
        if (portal !== "admin" && profile?.status !== "APPROVED") {
          location.replace(login + "&approval=1");
          return;
        }
        setIdentity(profile?.businessName || user.name || user.email);
      })
      .catch(() => {
        if (active) setError("Could not verify your account.");
      });
    return () => {
      active = false;
    };
  }, [portal, attempt]);
  return (
    <main className="partner">
      <header>
        <a href="/" className="ptLogo">
          DRAPEXIS
        </a>
        <a href="/#collections">Shop</a>
        {identity && (
          <>
            <span>{identity}</span>
            <button
              onClick={() => {
                clearStoredToken();
                location.replace("/login?role=" + portal.toUpperCase());
              }}
            >
              <LogOut size={16} />
              Logout
            </button>
          </>
        )}
      </header>
      <div className="ptBody" id="overview">
        {!identity ? (
          error ? (
            <p role="alert">
              {error} <button onClick={() => retry((x) => x + 1)}>Retry</button>
            </p>
          ) : (
            <p role="status">Checking account…</p>
          )
        ) : (
          <>
            <small>Partner portal / Overview</small>
            <h1>
              {portal === "seller"
                ? "Seller"
                : portal === "admin"
                  ? "Admin"
                  : "Reseller"}{" "}
              dashboard
            </h1>
            <div className="ptWorkspace">
              <nav aria-label="Dashboard sections">
                <a href="#overview">Overview</a>
                {portal === "seller" ? (
                  <>
                    <a href="#inventory">My products</a>
                    <a href="#new-product">Add product</a>
                  </>
                ) : portal === "admin" ? (
                  <>
                    <a href="#reviews">Approvals</a>
                    <a href="#all-orders">All Orders</a>
                  </>
                ) : (
                  <>
                    <a href="#listings">Listings</a>
                    <a href="#earnings">Earnings</a>
                    <a href="#catalogue">Catalogue</a>
                  </>
                )}
                {portal !== "admin" && <a href="#partner-orders">Orders</a>}
                <a href="/#collections">Storefront ↗</a>
              </nav>
              <div>
                {portal === "seller" ? (
                  <Seller />
                ) : portal === "admin" ? (
                  <AdminReview />
                ) : (
                  <Reseller />
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </main>
  );
}

function Seller() {
  const [data, setData] = useState<{
    stats: Numbers;
    products: Item[];
    categories: Category[];
  }>();
  const [attempt, retry] = useState(0);
  const tick = useOrderRefresh();
  const [price, setPrice] = useState("");
  const [discount, setDiscount] = useState("0");
  const [imageUrl, setImageUrl] = useState("");
  const [uploadingImage, setUploadingImage] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const sellingPrice =
    Math.round(Number(price) * (100 - Number(discount))) / 100;
  useEffect(() => {
    let active = true;
    setError("");
    Promise.all([
      auth("/seller/dashboard"),
      auth("/seller/products"),
      request("/categories"),
    ])
      .then(([dashboard, list, cats]) => {
        if (active)
          setData({
            stats: dashboard.stats,
            products: list.products,
            categories: cats.categories,
          });
      })
      .catch(() => {
        if (active) setError("Could not load seller data.");
      });
    return () => {
      active = false;
    };
  }, [attempt, tick]);
  if (!data)
    return error ? (
      <p role="alert">
        {error} <button onClick={() => retry((x) => x + 1)}>Retry</button>
      </p>
    ) : (
      <p>Loading products…</p>
    );
  const { products, categories, stats } = data;
  async function handleImageFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError("");
    setUploadingImage(true);
    try {
      const token = getStoredToken();
      if (!token) throw new Error("Please log in again.");
      const uploadedUrl = await uploadProductImage(file, token);
      setImageUrl(uploadedUrl);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not upload product image.",
      );
    } finally {
      setUploadingImage(false);
    }
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const values = new FormData(form);
    const get = (key: string) => String(values.get(key) || "").trim();
    setError("");
    setNotice("");
    if (!get("name") || sellingPrice <= 0 || !imageUrl) {
      setError(
        "Enter a product name, a positive selling price and upload a product image.",
      );
      return;
    }
    setBusy(true);
    try {
      const { product } = await auth("/seller/products", {
        name: get("name"),
        categoryId: get("category"),
        description: get("description"),
        originalPrice: Number(price),
        sellingPrice,
        images: [imageUrl],
        sizes: split(get("sizes")),
        colors: split(get("colors")),
        stock: Number(get("stock")),
      });
      setData(
        (old) =>
          old && {
            ...old,
            products: [product, ...old.products],
            stats: {
              ...old.stats,
              totalProducts: old.stats.totalProducts + 1,
              pendingProducts: old.stats.pendingProducts + 1,
            },
          },
      );
      form.reset();
      setPrice("");
      setDiscount("0");
      setImageUrl("");
      setNotice("Product submitted for admin approval.");
    } catch {
      setError(
        "Could not confirm submission. Check My Products before retrying.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Overview
        rows={[
          ["Total products", stats.totalProducts, Box],
          [
            "Active listings",
            products.filter(
              (p) => p.isActive && p.approvalStatus === "APPROVED",
            ).length,
            Layers,
          ],
          ["Pending approval", stats.pendingProducts, Clock],
          ["Orders", stats.totalOrders, ShoppingBag],
        ]}
      />
      <div className="ptSplit">
        <section id="inventory" className="ptPanel">
          <h2>My Products</h2>
          {!products.length ? (
            <p>No products yet. Submit your first listing for review.</p>
          ) : (
            products.map((p) => (
              <InventoryRow
                key={p.id}
                item={p}
                onSaved={(updated) => {
                  setData(
                    (old) =>
                      old && {
                        ...old,
                        products: old.products.map((value) =>
                          value.id === updated.id ? updated : value,
                        ),
                      },
                  );
                }}
              />
            ))
          )}
        </section>
        <form
          id="new-product"
          method="post"
          className="ptPanel"
          onSubmit={submit}
        >
          <h2>Add Product</h2>
          <label>
            Product name
            <input required name="name" />
          </label>
          <label>
            Category
            <select required name="category" defaultValue="">
              <option disabled value="">
                Choose category
              </option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <div className="ptPair">
            <label>
              Price (₹)
              <input
                type="number"
                required
                min=".01"
                step=".01"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
              />
            </label>
            <label>
              Discount (%)
              <input
                type="number"
                min="0"
                max="99"
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
              />
            </label>
          </div>
          <p>
            Selling price <strong>{money(sellingPrice)}</strong>
          </p>
          <div className="ptPair">
            <label>
              Sizes
              <input name="sizes" placeholder="S, M, L" />
            </label>
            <label>
              Colours
              <input name="colors" placeholder="Black, Gold" />
            </label>
          </div>
          <label>
            Stock
            <input type="number" name="stock" min="0" required />
          </label>
          <label>
            Product image
            <input
              type="file"
              name="imageFile"
              accept="image/png,image/jpeg,image/webp"
              required={!imageUrl}
              disabled={uploadingImage || busy}
              onChange={handleImageFileChange}
            />
          </label>
          {uploadingImage && <p role="status">Uploading image…</p>}
          {imageUrl && (
            <img
              src={imageUrl}
              alt="Product preview"
              style={{
                width: "96px",
                height: "96px",
                objectFit: "cover",
                borderRadius: "8px",
                border: "1px solid rgba(255, 255, 255, 0.15)",
              }}
            />
          )}
          <label>
            Description
            <textarea name="description" rows={2} />
          </label>
          {error && <p role="alert">{error}</p>}
          {notice && <p role="status">{notice}</p>}
          <button className="ptGold" disabled={busy || uploadingImage}>
            {busy ? "Submitting…" : "Submit for approval"}
          </button>
        </form>
      </div>
      <SellerOrders />
    </>
  );
}

function shareUrl(item: Listing) {
  return (
    location.origin +
    "/product/" +
    encodeURIComponent(item.product.slug) +
    "?ref=" +
    encodeURIComponent(item.shareCode)
  );
}
function CopyLink({ item }: { item: Listing }) {
  const [status, setStatus] = useState("");
  async function copy() {
    try {
      await navigator.clipboard.writeText(shareUrl(item));
      setStatus("Copied");
    } catch {
      setStatus("manual");
    }
  }
  return (
    <div>
      <button onClick={copy}>
        <Copy size={15} />
        {status === "Copied" ? "Copied" : "Copy Share Link"}
      </button>
      {status === "manual" && (
        <input
          aria-label="Resell link"
          readOnly
          value={shareUrl(item)}
          onFocus={(e) => e.target.select()}
        />
      )}
    </div>
  );
}
function ResellCard({
  p,
  add,
  links,
}: {
  p: Product;
  add: (item: Listing) => void;
  links: Listing[];
}) {
  const [margin, setMargin] = useState("100");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const amount = Number(margin);
  const existing = links.find(
    (link) => link.productId === p.id && link.estimatedMargin === amount,
  );
  async function create(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { link } = await auth("/reseller/links", {
        productId: p.id,
        estimatedMargin: amount,
      });
      add(link);
    } catch {
      setError("Unable to confirm link creation. Check your listings.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="ptPanel ptCard">
      {p.image && <img src={p.image} alt={p.name} />}
      <h3>{p.name}</h3>
      <p>Base price {money(p.price)}</p>
      <form onSubmit={create}>
        <label>
          Estimated margin (₹)
          <input
            required
            type="number"
            min="0"
            step=".01"
            value={margin}
            onChange={(e) => setMargin(e.target.value)}
          />
        </label>
        <p>
          Resell price <strong>{money(p.price + amount)}</strong>
        </p>
        {error && <p role="alert">{error}</p>}
        {!existing && (
          <button
            className="ptGold"
            disabled={busy || p.stock === 0 || p.available === false}
          >
            {busy
              ? "Creating…"
              : p.stock === 0 || p.available === false
                ? "Out of stock"
                : "Create resell link"}
          </button>
        )}
      </form>
      {existing && <CopyLink key={existing.id} item={existing} />}
    </section>
  );
}
function Reseller() {
  const [data, setData] = useState<{
    stats: Numbers;
    links: Listing[];
    orders: Order[];
  }>();
  const [catalog, setCatalog] = useState<{
    page: number;
    pages: number;
    products: Product[];
  }>();
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");
  const [attempt, retry] = useState(0);
  const tick = useOrderRefresh();
  useEffect(() => {
    let active = true;
    setError("");
    Promise.all([
      auth("/reseller/dashboard"),
      auth("/reseller/links"),
      auth("/reseller/orders"),
    ])
      .then(([dashboard, list, history]) => {
        if (active)
          setData({
            stats: dashboard.stats,
            links: list.links,
            orders: history.orders,
          });
      })
      .catch(() => {
        if (active) setError("Could not load reseller data.");
      });
    return () => {
      active = false;
    };
  }, [attempt, tick]);
  useEffect(() => {
    let active = true;
    request("/products?limit=8&page=" + page)
      .then((response) => {
        const products = response.products.map((item: unknown) =>
          normalizeProduct(item, new Map()),
        );
        if (active)
          setCatalog({
            products,
            page,
            pages: response.pagination?.totalPages || 1,
          });
      })
      .catch(() => {
        if (active) setError("Could not load catalogue.");
      });
    return () => {
      active = false;
    };
  }, [page, attempt]);
  const warning = error && (
    <p role="alert">
      {error} <button onClick={() => retry((x) => x + 1)}>Retry</button>
    </p>
  );
  if (!data) return warning || <p>Loading listings…</p>;
  const { stats, links, orders } = data;
  const add = (item: Listing) =>
    setData((old) => old && { ...old, links: [item, ...old.links] });
  return (
    <>
      <Overview
        rows={[
          [
            "Shared products",
            new Set(links.map((l) => l.productId)).size,
            Link2,
          ],
          ["Clicks", stats.totalClicks ?? "Unavailable", MousePointerClick],
          [
            "Sales (" + stats.totalOrders + " orders)",
            money(stats.totalSalesValue),
            ShoppingBag,
          ],
          ["Estimated commission", money(stats.totalCommission), IndianRupee],
        ]}
      />
      <section className="ptPanel">
        <h2 id="listings">My Resell Listings</h2>
        {!links.length ? (
          <p>Create a link from the catalogue to start sharing.</p>
        ) : (
          <div className="ptScroll">
            <table>
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Resell price</th>
                  <th>Est. margin</th>
                  <th>Share</th>
                </tr>
              </thead>
              <tbody>
                {links.map((l) => (
                  <tr key={l.id}>
                    <td>{l.product.name}</td>
                    <td>{money(l.resellerPrice)}</td>
                    <td>{money(l.estimatedMargin)}</td>
                    <td>
                      <CopyLink item={l} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <section className="ptPanel" id="partner-orders">
        <h2>Reseller Orders</h2>
        {orders.length ? (
          orders.map((order) => (
            <OrderDetails key={order.id} order={order} lines={order.items} />
          ))
        ) : (
          <p>No orders from shared links yet.</p>
        )}
      </section>
      <section className="ptPanel">
        <h2 id="earnings">Earnings</h2>
        <p>
          Commission is estimated from non-cancelled orders. Final payouts are
          not available yet.
        </p>
        {!orders.length ? (
          <p>No attributed orders yet.</p>
        ) : (
          <div className="ptScroll">
            <table>
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Status</th>
                  <th>Sale</th>
                  <th>Est. commission</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o.id}>
                    <td>{o.orderNumber}</td>
                    <td>{label(o.status)}</td>
                    <td>{money(o.totalAmount)}</td>
                    <td>
                      {money(
                        o.status === "CANCELLED"
                          ? 0
                          : o.estimatedResellerMargin,
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <h2 id="catalogue">Browse Catalogue to Resell</h2>
      {warning}
      {catalog?.page === page ? (
        <>
          {!catalog.products.length && <p>No products available.</p>}
          <div className="ptCatalog">
            {catalog.products.map((p) => (
              <ResellCard key={p.id} p={p} links={links} add={add} />
            ))}
          </div>
          {catalog.pages > 1 && (
            <div className="ptPages">
              <button disabled={page <= 1} onClick={() => setPage(page - 1)}>
                Previous
              </button>
              {page} / {catalog.pages}
              <button
                disabled={page >= catalog.pages}
                onClick={() => setPage(page + 1)}
              >
                Next
              </button>
            </div>
          )}
        </>
      ) : (
        !error && <p>Loading catalogue…</p>
      )}
    </>
  );
}
