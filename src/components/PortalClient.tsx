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

const ROLE_LABELS: Record<string, string> = {
  login: "Login",
  register: "Create Account",
  customer: "Customer Portal",
  seller: "Seller Portal",
  reseller: "Reseller Portal",
  admin: "Admin Portal",
};

export default function PortalClient({ portal }: { portal: string }) {
  const router = useRouter();

  // Form states
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"CUSTOMER" | "SELLER" | "RESELLER">(
    "CUSTOMER",
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Protected portal states
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loadingUser, setLoadingUser] = useState(
    !["login", "register"].includes(portal),
  );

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

  const inputStyle: React.CSSProperties = {
    width: "100%",
    padding: "10px 12px",
    border: "1px solid #d4d0c8",
    background: "#fff",
    fontSize: "14px",
    marginTop: "6px",
  };

  const buttonStyle: React.CSSProperties = {
    padding: "11px 20px",
    background: "#111",
    color: "#fff",
    border: "none",
    cursor: "pointer",
    fontSize: "14px",
    marginTop: "12px",
  };

  return (
    <main style={{ padding: "5%", maxWidth: "520px", margin: "0 auto" }}>
      <Link
        href="/"
        style={{ fontSize: "14px", textDecoration: "none", color: "#333" }}
      >
        ← Drapexis home
      </Link>

      <h1
        style={{
          fontSize: "42px",
          fontFamily: "Georgia, serif",
          margin: "20px 0 12px",
        }}
      >
        {ROLE_LABELS[portal] || portal}
      </h1>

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
              placeholder="you@drapexis.com"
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
            New to Drapexis?{" "}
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
              placeholder="you@drapexis.com"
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
        <div style={{ marginTop: "16px", fontSize: "15px", lineHeight: 1.6 }}>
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
              style={{
                border: "1px solid #e5e2dc",
                padding: "20px",
                background: "#fff",
              }}
            >
              <p style={{ margin: "0 0 8px" }}>
                <strong>
                  Welcome, {user.name || user.fullName || user.email}
                </strong>
              </p>
              <p style={{ margin: "0 0 4px", color: "#555", fontSize: "14px" }}>
                Email: {user.email}
              </p>
              <p
                style={{ margin: "0 0 16px", color: "#555", fontSize: "14px" }}
              >
                Role: {user.role} • Authenticated via live JWT
              </p>
              <button onClick={handleLogout} style={buttonStyle}>
                Logout
              </button>
            </div>
          )}
        </div>
      )}
    </main>
  );
}
