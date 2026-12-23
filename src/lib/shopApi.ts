import { clearStoredToken, getStoredToken } from "./api";
import { slugify, type Product } from "./catalogue";

const base = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api"
).replace(/\/$/, "");
type Row = Record<string, unknown>;
function row(v: unknown): Row {
  return v && typeof v === "object" ? (v as Row) : {};
}
function label(v: unknown): string {
  return typeof v === "string"
    ? v.trim()
    : typeof v === "number"
      ? String(v)
      : "";
}
function number(v: unknown) {
  const s = label(v);
  return s && Number.isFinite(+s) && +s >= 0 ? +s : undefined;
}
function list(payload: unknown, key: string): unknown[] {
  const r = row(payload);
  for (const v of [
    payload,
    r[key],
    r.data,
    row(r.data)[key],
    r.items,
    row(r.data).items,
    row(r[key]).items,
    row(row(r.data)[key]).items,
  ]) {
    if (Array.isArray(v)) return v;
  }
  throw new Error("Unexpected " + key + " response");
}
function options(v: unknown) {
  const entries = Array.isArray(v) ? v : label(v).split(",");
  return [
    ...new Set(
      entries
        .map((x) => label(row(x).name ?? row(x).value ?? x))
        .filter(Boolean),
    ),
  ];
}
export async function request(
  path: string,
  signal?: AbortSignal,
  method = "GET",
  body?: Row,
  auth = false,
) {
  const headers: Record<string, string> = {};
  if (auth) {
    const token = getStoredToken();
    if (!token) throw new Error("Sign in to continue.");
    headers.Authorization = "Bearer " + token;
  }
  if (body) headers["Content-Type"] = "application/json";
  const response = await fetch(base + path, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
    signal: signal ?? AbortSignal.timeout(12000),
    cache: "no-store",
  });
  if (
    auth &&
    response.status === 401 &&
    headers.Authorization === "Bearer " + getStoredToken()
  ) {
    clearStoredToken();
    location.replace("/login?next=" + encodeURIComponent(location.pathname));
    throw new Error("Please sign in again.");
  }
  if (!response.ok) throw new Error("Request failed (" + response.status + ")");
  return response.status === 204 ? null : response.json();
}

export function normalizeProduct(
  input: unknown,
  names: Map<string, string>,
): Product {
  const p = row(input);
  const id = label(p.id ?? p._id);
  const name = label(p.name ?? p.title);
  const price = number(p.sellingPrice ?? p.price);
  if (!id || !name || price === undefined)
    throw new Error("Missing required product data");
  // A regular gallery can contain close-ups and different variants. Only
  // explicitly identified rotation sequences have a reliable angular order.
  function mediaUrl(value: unknown) {
    const path = label(
      row(value).originalUrl ?? row(value).url ?? row(value).imageUrl ?? value,
    );
    if (!path) return "";
    if (path.startsWith("/showcase/")) return path;
    try {
      const url = new URL(path, base + "/");
      return ["http:", "https:"].includes(url.protocol) ? url.href : "";
    } catch {
      return "";
    }
  }
  const sequence =
    p.images360 ?? p.spinImages ?? p.rotationImages ?? p.frames360;
  const angles = Array.isArray(sequence) ? sequence.slice() : [];
  if (angles.every((v) => number(row(v).angle) !== undefined)) {
    angles.sort((a, b) => Number(row(a).angle) - Number(row(b).angle));
  }
  const ordered = angles.map(mediaUrl);
  const frames = ordered.every(Boolean) ? Array.from(new Set(ordered)) : [];
  const asset = mediaUrl(
    p.modelUrl ?? p.glbUrl ?? p.model3DUrl ?? p.model3dUrl,
  );
  const modelUrl =
    asset && /\.glb$/i.test(new URL(asset).pathname) ? asset : undefined;
  const first = Array.isArray(p.images) ? p.images[0] : undefined;
  const path =
    label(
      row(first).originalUrl ?? row(first).url ?? row(first).imageUrl ?? first,
    ) || label(p.imageUrl ?? p.image);
  const image = path.startsWith("/showcase/")
    ? path
    : mediaUrl(path) || frames[0] || "";
  const images = [
    ...new Set(
      [
        image,
        ...(Array.isArray(p.images) ? p.images.map(mediaUrl) : []),
      ].filter(Boolean),
    ),
  ];
  const specs = specRows(p.specifications);
  const rating = number(p.averageRating ?? p.rating);
  const stock = number(p.stock ?? p.stockQuantity ?? p.quantity);
  const variants = Array.isArray(p.variants)
    ? p.variants.map(row).filter((v) => number(v.stock) !== 0)
    : [];
  const category =
    label(row(p.category).name) ||
    names.get(label(p.categoryId ?? p.category)) ||
    label(p.category) ||
    "Other";
  const slug = label(p.slug) || slugify(name) + "-" + id;
  const listPrice = number(p.originalPrice ?? p.mrp);
  const discount =
    listPrice && listPrice > 0
      ? Math.max(0, Math.round(100 * (1 - price / listPrice)))
      : number(p.discountPercent);
  return {
    id,
    name,
    category,
    slug,
    price,
    image,
    images,
    specs,
    stock,
    modelUrl,
    frames,
    discountPercent:
      discount !== undefined && discount <= 100 ? discount : undefined,
    original: number(p.originalPrice ?? p.mrp ?? p.price) ?? price,
    description: label(p.description),
    available:
      typeof p.inStock === "boolean"
        ? p.inStock
        : stock === undefined
          ? undefined
          : stock > 0,
    rating: rating !== undefined && rating <= 5 ? rating : undefined,
    popularity: number(
      p.popularity ?? p.soldCount ?? p.salesCount ?? p.totalSold,
    ),
    colours: options(
      p.colours ??
        p.colors ??
        p.availableColors ??
        variants.map((v) => v.color ?? v.colour),
    ),
    sizes: options(p.sizes ?? p.availableSizes ?? variants.map((v) => v.size)),
  };
}

function productsFrom(items: unknown, names: Map<string, string>) {
  const rows = list(items, "products");
  const products = rows.flatMap((item) => {
    try {
      return [normalizeProduct(item, names)];
    } catch {
      return [];
    }
  });
  if (rows.length && !products.length) throw new Error("No readable products");
  return products;
}

export async function fetchStorefrontData(signal: AbortSignal) {
  const [cats, items] = await Promise.all([
    request("/categories", signal)
      .then((data) => list(data, "categories"))
      .catch(() => []),
    request("/products?sort=newest", signal),
  ]);
  const names = new Map<string, string>();
  const slugs = new Map<string, string>();
  const categories = cats
    .map((c) => {
      const name = label(row(c).name ?? c);
      if (name && row(c).id != null) names.set(label(row(c).id), name);
      if (name && label(row(c).slug))
        slugs.set(slugify(name), label(row(c).slug));
      return name;
    })
    .filter(Boolean);
  return { categories, products: productsFrom(items, names), names, slugs };
}

export type Catalogue = Awaited<ReturnType<typeof fetchStorefrontData>>;

export function queryString(
  category: string,
  search: string,
  min: string,
  max: string,
  sort: string,
) {
  const params = new URLSearchParams();
  if (category) params.set("category", category);
  if (search.trim()) params.set("search", search.trim());
  if (min !== "") params.set("minPrice", min);
  if (max !== "") params.set("maxPrice", max);
  params.set(
    "sort",
    sort === "low"
      ? "price_asc"
      : sort === "high"
        ? "price_desc"
        : sort === "popular"
          ? "popular"
          : "newest",
  );
  return params.toString();
}

export async function searchProducts(
  params: string,
  names: Map<string, string>,
  signal: AbortSignal,
) {
  return productsFrom(await request("/products?" + params, signal), names);
}

export async function categoryInfo(slug: string, signal: AbortSignal) {
  const payload = row(
    await request("/categories/" + encodeURIComponent(slug), signal),
  );
  const data = row(payload.data ?? payload);
  const category = row(data.category ?? data);
  const path = label(
    category.bannerUrl ?? category.bannerImage ?? category.imageUrl,
  );
  return {
    title: label(category.name),
    subtitle: label(category.description),
    banner: path ? new URL(path, base + "/").href : "",
  };
}

function specRows(raw: unknown): [string, string][] {
  if (typeof raw === "string") {
    const text = raw.trim();
    if (!text) return [];
    if (/^[{\[]/.test(text)) {
      try {
        return specRows(JSON.parse(text));
      } catch {
        /* Plain text */
      }
    }
    return text
      .split(/\r?\n/)
      .filter(Boolean)
      .map((line) => {
        const i = line.indexOf(":");
        return i > 0
          ? [line.slice(0, i).trim(), line.slice(i + 1).trim()]
          : ["Details", line];
      });
  }
  if (Array.isArray(raw))
    return raw.flatMap((item) => {
      const r = row(item);
      return r.value != null
        ? specRows({
            [label(r.name ?? r.key ?? r.label) || "Details"]: r.value,
          })
        : specRows(item);
    });
  return Object.entries(row(raw)).flatMap(
    ([key, value]): [string, string][] => {
      const text = Array.isArray(value)
        ? value.map(label).filter(Boolean).join(", ")
        : label(value);
      return text ? [[key, text]] : [];
    },
  );
}

export async function productDetail(slug: string, signal: AbortSignal) {
  const payload = row(
    await request("/products/" + encodeURIComponent(slug), signal),
  );
  const data = row(payload.data ?? payload);
  const product = normalizeProduct(data.product ?? data, new Map());
  const names = new Map([
    [label(row(data.product).categoryId), product.category],
  ]);
  const related = list(
    data.similarProducts ?? data.relatedProducts ?? [],
    "products",
  ).flatMap((item) => {
    try {
      return [normalizeProduct(item, names)];
    } catch {
      return [];
    }
  });
  return { product, related };
}

export type Collection = "cart" | "wishlist";
export type Selection = { quantity: number; size?: string; color?: string };
export async function readCollection(kind: Collection) {
  const path = kind === "cart" ? "/cart" : "/wishlist";
  return list(await request(path, undefined, "GET", undefined, true), kind).map(
    (entry) => {
      const item = row(entry);
      return {
        id: label(item.productId ?? row(item.product).id ?? item.id ?? entry),
        itemId: label(item.id),
        quantity: number(item.quantity) ?? 1,
      };
    },
  );
}
export async function changeCollection(
  kind: Collection,
  productId: string,
  remove = false,
  selection: Selection = { quantity: 1 },
  itemId?: string,
) {
  if (kind === "wishlist") {
    await setWishlist(productId, remove);
  } else if (remove) {
    if (!itemId) throw new Error("Missing cart item");
    await request(
      "/cart/item/" + encodeURIComponent(itemId),
      undefined,
      "DELETE",
      undefined,
      true,
    );
  } else {
    await request(
      "/cart/add",
      undefined,
      "POST",
      { productId, ...selection },
      true,
    );
  }
  return readCollection(kind);
}

export function setWishlist(productId: string, remove: boolean) {
  return remove
    ? request(
        "/wishlist/" + encodeURIComponent(productId),
        undefined,
        "DELETE",
        undefined,
        true,
      )
    : request("/wishlist", undefined, "POST", { productId }, true);
}
export async function savedProducts(): Promise<Product[]> {
  const payload = await request("/wishlist", undefined, "GET", undefined, true);
  return list(payload, "wishlist").map((item) =>
    normalizeProduct(row(item).product ?? item, new Map()),
  );
}

export async function uploadProductImage(
  file: File,
  token: string,
): Promise<string> {
  const formData = new FormData();
  formData.append("image", file);

  const apiBase =
    process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";
  const res = await fetch(`${apiBase}/upload`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      // Leave Content-Type unset so the browser adds the multipart boundary
    },
    body: formData,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || "Image upload failed");
  }
  return data.url;
}
