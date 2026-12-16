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
