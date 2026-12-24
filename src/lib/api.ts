const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";

export interface UIProduct {
  id: string;
  name: string;
  price: number;
  original: number;
  image: string;
  category: string;
}

// Safely maps Prisma product objects to the UI shape
function normalizeProduct(p: any): UIProduct {
  const firstImage =
    Array.isArray(p.images) && p.images.length > 0
      ? typeof p.images[0] === "string"
        ? p.images[0]
        : p.images[0]?.url
      : p.imageUrl ||
        p.image ||
        "https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=640&q=80";

  return {
    id: String(p.id),
    name: p.name || p.title || "Untitled Product",
    price: Number(p.sellingPrice ?? p.price ?? 0),
    original: Number(
      p.originalPrice ?? p.mrp ?? p.sellingPrice ?? p.price ?? 0,
    ),
    image: firstImage,
    category:
      typeof p.category === "string"
        ? p.category
        : p.category?.name || "General",
  };
}

export async function fetchStorefrontData(): Promise<{
  categories: string[];
  products: UIProduct[];
}> {
  const [catRes, prodRes] = await Promise.all([
    fetch(`${API_URL}/categories`),
    fetch(`${API_URL}/products`),
  ]);

  if (!catRes.ok || !prodRes.ok) {
    throw new Error("Failed to load storefront data from backend");
  }

  const catData = await catRes.json();
  const prodData = await prodRes.json();

  const rawCategories = catData.categories || catData || [];
  const rawProducts = prodData.products || prodData.data || prodData || [];

  return {
    categories: rawCategories.map((c: any) =>
      typeof c === "string" ? c : c.name,
    ),
    products: rawProducts.map(normalizeProduct),
  };
}

export interface AuthUser {
  id: string;
  name?: string;
  fullName?: string;
  email: string;
  role: "ADMIN" | "SELLER" | "RESELLER" | "CUSTOMER" | string;
  isApproved?: boolean;
  status?: string;
}

const TOKEN_KEY = "drapexis_token";

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string) {
  if (typeof window !== "undefined") localStorage.setItem(TOKEN_KEY, token);
}

export function clearStoredToken() {
  if (typeof window !== "undefined") localStorage.removeItem(TOKEN_KEY);
}

export async function loginUser(
  email: string,
  password: string,
): Promise<{
  token: string;
  user: AuthUser;
}> {
  const res = await fetch(`${API_URL}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || data.error || "Login failed");
  }

  const token = data.token || data.accessToken;
  const user = data.user || data.data?.user || data;
  if (token) setStoredToken(token);
  return { token, user };
}

export async function registerUser(payload: {
  name: string;
  email: string;
  password: string;
  role: "CUSTOMER" | "SELLER" | "RESELLER";
}): Promise<{ token?: string; user?: AuthUser; message?: string }> {
  const res = await fetch(`${API_URL}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || data.error || "Registration failed");
  }

  const token = data.token || data.accessToken;
  if (token) setStoredToken(token);
  return {
    token,
    user: data.user || data.data?.user,
    message: data.message,
  };
}

export async function fetchCurrentUser(token: string): Promise<AuthUser> {
  const res = await fetch(`${API_URL}/auth/me`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || "Session expired");
  }

  return data.user || data.data || data;
}

export interface ContactEnquiryPayload {
  name: string;
  email: string;
  phone?: string;
  subject?: string;
  message: string;
}

export interface ContactEnquiryResponse {
  message: string;
  enquiry: {
    id: string;
    createdAt: string;
  };
}

export async function submitContactEnquiry(
  payload: ContactEnquiryPayload,
): Promise<ContactEnquiryResponse> {
  const res = await fetch(`${API_URL}/contact`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  const data = await res.json().catch(() => null);

  if (!res.ok) {
    throw new Error(
      data?.error ||
        data?.message ||
        "Unable to submit your message right now. Please try again.",
    );
  }

  return data as ContactEnquiryResponse;
}
