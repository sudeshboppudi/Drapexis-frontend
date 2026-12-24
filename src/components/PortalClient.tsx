"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AuthUser,
  clearStoredToken,
  fetchCurrentUser,
  getStoredToken,
  loginUser,
  registerUser,
} from "../lib/api";
import { OrmoLogo } from "./OrmoLogo";

const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api"
).replace(/\/$/, "");

const ROLE_LABELS: Record<string, string> = {
  login: "Login",
  register: "Create Account",
  customer: "Customer Portal",
  seller: "Seller Portal",
  reseller: "Reseller Portal",
  admin: "Admin Portal",
};

async function authFetch(path: string, options: RequestInit = {}) {
  const token = getStoredToken();
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok)
    throw new Error(data.message || `Request failed (${res.status})`);
  return data;
}

export default function PortalClient({ portal }: { portal: string }) {
  const router = useRouter();

  // Auth form states
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"CUSTOMER" | "SELLER" | "RESELLER">(
    "CUSTOMER",
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Session states
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loadingUser, setLoadingUser] = useState(
    !["login", "register"].includes(portal),
  );

  // Dashboard data states
  const [dashLoading, setDashLoading] = useState(false);
  const [dashMsg, setDashMsg] = useState("");

  // Customer states
  const [profileName, setProfileName] = useState("");
  const [profilePhone, setProfilePhone] = useState("");
  const [wishlist, setWishlist] = useState<any[]>([]);

  // Seller states
  const [sellerDash, setSellerDash] = useState<any>(null);
  const [sellerProducts, setSellerProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [newProd, setNewProd] = useState({
    name: "",
    categoryId: "",
    originalPrice: "",
    sellingPrice: "",
    stock: "10",
    description: "",
  });

  // Reseller states
  const [resellerDash, setResellerDash] = useState<any>(null);
  const [resellerLinks, setResellerLinks] = useState<any[]>([]);
  const [catalogProducts, setCatalogProducts] = useState<any[]>([]);
  const [selectedProductId, setSelectedProductId] = useState("");
  const [margin, setMargin] = useState("150");

  useEffect(() => {
    if (["login", "register"].includes(portal)) return;

    const token = getStoredToken();
    if (!token) {
      setLoadingUser(false);
      return;
    }

    fetchCurrentUser(token)
      .then((u) => setUser(u))
      .catch(() => {
        clearStoredToken();
        setUser(null);
      })
      .finally(() => setLoadingUser(false));
  }, [portal]);

  // Load role-specific dashboard data once authenticated
  useEffect(() => {
    if (!user || user.role.toLowerCase() !== portal) return;

    async function loadPortalData() {
      setDashLoading(true);
      setDashMsg("");
      try {
        if (portal === "customer") {
          const [profRes, wishRes] = await Promise.all([
            authFetch("/customer/profile"),
            authFetch("/wishlist"),
          ]);
          setProfileName(profRes.user?.name || "");
          setProfilePhone(profRes.user?.phone || "");
          setWishlist(wishRes.wishlist || []);
        } else if (portal === "seller") {
          const [dashRes, prodRes, catRes] = await Promise.all([
            authFetch("/seller/dashboard"),
            authFetch("/seller/products"),
            authFetch("/categories"),
          ]);
          setSellerDash(dashRes);
          setSellerProducts(prodRes.products || []);
          const cats = catRes.categories || [];
          setCategories(cats);
          if (cats.length && !newProd.categoryId) {
            setNewProd((prev) => ({ ...prev, categoryId: cats[0].id }));
          }
        } else if (portal === "reseller") {
          const [dashRes, linksRes, prodRes] = await Promise.all([
            authFetch("/reseller/dashboard"),
            authFetch("/reseller/links"),
            authFetch("/products?limit=20"),
          ]);
          setResellerDash(dashRes);
          setResellerLinks(linksRes.links || []);
          const prods = prodRes.products || [];
          setCatalogProducts(prods);
          if (prods.length && !selectedProductId) {
            setSelectedProductId(prods[0].id);
          }
        }
      } catch (err: any) {
        setDashMsg(err.message || "Failed to load dashboard data");
      } finally {
        setDashLoading(false);
      }
    }

    loadPortalData();
  }, [user, portal]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSuccess("");
    setSubmitting(true);
    try {
      const { user: loggedInUser } = await loginUser(email, password);
      const target = (loggedInUser.role || "customer").toLowerCase();
      router.push(`/${target}`);
    } catch (err: any) {
      setError(err.message || "Invalid email or password");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSuccess("");
    setSubmitting(true);
    try {
      const res = await registerUser({ name, email, password, role });
      if (res.token && res.user?.role) {
        router.push(`/${res.user.role.toLowerCase()}`);
      } else {
        setSuccess(
          res.message ||
            "Account created! If you registered as a Seller or Reseller, wait for Admin approval before logging in.",
        );
      }
    } catch (err: any) {
      setError(err.message || "Could not create account");
    } finally {
      setSubmitting(false);
    }
  }

  function handleLogout() {
    clearStoredToken();
    setUser(null);
    router.push("/login");
  }

  // Customer actions
  async function handleProfileSave(e: React.FormEvent) {
    e.preventDefault();
    setDashMsg("");
    try {
      await authFetch("/customer/profile", {
        method: "PUT",
        body: JSON.stringify({ name: profileName, phone: profilePhone }),
      });
      setDashMsg("Profile updated.");
    } catch (err: any) {
      setDashMsg(err.message);
    }
  }

  async function handleRemoveWishlist(productId: string) {
    try {
      await authFetch(`/wishlist/${productId}`, { method: "DELETE" });
      setWishlist((prev) => prev.filter((w) => w.productId !== productId));
    } catch (err: any) {
      setDashMsg(err.message);
    }
  }

  // Seller action
  async function handleCreateProduct(e: React.FormEvent) {
    e.preventDefault();
    setDashMsg("");
    try {
      const res = await authFetch("/seller/products", {
        method: "POST",
        body: JSON.stringify({
          ...newProd,
          originalPrice: Number(newProd.originalPrice),
          sellingPrice: Number(newProd.sellingPrice),
          stock: Number(newProd.stock),
          images: ["/showcase/shirt.png"],
          sizes: ["M", "L"],
          colors: ["Black"],
        }),
      });
      setSellerProducts((prev) => [res.product, ...prev]);
      setNewProd((prev) => ({
        ...prev,
        name: "",
        originalPrice: "",
        sellingPrice: "",
        description: "",
      }));
      setDashMsg("Product submitted for Admin approval!");
    } catch (err: any) {
      setDashMsg(err.message);
    }
  }

  // Reseller action
  async function handleCreateLink(e: React.FormEvent) {
    e.preventDefault();
    setDashMsg("");
    try {
      const res = await authFetch("/reseller/links", {
        method: "POST",
        body: JSON.stringify({
          productId: selectedProductId,
          estimatedMargin: Number(margin),
        }),
      });
      setResellerLinks((prev) => [res.link, ...prev]);
      setDashMsg(`Resell link created: ${res.shareUrl}`);
    } catch (err: any) {
      setDashMsg(err.message);
    }
  }

  const inputStyle: React.CSSProperties = {
    width: "100%",
    padding: "10px 12px",
    border: "1px solid #d4d0c8",
    background: "#fff",
    fontSize: "14px",
    marginTop: "6px",
  };

  const buttonStyle: React.CSSProperties = {
    padding: "10px 18px",
    background: "#111",
    color: "#fff",
    border: "none",
    cursor: "pointer",
    fontSize: "14px",
    marginTop: "10px",
  };

  const cardStyle: React.CSSProperties = {
    border: "1px solid #e5e2dc",
    padding: "18px",
    background: "#fff",
  };

  const isDashboardView =
    !["login", "register"].includes(portal) &&
    user &&
    user.role.toLowerCase() === portal;

  return (
    <main
      style={{
        padding: "4% 5%",
        maxWidth: isDashboardView ? "960px" : "520px",
        margin: "0 auto",
      }}
    >
      <span style={{ display: "inline-flex", alignItems: "center", gap: 10 }}>
        ← <OrmoLogo size="sm" />
      </span>

      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "12px",
          margin: "20px 0 16px",
        }}
      >
        <h1
          style={{
            fontSize: "38px",
            fontFamily: "Georgia, serif",
            margin: 0,
          }}
        >
          {ROLE_LABELS[portal] || portal}
        </h1>
        {isDashboardView && (
          <button
            onClick={handleLogout}
            style={{ ...buttonStyle, marginTop: 0 }}
          >
            Logout
          </button>
        )}
      </div>

      {portal === "login" && (
        <form
          onSubmit={handleLogin}
          style={{ display: "flex", flexDirection: "column", gap: "14px" }}
        >
          <label style={{ fontSize: "14px" }}>
            Email
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@ormo.com"
              style={inputStyle}
            />
          </label>
          <label style={{ fontSize: "14px" }}>
            Password
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              style={inputStyle}
            />
          </label>
          {error && (
            <p style={{ color: "#b91c1c", fontSize: "14px" }}>{error}</p>
          )}
          <button type="submit" disabled={submitting} style={buttonStyle}>
            {submitting ? "Signing in..." : "Sign in"}
          </button>
          <p style={{ fontSize: "14px", marginTop: "8px" }}>
            New to ORMO?{" "}
            <Link
              href="/register"
              style={{ textDecoration: "underline", color: "#111" }}
            >
              Create an account →
            </Link>
          </p>
        </form>
      )}

      {portal === "register" && (
        <form
          onSubmit={handleRegister}
          style={{ display: "flex", flexDirection: "column", gap: "14px" }}
        >
          <label style={{ fontSize: "14px" }}>
            Full Name
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your Full Name"
              style={inputStyle}
            />
          </label>
          <label style={{ fontSize: "14px" }}>
            Email
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@ormo.com"
              style={inputStyle}
            />
          </label>
          <label style={{ fontSize: "14px" }}>
            Password
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              style={inputStyle}
            />
          </label>
          <label style={{ fontSize: "14px" }}>
            Account Role
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as any)}
              style={inputStyle}
            >
              <option value="CUSTOMER">Customer</option>
              <option value="SELLER">Seller (requires Admin approval)</option>
              <option value="RESELLER">
                Reseller (requires Admin approval)
              </option>
            </select>
          </label>
          {error && (
            <p style={{ color: "#b91c1c", fontSize: "14px" }}>{error}</p>
          )}
          {success && (
            <p style={{ color: "#15803d", fontSize: "14px" }}>{success}</p>
          )}
          <button type="submit" disabled={submitting} style={buttonStyle}>
            {submitting ? "Creating account..." : "Create account"}
          </button>
          <p style={{ fontSize: "14px", marginTop: "8px" }}>
            Already have an account?{" "}
            <Link
              href="/login"
              style={{ textDecoration: "underline", color: "#111" }}
            >
              Sign in →
            </Link>
          </p>
        </form>
      )}

      {!["login", "register"].includes(portal) && (
        <div style={{ marginTop: "12px", fontSize: "15px", lineHeight: 1.6 }}>
          {loadingUser ? (
            <p>Checking your session...</p>
          ) : !user ? (
            <div>
              <p>Please sign in to access the {ROLE_LABELS[portal]}.</p>
              <Link href="/login">
                <button style={buttonStyle}>Go to Login →</button>
              </Link>
            </div>
          ) : user.role.toLowerCase() !== portal ? (
            <div>
              <p>
                You are signed in as <strong>{user.email}</strong> ({user.role}
                ), which does not match this portal.
              </p>
              <Link href={`/${user.role.toLowerCase()}`}>
                <button style={buttonStyle}>
                  Go to your {user.role} portal →
                </button>
              </Link>
            </div>
          ) : (
            <div
              style={{ display: "flex", flexDirection: "column", gap: "20px" }}
            >
              <div style={cardStyle}>
                <strong>
                  Welcome, {user.name || user.fullName || user.email}
                </strong>{" "}
                <span style={{ color: "#555", fontSize: "13px" }}>
                  ({user.email} • {user.role})
                </span>
                {dashMsg && (
                  <p
                    style={{
                      margin: "10px 0 0",
                      color: "#15803d",
                      fontSize: "14px",
                    }}
                  >
                    {dashMsg}
                  </p>
                )}
              </div>

              {dashLoading && <p>Loading dashboard...</p>}

              {/* CUSTOMER PORTAL (Day 5) */}
              {portal === "customer" && !dashLoading && (
                <>
                  <form onSubmit={handleProfileSave} style={cardStyle}>
                    <h2 style={{ marginTop: 0, fontSize: "20px" }}>
                      My Profile
                    </h2>
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "1fr 1fr",
                        gap: "12px",
                      }}
                    >
                      <label style={{ fontSize: "13px" }}>
                        Name
                        <input
                          value={profileName}
                          onChange={(e) => setProfileName(e.target.value)}
                          style={inputStyle}
                        />
                      </label>
                      <label style={{ fontSize: "13px" }}>
                        Phone
                        <input
                          value={profilePhone}
                          onChange={(e) => setProfilePhone(e.target.value)}
                          style={inputStyle}
                        />
                      </label>
                    </div>
                    <button type="submit" style={buttonStyle}>
                      Save Profile
                    </button>
                  </form>

                  <div style={cardStyle}>
                    <h2 style={{ marginTop: 0, fontSize: "20px" }}>
                      My Wishlist ({wishlist.length})
                    </h2>
                    {wishlist.length === 0 ? (
                      <p style={{ color: "#666", fontSize: "14px" }}>
                        No saved products yet.
                      </p>
                    ) : (
                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns:
                            "repeat(auto-fill, minmax(220px, 1fr))",
                          gap: "12px",
                        }}
                      >
                        {wishlist.map((w) => (
                          <div
                            key={w.id}
                            style={{
                              border: "1px solid #eee",
                              padding: "12px",
                            }}
                          >
                            <strong>{w.product?.name}</strong>
                            <p style={{ margin: "4px 0", fontSize: "14px" }}>
                              ₹{w.product?.sellingPrice}
                            </p>
                            <div style={{ display: "flex", gap: "8px" }}>
                              <Link
                                href={`/product/${w.product?.slug}`}
                                style={{ fontSize: "13px", color: "#111" }}
                              >
                                View →
                              </Link>
                              <button
                                onClick={() =>
                                  handleRemoveWishlist(w.productId)
                                }
                                style={{
                                  fontSize: "13px",
                                  background: "none",
                                  border: "none",
                                  color: "#b91c1c",
                                  cursor: "pointer",
                                }}
                              >
                                Remove
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}

              {/* SELLER DASHBOARD (Day 6) */}
              {portal === "seller" && !dashLoading && (
                <>
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns:
                        "repeat(auto-fit, minmax(160px, 1fr))",
                      gap: "12px",
                    }}
                  >
                    {[
                      ["Business", sellerDash?.businessName || "—"],
                      ["Status", sellerDash?.sellerStatus || "APPROVED"],
                      ["Total Products", sellerDash?.stats?.totalProducts ?? 0],
                      ["Pending", sellerDash?.stats?.pendingProducts ?? 0],
                      ["Orders", sellerDash?.stats?.totalOrders ?? 0],
                      ["Revenue", `₹${sellerDash?.stats?.totalRevenue ?? 0}`],
                    ].map(([label, val]) => (
                      <div key={String(label)} style={cardStyle}>
                        <div style={{ fontSize: "12px", color: "#666" }}>
                          {label}
                        </div>
                        <div style={{ fontSize: "20px", fontWeight: 600 }}>
                          {val}
                        </div>
                      </div>
                    ))}
                  </div>

                  <form onSubmit={handleCreateProduct} style={cardStyle}>
                    <h2 style={{ marginTop: 0, fontSize: "20px" }}>
                      Add New Product
                    </h2>
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "1fr 1fr",
                        gap: "12px",
                      }}
                    >
                      <label style={{ fontSize: "13px" }}>
                        Product Name
                        <input
                          required
                          value={newProd.name}
                          onChange={(e) =>
                            setNewProd({ ...newProd, name: e.target.value })
                          }
                          style={inputStyle}
                        />
                      </label>
                      <label style={{ fontSize: "13px" }}>
                        Category
                        <select
                          value={newProd.categoryId}
                          onChange={(e) =>
                            setNewProd({
                              ...newProd,
                              categoryId: e.target.value,
                            })
                          }
                          style={inputStyle}
                        >
                          {categories.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label style={{ fontSize: "13px" }}>
                        Original Price (₹)
                        <input
                          type="number"
                          required
                          value={newProd.originalPrice}
                          onChange={(e) =>
                            setNewProd({
                              ...newProd,
                              originalPrice: e.target.value,
                            })
                          }
                          style={inputStyle}
                        />
                      </label>
                      <label style={{ fontSize: "13px" }}>
                        Selling Price (₹)
                        <input
                          type="number"
                          required
                          value={newProd.sellingPrice}
                          onChange={(e) =>
                            setNewProd({
                              ...newProd,
                              sellingPrice: e.target.value,
                            })
                          }
                          style={inputStyle}
                        />
                      </label>
                    </div>
                    <button type="submit" style={buttonStyle}>
                      Submit Product
                    </button>
                  </form>

                  <div style={cardStyle}>
                    <h2 style={{ marginTop: 0, fontSize: "20px" }}>
                      My Products ({sellerProducts.length})
                    </h2>
                    {sellerProducts.length === 0 ? (
                      <p style={{ color: "#666", fontSize: "14px" }}>
                        No products listed yet.
                      </p>
                    ) : (
                      sellerProducts.map((p) => (
                        <div
                          key={p.id}
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            padding: "8px 0",
                            borderBottom: "1px solid #eee",
                            fontSize: "14px",
                          }}
                        >
                          <span>
                            <strong>{p.name}</strong> — ₹{p.sellingPrice}{" "}
                            (Stock: {p.stock})
                          </span>
                          <span>{p.approvalStatus}</span>
                        </div>
                      ))
                    )}
                  </div>
                </>
              )}

              {/* RESELLER DASHBOARD (Day 6) */}
              {portal === "reseller" && !dashLoading && (
                <>
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns:
                        "repeat(auto-fit, minmax(160px, 1fr))",
                      gap: "12px",
                    }}
                  >
                    {[
                      ["Status", resellerDash?.resellerStatus || "APPROVED"],
                      ["Shared Links", resellerDash?.stats?.totalLinks ?? 0],
                      ["Orders", resellerDash?.stats?.totalOrders ?? 0],
                      [
                        "Commission",
                        `₹${resellerDash?.stats?.totalCommission ?? 0}`,
                      ],
                    ].map(([label, val]) => (
                      <div key={String(label)} style={cardStyle}>
                        <div style={{ fontSize: "12px", color: "#666" }}>
                          {label}
                        </div>
                        <div style={{ fontSize: "20px", fontWeight: 600 }}>
                          {val}
                        </div>
                      </div>
                    ))}
                  </div>

                  <form onSubmit={handleCreateLink} style={cardStyle}>
                    <h2 style={{ marginTop: 0, fontSize: "20px" }}>
                      Generate Resell Link
                    </h2>
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "2fr 1fr",
                        gap: "12px",
                      }}
                    >
                      <label style={{ fontSize: "13px" }}>
                        Select Product
                        <select
                          value={selectedProductId}
                          onChange={(e) => setSelectedProductId(e.target.value)}
                          style={inputStyle}
                        >
                          {catalogProducts.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name} (₹{p.sellingPrice})
                            </option>
                          ))}
                        </select>
                      </label>
                      <label style={{ fontSize: "13px" }}>
                        Your Margin (₹)
                        <input
                          type="number"
                          required
                          value={margin}
                          onChange={(e) => setMargin(e.target.value)}
                          style={inputStyle}
                        />
                      </label>
                    </div>
                    <button type="submit" style={buttonStyle}>
                      Generate Link
                    </button>
                  </form>

                  <div style={cardStyle}>
                    <h2 style={{ marginTop: 0, fontSize: "20px" }}>
                      My Resell Links ({resellerLinks.length})
                    </h2>
                    {resellerLinks.length === 0 ? (
                      <p style={{ color: "#666", fontSize: "14px" }}>
                        No resell links generated yet.
                      </p>
                    ) : (
                      resellerLinks.map((l) => (
                        <div
                          key={l.id}
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            padding: "8px 0",
                            borderBottom: "1px solid #eee",
                            fontSize: "14px",
                          }}
                        >
                          <span>
                            <strong>{l.product?.name}</strong> — Code:{" "}
                            <code>{l.shareCode}</code>
                          </span>
                          <span>
                            Resell: ₹{l.resellerPrice} (+₹{l.estimatedMargin})
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      )}
    </main>
  );
}
