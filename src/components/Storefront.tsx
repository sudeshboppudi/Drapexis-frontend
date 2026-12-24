"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { roleHome } from "../lib/roleHome";
import { rememberReferral, bindReferral } from "../lib/referral";
import Navigation from "./Navigation";
import Hero from "./Hero";
import CategoryBanner from "./CategoryBanner";
import ProductDetails from "./ProductDetails";
import ProductCard from "./ProductCard";
import {
  AuthUser,
  clearStoredToken,
  fetchCurrentUser,
  getStoredToken,
} from "../lib/api";
import {
  listing,
  slugify,
  themes,
  money,
  type Product,
} from "../lib/catalogue";
import {
  productDetail,
  type Selection,
  fetchStorefrontData,
  queryString,
  categoryInfo,
  searchProducts,
  type Catalogue,
  readCollection,
  changeCollection,
  type Collection,
} from "../lib/shopApi";
import "../app/showroom.css";
import "../app/catalogue.css";
import { OrmoLogo } from "./OrmoLogo";

export default function Storefront({
  slug = "",
  productSlug = "",
  referral,
}: {
  slug?: string;
  productSlug?: string;
  referral?: string;
}) {
  const router = useRouter();
  const theme = themes.find((t) => t.slug === slug);
  const [catalogue, setCatalogue] = useState<Catalogue>();
  const products = catalogue?.products ?? [];
  const categories = catalogue?.categories ?? [];
  const [info, setInfo] = useState<Awaited<ReturnType<typeof categoryInfo>>>();
  const [result, setResult] = useState<{
    key: string;
    items: Product[];
    failed: boolean;
  }>();
  const [searchRetry, repeatSearch] = useState(0);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [attempt, retry] = useState(0);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState(slug);
  const [min, setMin] = useState("");
  const [max, setMax] = useState("");
  const [sort, setSort] = useState("");
  const [view, setView] = useState("");
  const [paused, setPaused] = useState(false);
  const [wish, setWish] = useState<string[]>([]);
  const [cart, setCart] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [unavailable, setUnavailable] = useState<string[]>([]);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    let active = true;
    setState("loading");
    fetchStorefrontData(controller.signal)
      .then((data) => {
        if (!active) return;
        setCatalogue(data);
        setState("ready");
      })
      .catch(() => {
        if (active) setState("error");
      })
      .finally(() => clearTimeout(timer));
    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [attempt]);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) return;
    let active = true;
    fetchCurrentUser(token)
      .then((user) => {
        if (active) setCurrentUser(user);
      })
      .catch((error) => {
        if (active) {
          if (
            /expired|invalid token|unauthorized/i.test(error.message) &&
            getStoredToken() === token
          )
            clearStoredToken();
          setCurrentUser(null);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const [lines, setLines] = useState<
    Awaited<ReturnType<typeof readCollection>>
  >([]);
  function sync(
    kind: Collection,
    entries: Awaited<ReturnType<typeof readCollection>>,
  ) {
    if (kind === "wishlist") setWish(entries.map((item) => item.id));
    else {
      setLines(entries);
      const totals: Record<string, number> = {};
      for (const line of entries)
        totals[line.id] = (totals[line.id] || 0) + line.quantity;
      setCart(totals);
    }
  }
  useEffect(() => {
    if (!currentUser) return;
    let active = true;
    setBusy(true);
    setUnavailable([]);
    Promise.all(
      (["cart", "wishlist"] as const).map(async (kind) => {
        try {
          const items = await readCollection(kind);
          if (active) sync(kind, items);
        } catch {
          if (active) setUnavailable((old) => [...old, kind]);
        }
      }),
    ).finally(() => {
      if (active) setBusy(false);
    });
    return () => {
      active = false;
    };
  }, [currentUser, attempt]);

  useEffect(() => {
    if (referral) rememberReferral(referral, productSlug);
  }, [referral, productSlug]);

  async function update(
    kind: Collection,
    p: Product,
    remove = false,
    selection?: Selection,
  ) {
    if (!getStoredToken()) {
      router.push(
        "/login?next=" + encodeURIComponent(location.pathname + location.hash),
      );
      return;
    }
    if (busy) return;
    if (!currentUser) {
      router.push("/login?next=" + encodeURIComponent(location.pathname));
      return;
    }
    if (unavailable.includes(kind)) {
      setNotice(
        "Could not load your " + kind + ". Please retry before making changes.",
      );
      return;
    }
    setBusy(true);
    setNotice("");
    try {
      const items = await changeCollection(
        kind,
        p.id,
        remove,
        selection,
        lines.find((line) => line.id === p.id)?.itemId,
      );
      sync(kind, items);
      if (kind === "cart" && !remove) bindReferral(p.slug, currentUser.id);
      setNotice(
        p.name + (remove ? " removed from " : " added to ") + kind + ".",
      );
    } catch {
      setNotice(
        "Could not confirm the " +
          kind +
          " update. Refresh to check its status.",
      );
    } finally {
      setBusy(false);
    }
  }

  const names = Array.from(
    new Map(
      [
        ...themes.map((t) => t.name),
        ...categories,
        ...products.map((p) => p.category),
      ]
        .filter(Boolean)
        .map((name) => [slugify(name), name]),
    ).values(),
  );
  function clear(next = slug) {
    setQuery("");
    setCategory(next);
    setMin("");
    setMax("");
    setSort("");
    setNotice("");
  }
  useEffect(() => {
    if (!slug && !productSlug) {
      if (location.hash === "#bag") location.replace("/cart");
      if (location.hash === "#search") document.getElementById("find")?.focus();
      if (location.hash === "#bag" || location.hash === "#search")
        document.getElementById("collections")?.scrollIntoView();
    }
  }, [slug, productSlug]);
  const [filtersOpen, setFiltersOpen] = useState(false);
  function refreshAll() {
    setFiltersOpen(false);
    clear("");
    setView("");
    if (!slug && !productSlug && !products.length) retry((n) => n + 1);
  }
  useEffect(() => {
    if (state !== "error") return;
    const reconnect = () => {
      if (!document.hidden) retry((n) => n + 1);
    };
    const timer = window.setTimeout(reconnect, 30000);
    window.addEventListener("online", reconnect);
    document.addEventListener("visibilitychange", reconnect);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("online", reconnect);
      document.removeEventListener("visibilitychange", reconnect);
    };
  }, [state]);
  function browse(name = "", section = "") {
    const next = slugify(name);
    if (
      !section &&
      (next !== slug || productSlug) &&
      (!next || themes.some((t) => t.slug === next))
    ) {
      router.push(next ? "/category/" + next : "/#collections");
      return;
    }
    setFiltersOpen(false);
    setShowTools(true);
    if (section === "Search")
      requestAnimationFrame(() =>
        document.getElementById("find")?.focus({ preventScroll: true }),
      );
    if (!section && !next) refreshAll();
    clear(section ? "" : next);
    setView(section === "Search" ? "" : section);
    requestAnimationFrame(() =>
      document.getElementById("collections")?.scrollIntoView(),
    );
  }
  const invalid =
    Number(min) < 0 ||
    Number(max) < 0 ||
    Boolean(min && max && Number(min) > Number(max));
  const source = products.filter((p) =>
    view === "Bag"
      ? cart[p.id] > 0
      : view === "Wishlist"
        ? wish.includes(p.id)
        : true,
  );
  const categorySlug = catalogue?.slugs.get(category) ?? category;
  const pageSlug = catalogue?.slugs.get(slug) ?? slug;
  const params = queryString(categorySlug, query, min, max, sort);
  const remote = !invalid && !view && params !== "sort=newest";
  const key = JSON.stringify([params, attempt, searchRetry]);

  useEffect(() => {
    if (!pageSlug || !catalogue) return;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    categoryInfo(pageSlug, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setInfo(data);
      })
      .catch(() => {})
      .finally(() => clearTimeout(timer));
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [pageSlug, catalogue]);

  useEffect(() => {
    if (!catalogue || state !== "ready" || !remote) return;
    const controller = new AbortController();
    let active = true;
    const limit = setTimeout(() => controller.abort(), 12000);
    const debounce = setTimeout(
      () => {
        searchProducts(params, catalogue.names, controller.signal)
          .then((items) => {
            if (active) setResult({ key, items, failed: false });
          })
          .catch(() => {
            if (active) setResult({ key, items: [], failed: true });
          })
          .finally(() => clearTimeout(limit));
      },
      query.trim() ? 280 : 0,
    );
    return () => {
      active = false;
      clearTimeout(debounce);
      clearTimeout(limit);
      controller.abort();
    };
  }, [catalogue, state, remote, key, params, query]);

  const pending = remote && result?.key !== key;
  const failed = remote && result?.key === key && result.failed;
  const filtered =
    invalid || pending
      ? []
      : remote && !failed
        ? (result?.items ?? [])
        : listing(source, query, category, min, max, sort);
  const [detail, setDetail] =
    useState<Awaited<ReturnType<typeof productDetail>>>();
  const [detailError, setDetailError] = useState("");
  useEffect(() => {
    if (!productSlug) return;
    const controller = new AbortController();
    let active = true;
    const timeout = setTimeout(() => controller.abort(), 12000);
    setDetailError("");
    productDetail(productSlug, controller.signal)
      .then((data) => {
        if (active) setDetail(data);
      })
      .catch((error) => {
        if (active)
          setDetailError(
            error.message?.includes("(404)")
              ? "Product unavailable"
              : "Unable to load product",
          );
      })
      .finally(() => clearTimeout(timeout));
    return () => {
      active = false;
      controller.abort();
      clearTimeout(timeout);
    };
  }, [productSlug, attempt]);
  const current = detail?.product;
  const related = current
    ? Array.from(
        new Map(
          [
            ...detail!.related,
            ...products.filter(
              (p) => slugify(p.category) === slugify(current.category),
            ),
          ]
            .filter((p) => p.id !== current.id)
            .map((p) => [p.id, p]),
        ).values(),
      ).slice(0, 4)
    : [];
  const [showTools, setShowTools] = useState(false);
  const subtotal = products.reduce(
    (sum, p) => sum + (cart[p.id] || 0) * p.price,
    0,
  );
  const offline = unavailable.includes(view === "Bag" ? "cart" : "wishlist");
  const bannerProduct = products.find((p) => slugify(p.category) === slug);
  function card(p: Product, detail = false) {
    const saved = wish.includes(p.id);
    return (
      <ProductCard
        key={p.id}
        product={p}
        saved={saved}
        inBag={!detail && view === "Bag"}
        busy={busy}
        quantity={cart[p.id] || 0}
        detail={detail}
        toggle={() => update("wishlist", p, saved)}
        add={() => update("cart", p)}
        remove={() => update("cart", p, true)}
      />
    );
  }
  return (
    <main className="drape" id="top">
      <Navigation
        currentUser={currentUser}
        categories={names}
        saved={wish.length}
        count={Object.values(cart).reduce((a, b) => a + b, 0)}
        browse={browse}
      />
      {theme ? (
        <CategoryBanner theme={theme} info={info} product={bannerProduct} />
      ) : productSlug ? (
        <section className="detailPage">
          <Link href="/#collections">← All products</Link>
          {current ? (
            <ProductDetails
              key={current.id}
              product={current}
              busy={busy}
              saved={wish.includes(current.id)}
              inBag={cart[current.id] || 0}
              toggle={() =>
                update("wishlist", current, wish.includes(current.id))
              }
              add={(selection) => update("cart", current, false, selection)}
            />
          ) : detailError ? (
            <div role="alert">
              {detailError}{" "}
              <button onClick={() => retry((n) => n + 1)}>Retry</button>
            </div>
          ) : (
            <p role="status">Loading product…</p>
          )}
        </section>
      ) : products.length ? (
        <Hero
          products={products}
          paused={paused}
          toggle={() => setPaused(!paused)}
          shop={(id) => {
            const p = products.find((p) => p.id === id);
            if (p) router.push("/product/" + encodeURIComponent(p.slug));
          }}
        />
      ) : (
        <section className="welcome">
          <div style={{ marginBottom: 12 }}>
            <OrmoLogo size="lg" />
          </div>
          <small>ORMO · Everything. One Place.</small>
          <h1>Explore the collections</h1>
          <a href="#collections">Browse all categories ↓</a>
        </section>
      )}
      {productSlug && !showTools ? (
        <section id="collections" aria-label="Related products">
          {current && (
            <>
              <div className="listTitle">
                <h2>Related Products</h2>
              </div>
              {!related.length && (
                <p>
                  No other products in this category yet. Explore other
                  collections below.
                </p>
              )}
              <div className="shelf">
                {(related.length
                  ? related
                  : products.filter((p) => p.id !== current.id).slice(0, 4)
                ).map((p) => card(p))}
              </div>
            </>
          )}
        </section>
      ) : (
        <section id="collections" aria-label="Product listing">
          <div className="listTitle">
            <h2>
              {view === "Bag"
                ? "Shopping cart"
                : view ||
                  names.find((n) => slugify(n) === category) ||
                  "All products"}
            </h2>
          </div>
          <div className="categoryLinks">
            <Link
              href="/#collections"
              aria-current={!category && !view ? "page" : undefined}
              onClick={refreshAll}
            >
              All products
            </Link>
            {themes.map((t) => (
              <Link
                key={t.slug}
                href={"/category/" + t.slug}
                aria-current={category === t.slug ? "page" : undefined}
                onClick={() => {
                  if (slug === t.slug) {
                    setFiltersOpen(false);
                    clear();
                    setView("");
                  }
                }}
              >
                {t.name}
              </Link>
            ))}
          </div>
          <div className="catalogueTools">
            <label className="inlineSearch">
              <Search size={18} />
              <input
                id="find"
                type="search"
                placeholder="Search products"
                aria-label="Search products"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            <button
              aria-expanded={filtersOpen}
              aria-controls="listingFilters"
              onClick={() => setFiltersOpen((open) => !open)}
            >
              {filtersOpen ? "Hide filters" : "Filters & Sort"}
            </button>
          </div>
          <div id="listingFilters" hidden={!filtersOpen}>
            <div className="filterBar">
              <label>
                Category
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  <option value="">All categories</option>
                  {names.map((c) => (
                    <option key={c} value={slugify(c)}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Min ₹
                <input
                  type="number"
                  min="0"
                  placeholder="0"
                  value={min}
                  onChange={(e) => setMin(e.target.value)}
                />
              </label>
              <label>
                Max ₹
                <input
                  type="number"
                  min="0"
                  placeholder="Any"
                  value={max}
                  onChange={(e) => setMax(e.target.value)}
                />
              </label>
              <label>
                Sort by
                <select value={sort} onChange={(e) => setSort(e.target.value)}>
                  <option value="">Newest</option>
                  <option value="low">Price: Low to High</option>
                  <option value="high">Price: High to Low</option>
                  <option value="popular">Popularity</option>
                </select>
              </label>
            </div>
          </div>
          <div className="listTitle">
            <span role="status">
              {invalid
                ? "Enter a valid price range."
                : state === "error"
                  ? ""
                  : state === "loading" || pending
                    ? "Loading products…"
                    : filtered.length +
                      " product" +
                      (filtered.length === 1 ? "" : "s")}
            </span>
            {(query ||
              min ||
              max ||
              sort ||
              category !== (view ? "" : slug)) && (
              <button onClick={() => clear(view ? "" : slug)}>
                Reset filters
              </button>
            )}
          </div>
          {state === "error" ? (
            <>
              <div className="shopMessage" role="alert">
                Products are temporarily unavailable. We’ll retry automatically.
                <button onClick={() => retry((n) => n + 1)}>Try again</button>
              </div>
              <div className="browseTiles" aria-label="Browse categories">
                {themes.map((t) => (
                  <Link href={"/category/" + t.slug} key={t.slug}>
                    <img src={"/showcase/" + t.art + ".png"} alt="" />
                    <span>{t.name} →</span>
                  </Link>
                ))}
              </div>
            </>
          ) : state === "loading" || pending || invalid ? null : (
            <>
              {failed && (
                <div className="shopMessage">
                  Showing matches from the loaded catalogue.{" "}
                  <button onClick={() => repeatSearch((n) => n + 1)}>
                    Retry search
                  </button>
                </div>
              )}
              {view && !currentUser ? (
                <Link href="/login">
                  Sign in to view your {view.toLowerCase()} →
                </Link>
              ) : view && offline ? (
                <div className="shopMessage">
                  Could not load your {view.toLowerCase()}.{" "}
                  <button onClick={() => retry((n) => n + 1)}>Try again</button>
                </div>
              ) : (
                <>
                  {(view || failed) &&
                    sort === "popular" &&
                    !source.some((p) => p.popularity != null) && (
                      <p>
                        Popularity data unavailable. Showing featured order.
                      </p>
                    )}
                  {view === "Bag" && (
                    <p>
                      Cart subtotal · {money(subtotal)}{" "}
                      {subtotal > 0 && (
                        <Link href="/checkout">Proceed to Checkout</Link>
                      )}
                    </p>
                  )}
                  <div className="shelf">{filtered.map((p) => card(p))}</div>
                  {!invalid && !filtered.length && (
                    <p>
                      {!category && !query && !min && !max && !view
                        ? "No products have been published yet."
                        : "No matching products. Try another category or reset the filters."}
                    </p>
                  )}
                </>
              )}
            </>
          )}
        </section>
      )}
      {notice && (
        <div className="shopNotice" role="status">
          {notice}
          <button aria-label="Dismiss" onClick={() => setNotice("")}>
            ×
          </button>
        </div>
      )}
      <footer>
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 10,
            verticalAlign: "middle",
            marginRight: 8,
          }}
        >
          <OrmoLogo size="sm" />
          <span>Everything. One Place.</span>
        </span>{" "}
        ·{" "}
        {["Seller", "Reseller", "Customer", "Admin"].map((label) => {
          const role = label.toUpperCase();
          return (
            <a
              key={role}
              href={
                currentUser?.role === role
                  ? roleHome(role)
                  : "/login?role=" + role
              }
            >
              {label}
            </a>
          );
        })}
        <p>
          <a href="/contact">Contact Us</a> ·{" "}
          <a href="mailto:ormo@inforasoftwares.com">ormo@inforasoftwares.com</a>{" "}
          · © 2026 ORMO · Prices in INR
        </p>
      </footer>
    </main>
  );
}
