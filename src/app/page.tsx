"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { Heart, Search, ShoppingBag } from "lucide-react";
import {
  categories as mockCategories,
  products as mockProducts,
  money,
} from "../data/mockData";

import {
  AuthUser,
  clearStoredToken,
  fetchCurrentUser,
  fetchStorefrontData,
  getStoredToken,
  UIProduct,
} from "../lib/api";

const Scene = dynamic(() => import("../components/Scene"), {
  ssr: false,
  loading: () => <p>Loading 3D scene…</p>,
});

export default function Home() {
  const [categories, setCategories] = useState<string[]>(mockCategories);
  const [products, setProducts] = useState<UIProduct[]>(
    mockProducts.map((p) => ({ ...p, id: String(p.id) })),
  );
  const [isLive, setIsLive] = useState(false);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);

  const [query, Q] = useState(""),
    [cat, C] = useState(""),
    [wish, W] = useState<string[]>([]),
    [cart, B] = useState<string[]>([]),
    [view, V] = useState(""),
    [paused, P] = useState(false);

  useEffect(() => {
    fetchStorefrontData()
      .then((data) => {
        if (data.categories.length) setCategories(data.categories);
        if (data.products.length) setProducts(data.products);
        setIsLive(true);
      })
      .catch((err) => {
        console.warn("Backend unreachable, using mock data:", err);
      });

    const token = getStoredToken();
    if (token) {
      fetchCurrentUser(token)
        .then((u) => setCurrentUser(u))
        .catch(() => {
          clearStoredToken();
          setCurrentUser(null);
        });
    }
  }, []);

  const filtered = products.filter(
    (p) =>
      (!cat || p.category === cat) &&
      p.name.toLowerCase().includes(query.toLowerCase()) &&
      (view !== "Wishlist" || wish.includes(p.id)) &&
      (view !== "Bag" || cart.includes(p.id)),
  );

  const cartSubtotal = cart.reduce((sum, id) => {
    const item = products.find((p) => p.id === id);
    return sum + (item?.price ?? 0);
  }, 0);

  return (
    <main>
      <aside>DRAPEXIS • SHOPPING IN A NEW DIMENSION</aside>
      <header>
        <a className="logo" href="/">
          DRAPEXIS
        </a>
        <label className="search">
          <Search size={18} />
          <input
            placeholder="Search products"
            value={query}
            onChange={(e) => {
              Q(e.target.value);
              V("");
            }}
          />
        </label>
        <button onClick={() => V(view === "Wishlist" ? "" : "Wishlist")}>
          <Heart /> {wish.length}
        </button>
        <button onClick={() => V(view === "Bag" ? "" : "Bag")}>
          <ShoppingBag /> {cart.length}
        </button>
        {currentUser ? (
          <a href={`/${currentUser.role.toLowerCase()}`}>
            {currentUser.name || currentUser.fullName || currentUser.role}
          </a>
        ) : (
          <a href="/login">Login</a>
        )}
      </header>
      <nav>
        {categories.map((c) => (
          <button
            key={c}
            onClick={() => {
              C(cat === c ? "" : c);
              V("");
              document.getElementById("collections")?.scrollIntoView();
            }}
          >
            {c}
          </button>
        ))}
      </nav>
      <section className="hero">
        <div>
          <small>THE DRAPEXIS COLLECTION</small>
          <h1>
            Discover your
            <br />
            next dimension.
          </h1>
          <p>Fashion, technology and everyday essentials.</p>
          <p>Collections from ₹599</p>
          <a className="cta" href="#collections">
            Explore collections →
          </a>
        </div>
        <div>
          <div className="scene">
            <Scene paused={paused} />
          </div>
          <p className="hint">
            Drag to rotate · Scroll to zoom{" "}
            <button onClick={() => P(!paused)}>
              {paused ? "Play" : "Pause"}
            </button>
          </p>
        </div>
      </section>
      <section id="collections">
        <small>EXPLORE DRAPEXIS</small>
        <h2>{view || cat || "Shop by category"}</h2>
        <div className="categories">
          {categories.map((c) => (
            <button
              key={c}
              onClick={() => {
                C(cat === c ? "" : c);
                V("");
              }}
            >
              {c}
            </button>
          ))}
        </div>
        <button
          onClick={() => {
            C("");
            Q("");
            V("");
          }}
        >
          Show all products
        </button>
        {view === "Bag" && <p>Subtotal: {money(cartSubtotal)}</p>}
        {(view || cat || query
          ? [view || cat || "Search results"]
          : [
              "Featured products",
              "Trending products",
              "New arrivals",
              "Best sellers",
              "Special offers",
            ]
        ).map((title, i) => (
          <div key={title}>
            <h2>{title}</h2>
            <div className="grid">
              {(view || cat || query
                ? filtered
                : filtered.slice((i % 2) * 4, (i % 2) * 4 + 4)
              ).map((p) => (
                <article key={p.id}>
                  <img src={p.image} alt={p.name} loading="lazy" />
                  <small>{p.category}</small>
                  <h3>{p.name}</h3>
                  <p>
                    {money(p.price)} <del>{money(p.original)}</del>
                  </p>
                  <button
                    aria-label="Toggle wishlist"
                    onClick={() =>
                      W(
                        wish.includes(p.id)
                          ? wish.filter((x) => x !== p.id)
                          : [...wish, p.id],
                      )
                    }
                  >
                    {wish.includes(p.id) ? "♥" : "♡"}
                  </button>{" "}
                  <button
                    className="cta"
                    onClick={() =>
                      B(
                        view === "Bag"
                          ? cart.filter((x) => x !== p.id)
                          : [...cart, p.id],
                      )
                    }
                  >
                    {view === "Bag" ? "Remove" : "Add to bag"}
                  </button>
                </article>
              ))}
            </div>
            {!filtered.length && <p>No products found.</p>}
          </div>
        ))}
      </section>
      <footer>
        DRAPEXIS · <a href="/seller">Seller</a> ·{" "}
        <a href="/reseller">Reseller</a> · <a href="/customer">Customer</a> ·{" "}
        <a href="/admin">Admin</a>
        <p>
          {isLive ? "Live API connected" : "Demo catalogue"} • Prices in INR
        </p>
      </footer>
    </main>
  );
}
