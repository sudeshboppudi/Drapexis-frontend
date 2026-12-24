"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { roleHome } from "../lib/roleHome";
import Purchase from "./Purchase";
import Navigation from "./Navigation";
import {
  getStoredToken,
  loginUser,
  registerUser,
  type AuthUser,
} from "../lib/api";
import { money, slugify, themes, type Product } from "../lib/catalogue";
import {
  request,
  readCollection,
  setWishlist,
  savedProducts,
} from "../lib/shopApi";
import "../app/showroom.css";
import "../app/customer.css";
import { OrmoLogo } from "./OrmoLogo";

type Address = {
  id: string;
  fullName: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  pincode: string;
  isDefault: boolean;
};
type Profile = AuthUser & { phone?: string; addresses: Address[] };
type Submit = FormEvent<HTMLFormElement>;
function field(data: FormData, name: string) {
  return String(data.get(name) ?? "").trim();
}
const phone = {
  type: "tel",
  required: true,
  pattern: "[+]?[0-9]{7,15}",
  title: "Enter 7–15 digits, optionally starting with +",
};
function destination() {
  const path = new URLSearchParams(location.search).get("next") || "";
  return /^\/(?:cart|checkout|orders|profile|wishlist|category\/[\w-]+|product\/[\w-]+)?(?:#[\w-]+)?$/.test(
    path,
  )
    ? path
    : "/profile";
}

function Access({ register }: { register: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [next, setNext] = useState("");
  const [account, setAccount] = useState("CUSTOMER");
  useEffect(() => {
    const role = new URLSearchParams(location.search)
      .get("role")
      ?.toUpperCase();
    if (
      role &&
      ["SELLER", "RESELLER", "ADMIN"].includes(role) &&
      !(register && role === "ADMIN")
    )
      setAccount(role);
    setNext("?next=" + encodeURIComponent(destination()));
  }, [register]);
  async function submit(event: Submit) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const email = field(data, "email").toLowerCase();
    const password = String(data.get("password"));
    setBusy(true);
    setError("");
    let created = false;
    try {
      if (register) {
        const role = field(data, "role") as "CUSTOMER" | "SELLER" | "RESELLER";
        const name = field(data, "name");
        const address = field(data, "address");
        if (role === "RESELLER" && !address)
          throw new Error("Enter your store address.");
        const body = {
          email,
          password,
          role,
          name,
          phone: field(data, "phone"),
          ...(role === "SELLER"
            ? { businessName: name }
            : role === "RESELLER"
              ? { address }
              : {}),
        };
        if (!body.name) throw new Error("Enter your full name.");
        await registerUser(body);
        created = true;
        if (role !== "CUSTOMER") {
          location.replace("/login?approval=1&role=" + role);
          return;
        }
      }
      const { user, token } = await loginUser(email, password);
      if (!token || !user?.role)
        throw new Error("Sign-in failed. Please try again.");
      location.replace(
        user.role === "CUSTOMER" ? destination() : roleHome(user.role),
      );
    } catch (err) {
      setError(
        created
          ? "Account created. Sign in to continue."
          : err instanceof TypeError
            ? "Cannot reach the server. Please retry."
            : err instanceof Error
              ? err.message
              : "Please try again.",
      );
      setBusy(false);
    }
  }
  const [approval, setApproval] = useState(false);
  useEffect(() => setApproval(location.search.includes("approval=1")), []);
  return (
    <div className="cxAccess">
      <a href="/" className="brand" aria-label="ORMO home">
        <OrmoLogo size="sm" />
      </a>
      <form method="post" onSubmit={submit} className="cxPanel">
        <small>{account.toLowerCase()} account</small>
        <h1>{register ? "Create account" : "Welcome back"}</h1>
        {approval && <p role="status">Registration submitted for approval.</p>}
        {register && (
          <>
            <label>
              Account type
              <select
                name="role"
                value={account}
                onChange={(e) => setAccount(e.target.value)}
              >
                <option value="CUSTOMER">Customer</option>
                <option value="SELLER">Seller</option>
                <option value="RESELLER">Reseller</option>
              </select>
            </label>
            <label>
              {account === "SELLER" ? "Store / business name" : "Full name"}
              <input
                required
                name="name"
                autoComplete={account === "SELLER" ? "organization" : "name"}
              />
            </label>
            {account === "RESELLER" && (
              <label>
                Store address
                <input required name="address" autoComplete="street-address" />
              </label>
            )}
            <label>
              Phone
              <input {...phone} name="phone" autoComplete="tel" />
            </label>
          </>
        )}
        <label>
          Email
          <input type="email" required name="email" autoComplete="email" />
        </label>
        <label>
          Password
          <input
            type="password"
            required
            name="password"
            minLength={register ? 8 : undefined}
            placeholder={register ? "At least 8 characters" : undefined}
            autoComplete={register ? "new-password" : "current-password"}
          />
        </label>
        {error && <p role="alert">{error}</p>}
        <button disabled={busy || !next} className="cxPrimary">
          {busy ? "Please wait…" : register ? "Create account" : "Login"}
        </button>
        {next && account !== "ADMIN" && (
          <Link
            href={
              (register ? "/login" : "/register") + next + "&role=" + account
            }
          >
            {register ? "Already registered? Login" : "Create an account"}
          </Link>
        )}
      </form>
    </div>
  );
}

function WishCard({
  product: p,
  busy,
  act,
  moved,
}: {
  moved: boolean;
  product: Product;
  busy: boolean;
  act: (p: Product, selection?: { size?: string; color?: string }) => void;
}) {
  const [size, setSize] = useState(p.sizes[0]);
  const [color, setColor] = useState(p.colours[0]);
  const sold = p.stock === 0 || p.available === false;
  return (
    <article className="cxPanel">
      {p.image && <img src={p.image} alt={p.name} />}
      <small>{p.category}</small>
      <h2>{p.name}</h2>
      <strong>{money(p.price)}</strong>
      {p.sizes.length > 0 && (
        <label>
          Size
          <select value={size} onChange={(e) => setSize(e.target.value)}>
            {p.sizes.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
      )}
      {p.colours.length > 0 && (
        <label>
          Colour
          <select value={color} onChange={(e) => setColor(e.target.value)}>
            {p.colours.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
      )}
      <button
        className="cxPrimary"
        disabled={busy || sold || moved}
        onClick={() => act(p, { size, color })}
      >
        {moved ? "Added to cart" : sold ? "Out of stock" : "Move to Cart"}
      </button>
      <div>
        <button disabled={busy} onClick={() => act(p)}>
          Remove
        </button>
        <Link href={"/product/" + encodeURIComponent(p.slug)}>
          View Product
        </Link>
      </div>
    </article>
  );
}

export default function Customer({ page }: { page: string }) {
  const access = page === "login" || page === "register";
  const wishlist = page === "wishlist";
  const [user, setUser] = useState<Profile>();
  const [items, setItems] = useState<Product[]>([]);
  const [count, setCount] = useState(0);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [editing, edit] = useState<Address | null>();
  const [retry, reload] = useState(0);
  const [moved, setMoved] = useState<string[]>([]);
  useEffect(() => {
    if (access) return;
    if (!getStoredToken()) {
      location.replace("/login?next=/" + page);
      return;
    }
    let active = true;
    setError("");
    async function load() {
      const { user } = await request(
        "/customer/profile",
        undefined,
        "GET",
        undefined,
        true,
      );
      if (!active) return;
      if (!user) {
        location.replace("/login");
        return;
      }
      if (page !== "wishlist" && user.role !== "CUSTOMER") {
        location.replace(roleHome(user.role));
        return;
      }
      const [products, bag] = await Promise.allSettled([
        savedProducts(),
        readCollection("cart"),
      ]);
      if (!active) return;
      if (products.status === "fulfilled") setItems(products.value);
      else if (wishlist) throw new Error("Wishlist unavailable");
      else setError("Could not load the wishlist count.");
      if (bag.status === "fulfilled")
        setCount(bag.value.reduce((sum, item) => sum + item.quantity, 0));
      setUser(user);
    }
    load().catch(() => {
      if (active) setError("Unable to load your account. Please try again.");
    });
    return () => {
      active = false;
    };
  }, [access, page, retry, wishlist]);
  if (access)
    return (
      <main className="drape cx">
        <Access register={page === "register"} />
      </main>
    );
  if (!user)
    return (
      <main className="drape cx cxAccess">
        {error ? (
          <div role="alert">
            {error}
            <button onClick={() => reload((n) => n + 1)}>Retry</button>
          </div>
        ) : (
          <p role="status">Loading account…</p>
        )}
      </main>
    );

  async function perform(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setMessage("");
    setError("");
    try {
      await action();
    } catch {
      setError(
        "Could not confirm the update. Refresh to check before retrying.",
      );
    } finally {
      setBusy(false);
    }
  }
  function saveProfile(event: Submit) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const name = field(data, "name");
    if (!name) {
      setError("Enter your full name.");
      return;
    }
    perform(async () => {
      const result = await request(
        "/customer/profile",
        undefined,
        "PUT",
        { name, phone: field(data, "phone") },
        true,
      );
      setUser((old) => ({ ...old, ...result.user }));
      setMessage("Profile saved.");
    });
  }
  function saveAddress(event: Submit) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const body = Object.fromEntries(
      Array.from(data, ([key, value]) => [key, String(value).trim()]),
    );
    if (
      ["fullName", "line1", "city", "state", "pincode"].some(
        (key) => !body[key],
      )
    ) {
      setError("Complete the required address fields.");
      return;
    }
    perform(async () => {
      const { address } = await request(
        "/customer/addresses",
        undefined,
        "POST",
        { ...body, isDefault: data.has("isDefault") },
        true,
      );
      if (!address?.id) throw new Error();
      let replaced = false;
      if (editing && address.id !== editing.id) {
        try {
          await request(
            "/customer/addresses/" + encodeURIComponent(editing.id),
            undefined,
            "DELETE",
            undefined,
            true,
          );
          replaced = true;
        } catch {
          setError("New address saved. The previous address may still appear.");
        }
      }
      setUser(
        (old) =>
          old && {
            ...old,
            addresses: [
              address,
              ...old.addresses
                .filter((a) => !replaced || a.id !== editing?.id)
                .map((a) =>
                  address.isDefault ? { ...a, isDefault: false } : a,
                ),
            ],
          },
      );
      edit(undefined);
      setMessage("Address saved.");
    });
  }
  function act(p: Product, selection?: { size?: string; color?: string }) {
    perform(async () => {
      if (selection) {
        await request(
          "/cart/add",
          undefined,
          "POST",
          { productId: p.id, quantity: 1, ...selection },
          true,
        );
        setCount((n) => n + 1);
        setMoved((ids) => [...ids, p.id]);
      }
      try {
        await setWishlist(p.id, true);
      } catch {
        setError(
          selection
            ? "Added to cart. Use Remove to finish removing it from your wishlist."
            : "Could not remove this item. Please retry.",
        );
        return;
      }
      setItems((previous) => previous.filter((item) => item.id !== p.id));
      setMessage(
        p.name +
          (selection ? " moved to your cart." : " removed from your wishlist."),
      );
    });
  }
  return (
    <main className="drape cx">
      <Navigation
        currentUser={user}
        categories={themes.map((t) => t.name)}
        saved={items.length}
        count={count}
        browse={(category, section) =>
          location.assign(
            category
              ? "/category/" + slugify(category)
              : section === "Search"
                ? "/#search"
                : "/#collections",
          )
        }
      />
      <div className="cxBody">
        <small>My account</small>
        <h1>
          {
            {
              cart: "Shopping bag",
              checkout: "Checkout",
              orders: "My Orders",
              wishlist: "My wishlist",
              profile: "My profile",
            }[page]
          }
        </h1>
        <div className="cxTabs">
          {[
            ["profile", "Profile"],
            ["wishlist", "Wishlist (" + items.length + ")"],
            ["cart", "Bag (" + count + ")"],
            ["orders", "My Orders"],
            ...((page === "profile" &&
              location.search.includes("return=checkout")) ||
            page === "checkout"
              ? [["checkout", "Checkout"]]
              : []),
          ].map(([path, label]) => (
            <Link
              key={path}
              aria-current={page === path ? "page" : undefined}
              href={"/" + path}
            >
              {label}
            </Link>
          ))}
          <a href="/#collections">Continue shopping</a>
        </div>
        {error && <p role="alert">{error}</p>}
        {message && <p role="status">{message}</p>}
        {["cart", "orders", "checkout"].includes(page) ? (
          <Purchase
            page={page}
            userId={user.id}
            addresses={user.addresses}
            setCount={setCount}
          />
        ) : wishlist ? (
          items.length ? (
            <div className="cxGrid">
              {items.map((p) => (
                <WishCard
                  key={p.id}
                  product={p}
                  busy={busy}
                  moved={moved.includes(p.id)}
                  act={act}
                />
              ))}
            </div>
          ) : (
            <p>
              Your wishlist is empty. Select the heart on a product to save it
              here.
            </p>
          )
        ) : (
          <div className="cxGrid">
            <form method="post" className="cxPanel" onSubmit={saveProfile}>
              <h2>Personal details</h2>
              <label>
                Full name
                <input
                  required
                  name="name"
                  defaultValue={user.name || user.fullName}
                />
              </label>
              <label>
                Email
                <input readOnly type="email" value={user.email} />
              </label>
              <label>
                Phone
                <input
                  {...phone}
                  name="phone"
                  defaultValue={user.phone || ""}
                />
              </label>
              <button disabled={busy} className="cxPrimary">
                {busy ? "Saving…" : "Save profile"}
              </button>
            </form>
            <section className="cxPanel">
              <h2>Saved addresses</h2>
              {!user.addresses.length && <p>No saved addresses yet.</p>}
              {user.addresses.map((a) => (
                <div className="cxAddress" key={a.id}>
                  <strong>{a.fullName}</strong>{" "}
                  {a.isDefault && <small>Default</small>}
                  <p>
                    {[a.line1, a.line2, a.city, a.state, a.pincode]
                      .filter(Boolean)
                      .join(", ")}
                  </p>
                  <p>{a.phone}</p>
                  <button disabled={busy} onClick={() => edit(a)}>
                    Edit address
                  </button>
                </div>
              ))}
              {editing === undefined ? (
                <button className="cxPrimary" onClick={() => edit(null)}>
                  Add address
                </button>
              ) : (
                <form
                  method="post"
                  onSubmit={saveAddress}
                  key={editing?.id || "new"}
                >
                  <h2>{editing ? "Edit address" : "New address"}</h2>
                  <label>
                    Recipient
                    <input
                      name="fullName"
                      required
                      defaultValue={editing?.fullName || user.name}
                    />
                  </label>
                  <label>
                    Phone
                    <input
                      {...phone}
                      name="phone"
                      defaultValue={editing?.phone || user.phone || ""}
                    />
                  </label>
                  <label>
                    Street address
                    <input
                      required
                      name="line1"
                      defaultValue={editing?.line1}
                    />
                  </label>
                  <label>
                    Apartment or landmark (optional)
                    <input name="line2" defaultValue={editing?.line2 || ""} />
                  </label>
                  <label>
                    City
                    <input required name="city" defaultValue={editing?.city} />
                  </label>
                  <label>
                    State
                    <input
                      required
                      name="state"
                      defaultValue={editing?.state}
                    />
                  </label>
                  <label>
                    PIN code
                    <input
                      required
                      name="pincode"
                      inputMode="numeric"
                      pattern="[0-9]{6}"
                      defaultValue={editing?.pincode}
                    />
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      name="isDefault"
                      defaultChecked={
                        editing?.isDefault ?? !user.addresses.length
                      }
                    />{" "}
                    Default address
                  </label>
                  <button className="cxPrimary" disabled={busy}>
                    Save address
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => edit(undefined)}
                  >
                    Cancel
                  </button>
                </form>
              )}
            </section>
          </div>
        )}
      </div>
    </main>
  );
}
