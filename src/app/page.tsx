"use client";

import { useEffect, useState } from "react";
import Navigation from '../components/Navigation';
import Hero, {Photo} from '../components/Hero';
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

  const [chosen,choose]=useState<string|null>(null);
  const filtered = products.filter(
    (p) =>
      (chosen===null || p.id===chosen) &&
      (!cat || p.category === cat) &&
      p.name.toLowerCase().includes(query.toLowerCase()) &&
      (view !== "Wishlist" || wish.includes(p.id)) &&
      (view !== "Bag" || cart.includes(p.id)),
  );

  const cartSubtotal = cart.reduce((sum, id) => {
    const item = products.find((p) => p.id === id);
    return sum + (item?.price ?? 0);
  }, 0);

  function browse(category = "", section = "", query = "") {
    choose(null);
    C(category);
    V(section);
    Q(query);
    document.getElementById("collections")?.scrollIntoView();
  }

  return (
    <main className="drape" id="top">
      <Navigation currentUser={currentUser} categories={categories}
        saved={wish.length} count={cart.length} browse={browse}/>
      <Hero key={cat+view} products={filtered} paused={paused} toggle={()=>P(!paused)}
        shop={id=>{browse("", "Selected product");choose(id)}}/>
      <section id="collections">
        <h2>{view || cat || "New arrivals"}</h2>
        <label className="find"><Search size={18}/>
          <input id="find" placeholder="Search products" aria-label="Search products"
            value={query} onChange={e=>{choose(null);Q(e.target.value);V("Search");C("")}}/>
        </label>
        <div className="chips">
          <button aria-pressed={!cat&&!view} onClick={()=>browse()}>All</button>
          {categories.map(c=><button key={c} aria-pressed={cat===c}
            onClick={()=>browse(c===cat?"":c)}>{c}</button>)}
        </div>
        {view==="Bag" && <p>Subtotal: {money(cartSubtotal)}</p>}
        <div className="shelf">
          {filtered.map(p=>{
            const saved=wish.includes(p.id);
            const qty=cart.filter(id=>id===p.id).length;
            return <article key={p.id}>
              <Photo product={p} lazy/>
              <button className="save" aria-pressed={saved} aria-label={"Save "+p.name}
                onClick={()=>W(saved?wish.filter(id=>id!==p.id):[...wish,p.id])}>
                <Heart fill={saved?"currentColor":"none"}/>
              </button>
              <div className="details">
                <small>{p.category}</small>
                <h3>{p.name}</h3>
                <strong>{money(p.price)}</strong>{" "}
                {p.original>p.price&&<del>{money(p.original)}</del>}
                <div className="quantity">
                  {view==="Bag"&&<>
                    <button aria-label={"Remove one "+p.name}
                      onClick={()=>B(cart.filter((_,i)=>i!==cart.indexOf(p.id)))}>−</button>
                    <span>{qty}</span>
                  </>}
                  <button onClick={()=>B([...cart,p.id])} aria-label={"Add "+p.name+" to bag"}>
                    {view==="Bag"?"+":"Add to bag"}
                  </button>
                </div>
              </div>
            </article>;
          })}
        </div>
        {!filtered.length&&<p>No products found.</p>}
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
import './showroom.css';
