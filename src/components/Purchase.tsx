"use client";

import { useState, useEffect, useRef } from "react";
import { label, useOrderRefresh } from "./OrderControls";
import {
  CheckoutScript,
  TestPayment,
  paymentLabel,
  type Mode,
} from "./TestPayment";
import Link from "next/link";
import {
  Check,
  ChevronRight,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  Truck,
} from "lucide-react";
import { checkoutReferral, finishReferral } from "../lib/referral";
import { request, normalizeProduct } from "../lib/shopApi";
import { money, type Product } from "../lib/catalogue";
import "./purchase.css";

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
type Shipping = Omit<Address, "id" | "isDefault">;
type Line = {
  id: string;
  quantity: number;
  size?: string;
  color?: string;
  product: Product;
};
type Cart = { items: Line[]; subtotal: number };
type Order = {
  id: string;
  orderNumber: string;
  createdAt: string;
  status: string;
  paymentMethod: string;
  paymentStatus: string;
  totalAmount: number;
  address: Address;
  items: (Omit<Line, "product"> & {
    price: number;
    product: Pick<Product, "name" | "slug">;
  })[];
};

const get = (path: string) => request(path, undefined, "GET", undefined, true);
const addressText = (a: Shipping) =>
  [a.line1, a.line2, a.city, a.state, a.pincode].filter(Boolean).join(", ");
const variants = (item: Pick<Line, "size" | "color">) =>
  [item.size, item.color].filter(Boolean).join(" · ");

function cartProduct(raw: unknown) {
  const p = normalizeProduct(raw, new Map());
  const record = raw as { approvalStatus?: string; isActive?: boolean };
  if (
    record.isActive === false ||
    (record.approvalStatus && record.approvalStatus !== "APPROVED")
  )
    p.available = false;
  return p;
}

async function readCart(): Promise<Cart> {
  const result = await get("/cart");
  return {
    subtotal: result.subtotal,
    items: result.items.map((line: Line) => ({
      ...line,
      product: cartProduct(line.product),
    })),
  };
}

function signature(cart: Cart) {
  return JSON.stringify(
    cart.items
      .map((l) => [
        l.id,
        l.quantity,
        l.product.price,
        l.product.stock,
        l.product.available,
      ])
      .sort(),
  );
}

function Orders({
  orders,
  mode,
  refresh,
}: {
  orders: Order[];
  mode: Mode;
  refresh: () => void;
}) {
  const [cancelling, setCancelling] = useState("");
  const [cancelError, setCancelError] = useState("");

  async function cancelOrder(id: string, orderNumber: string) {
    if (!window.confirm(`Cancel order ${orderNumber}?`)) return;
    setCancelling(id);
    setCancelError("");
    try {
      await request(
        "/orders/" + encodeURIComponent(id) + "/cancel",
        undefined,
        "POST",
        undefined,
        true,
      );
      refresh();
    } catch {
      setCancelError(
        "Could not cancel this order. Please refresh and try again.",
      );
    } finally {
      setCancelling("");
    }
  }

  return (
    <div className="orderList">
      {cancelError && <p role="alert">{cancelError}</p>}
      {!orders.length && (
        <p>
          No orders yet. <Link href="/#collections">Browse products</Link>
        </p>
      )}
      {orders.map((o) => (
        <details className="cxPanel" key={o.id}>
          <summary>
            <strong>{o.orderNumber}</strong>
            <span>
              {new Date(o.createdAt).toLocaleDateString("en-IN", {
                dateStyle: "medium",
              })}
            </span>
            <small>Order {label(o.status)}</small>
            <small>Payment {o.paymentStatus.replaceAll("_", " ")}</small>
            <b>{money(o.totalAmount)}</b>
            <ChevronRight size={16} />
          </summary>
          {o.items.map((i) => (
            <div className="purchaseRow" key={i.id}>
              <Link href={"/product/" + encodeURIComponent(i.product.slug)}>
                {i.product.name}
              </Link>
              <span>
                {variants(i)} · Qty {i.quantity}
              </span>
              <b>{money(i.price * i.quantity)}</b>
            </div>
          ))}
          <p>
            {o.paymentMethod === "COD" ? "Cash on delivery" : o.paymentMethod}
          </p>
          {o.paymentMethod === "RAZORPAY" &&
            o.paymentStatus === "PENDING" &&
            o.status === "PENDING" && (
              <TestPayment mode={mode} id={o.id} paid={refresh} />
            )}
          {["PENDING", "CONFIRMED"].includes(o.status) && (
            <button
              type="button"
              disabled={cancelling === o.id}
              onClick={() => cancelOrder(o.id, o.orderNumber)}
            >
              {cancelling === o.id ? "Cancelling…" : "Cancel order"}
            </button>
          )}
          {o.address && (
            <p>
              {o.address.fullName} · {addressText(o.address)}
            </p>
          )}
        </details>
      ))}
    </div>
  );
}

export default function Purchase({
  page,
  addresses,
  setCount,
  userId,
}: {
  page: string;
  addresses: Address[];
  setCount: (n: number) => void;
  userId: string;
}) {
  const checkout = page === "checkout";
  const [cart, setCart] = useState<Cart>();
  const [orders, setOrders] = useState<Order[]>();
  const [addressId, select] = useState(
    (addresses.find((a) => a.isDefault) || addresses[0])?.id || "",
  );
  const [shipping, setShipping] = useState<Shipping>();
  const [review, setReview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [uncertain, block] = useState(false);
  const [placed, setPlaced] = useState<Order>();
  const [mode, setMode] = useState<Mode>("DISABLED");
  const [online, setOnline] = useState(false);
  const [version, reload] = useState(0);
  const [preview, setPreview] = useState<{
    shippingFee: number;
    totalAmount: number;
  } | null>(null);
  const tick = useOrderRefresh(page === "orders");

  useEffect(() => {
    if (checkout || page === "orders")
      get("/orders/payment/mode")
        .then((r) => {
          if (r.mode === "SANDBOX_MOCK" || r.mode === "RAZORPAY_TEST")
            setMode(r.mode);
        })
        .catch(() => setMode("DISABLED"));
  }, [checkout, page]);

  const script = mode === "RAZORPAY_TEST" ? <CheckoutScript /> : null;
  const lock = useRef(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (page === "orders") {
        const history = await get("/orders");
        if (active) setOrders(history.orders);
      } else {
        const result = await readCart();
        if (active) setCart(result);
      }
    };
    load().catch(() => {
      if (active) setError("Could not load this page. Please refresh.");
    });
    return () => {
      active = false;
    };
  }, [page, tick, version]);

  useEffect(() => {
    if (cart) setCount(cart.items.reduce((sum, l) => sum + l.quantity, 0));
  }, [cart, setCount]);

  useEffect(() => {
    if (!cart || !cart.items.length) {
      setPreview(null);
      return;
    }
    let active = true;
    request("/orders/preview", undefined, "POST", {}, true)
      .then((res) => {
        if (active && typeof res?.shippingFee === "number") {
          setPreview({
            shippingFee: res.shippingFee,
            totalAmount: res.totalAmount,
          });
        }
      })
      .catch(() => {
        if (active) setPreview(null);
      });
    return () => {
      active = false;
    };
  }, [cart]);

  async function change(line: Line, quantity: number) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      await request(
        "/cart/item/" + encodeURIComponent(line.id),
        undefined,
        quantity ? "PUT" : "DELETE",
        quantity ? { quantity } : undefined,
        true,
      );
      setCart(await readCart());
    } catch {
      setError("Could not confirm this change. Refresh to check your bag.");
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }

  async function place() {
    if (
      !cart ||
      !review ||
      (!addressId && !shipping) ||
      lock.current ||
      uncertain
    )
      return;
    setError("");
    lock.current = true;
    setBusy(true);
    let sent = false;
    try {
      const latest = await readCart();
      if (
        signature(latest) !== signature(cart) ||
        latest.subtotal !== cart.subtotal
      ) {
        setCart(latest);
        setReview(false);
        setError("Your bag changed. Review the updated items and total.");
        return;
      }
      const referral = checkoutReferral(
        userId,
        latest.items.map((line) => line.product.slug),
      );
      sent = true;
      const destination = addressId
        ? { addressId }
        : { shippingAddress: shipping };
      const result = await request(
        "/orders",
        undefined,
        "POST",
        {
          ...destination,
          paymentMethod: online ? "RAZORPAY" : "COD",
          resellerCode: referral,
        },
        true,
      );
      setPlaced(result.order);
      setCart({ items: [], subtotal: 0 });
      finishReferral(referral);
      window.scrollTo(0, 0);
    } catch {
      block(sent);
      setError(
        sent
          ? "Order status is uncertain. Check your orders before trying again."
          : "Unable to verify the bag. Try again.",
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  if (placed)
    return (
      <section className="cxPanel">
        <small>Order confirmation</small>
        <p role="status">Order placed successfully</p>
        <h2>{placed.orderNumber}</h2>
        <p>
          {money(placed.totalAmount)}{" "}
          {placed.paymentMethod === "COD"
            ? "payable on delivery"
            : placed.paymentStatus === "PAID"
              ? mode === "SANDBOX_MOCK"
                ? "PAID · local simulation"
                : "PAID · test mode"
              : "payment pending"}
        </p>
        {script}
        {online && placed.paymentStatus !== "PAID" && (
          <TestPayment
            auto
            mode={mode}
            id={placed.id}
            paid={() => setPlaced({ ...placed, paymentStatus: "PAID" })}
          />
        )}
        <Link href="/orders">See my orders →</Link>
      </section>
    );

  if (page === "orders")
    return orders ? (
      <>
        {script}
        <Orders
          orders={orders}
          mode={mode}
          refresh={() => reload((v) => v + 1)}
        />
      </>
    ) : (
      <p role="status">{error || "Loading orders…"}</p>
    );

  if (!cart) return <p role="status">{error || "Loading bag…"}</p>;

  if (!cart.items.length)
    return (
      <div className="cxPanel">
        <ShoppingBag />
        <h2>Your bag is empty</h2>
        <Link href="/#collections">Explore the collections →</Link>
      </div>
    );

  const totals = new Map<string, number>();
  for (const i of cart.items)
    totals.set(i.product.id, (totals.get(i.product.id) || 0) + i.quantity);
  const invalid = (p: Product) =>
    p.available === false || (p.stock != null && totals.get(p.id)! > p.stock);
  const limited = cart.items.some((i) => invalid(i.product));
  const savings = cart.items.reduce(
    (sum, i) =>
      sum + Math.max(0, i.product.original - i.product.price) * i.quantity,
    0,
  );
  const deliveryFee = preview
    ? preview.shippingFee
    : cart.subtotal >= 999
      ? 0
      : 49;
  const grandTotal = preview
    ? preview.totalAmount
    : cart.subtotal + deliveryFee;

  return (
    <div className="purchase">
      <div>
        {checkout && (
          <section className="cxPanel">
            <small>{review ? "02 / Review" : "01 / Delivery"}</small>
            <h2>Shipping address</h2>
            {addresses
              .filter((a) => !review || a.id === addressId)
              .map((a) => (
                <label className="shipChoice" key={a.id}>
                  {!review && (
                    <input
                      type="radio"
                      name="delivery"
                      checked={a.id === addressId}
                      onChange={() => select(a.id)}
                    />
                  )}
                  <span>
                    <strong>{a.fullName}</strong>
                    <br />
                    {addressText(a)}
                    <br />
                    {a.phone}
                  </span>
                </label>
              ))}
            {!review && addresses.length > 0 && (
              <label className="shipChoice">
                <input
                  type="radio"
                  name="delivery"
                  checked={!addressId}
                  onChange={() => select("")}
                />
                Use a new address
              </label>
            )}
            {!addressId && review && shipping && (
              <p>
                <strong>{shipping.fullName}</strong>
                <br />
                {addressText(shipping)}
                <br />
                {shipping.phone}
              </p>
            )}
            {!addressId && !review && (
              <form
                id="shipping"
                method="post"
                onSubmit={(event) => {
                  event.preventDefault();
                  const fields = new FormData(event.currentTarget);
                  const get = (key: string) =>
                    String(fields.get(key) || "").trim();
                  const next = {
                    fullName: get("fullName"),
                    phone: get("phone"),
                    line1: get("line1"),
                    line2: get("line2"),
                    city: get("city"),
                    state: get("state"),
                    pincode: get("pincode"),
                  };
                  if (
                    !next.fullName ||
                    !next.line1 ||
                    !next.city ||
                    !next.state
                  ) {
                    setError("Fill in all required shipping fields.");
                    return;
                  }
                  setShipping(next);
                  setError("");
                  setReview(true);
                }}
              >
                <div className="shippingPair">
                  <label>
                    Full name
                    <input
                      required
                      autoComplete="shipping name"
                      name="fullName"
                      defaultValue={shipping?.fullName}
                    />
                  </label>
                  <label>
                    Phone
                    <input
                      type="tel"
                      required
                      autoComplete="shipping tel"
                      pattern="[+]?[0-9]{7,15}"
                      title="Enter 7 to 15 digits"
                      name="phone"
                      defaultValue={shipping?.phone}
                    />
                  </label>
                </div>
                <label>
                  Street address
                  <input
                    required
                    name="line1"
                    autoComplete="shipping address-line1"
                    defaultValue={shipping?.line1}
                  />
                </label>
                <label>
                  Apartment or landmark (optional)
                  <input
                    name="line2"
                    autoComplete="shipping address-line2"
                    defaultValue={shipping?.line2}
                  />
                </label>
                <div className="shippingPair">
                  <label>
                    City
                    <input
                      required
                      name="city"
                      autoComplete="shipping address-level2"
                      defaultValue={shipping?.city}
                    />
                  </label>
                  <label>
                    State
                    <input
                      required
                      name="state"
                      autoComplete="shipping address-level1"
                      defaultValue={shipping?.state}
                    />
                  </label>
                </div>
                <label>
                  PIN code
                  <input
                    required
                    pattern="[0-9]{6}"
                    title="Enter a six-digit PIN code"
                    name="pincode"
                    inputMode="numeric"
                    autoComplete="shipping postal-code"
                    defaultValue={shipping?.pincode}
                  />
                </label>
                <p>
                  This address will be saved to your account when you place the
                  order.
                </p>
              </form>
            )}
            {review && (
              <button disabled={busy} onClick={() => setReview(false)}>
                Change address
              </button>
            )}
          </section>
        )}
        <section className="cxPanel">
          <h2>{checkout ? "Order items" : "Your selections"}</h2>
          {cart.items.map((line) => {
            const p = line.product;
            return (
              <div className="purchaseLine" key={line.id}>
                {p.image && <img src={p.image} alt={p.name} />}
                <div>
                  <Link href={"/product/" + encodeURIComponent(p.slug)}>
                    {p.name}
                  </Link>
                  <p>{variants(line)}</p>
                  <p>{money(p.price)} each</p>
                  {invalid(p) && (
                    <p role="alert">
                      {p.available !== false && p.stock
                        ? "Only " + p.stock + " available across all options"
                        : "Unavailable"}
                    </p>
                  )}
                  {checkout ? (
                    <span>Qty {line.quantity}</span>
                  ) : (
                    <div className="bagAdjust">
                      <button
                        disabled={busy || line.quantity <= 1}
                        aria-label={"Decrease " + p.name}
                        onClick={() => change(line, line.quantity - 1)}
                      >
                        <Minus size={15} />
                      </button>
                      <output>{line.quantity}</output>
                      <button
                        disabled={
                          busy ||
                          invalid(p) ||
                          (p.stock != null && totals.get(p.id)! >= p.stock)
                        }
                        aria-label={"Increase " + p.name}
                        onClick={() => change(line, line.quantity + 1)}
                      >
                        <Plus size={15} />
                      </button>
                      <button disabled={busy} onClick={() => change(line, 0)}>
                        <Trash2 size={15} />
                        Remove
                      </button>
                    </div>
                  )}
                </div>
                <strong>{money(line.quantity * p.price)}</strong>
              </div>
            );
          })}
          {checkout && <Link href="/cart">Edit bag</Link>}
        </section>
      </div>
      <section className="cxPanel bagSummary">
        <h2>Order summary</h2>
        <div className="purchaseRow">
          Subtotal <span>{money(cart.subtotal)}</span>
        </div>
        {savings > 0 && <p>You save {money(savings)} on list prices.</p>}
        <div className="purchaseRow">
          Delivery{" "}
          <span>{deliveryFee === 0 ? "Free" : money(deliveryFee)}</span>
        </div>
        <div className="purchaseRow">
          <strong>Total</strong>
          <strong>{money(grandTotal)}</strong>
        </div>
        {script}
        {checkout && mode !== "DISABLED" ? (
          <fieldset disabled={busy || uncertain}>
            <legend>Payment method</legend>
            <label className="shipChoice">
              <input
                type="radio"
                checked={!online}
                onChange={() => setOnline(false)}
              />
              Cash on delivery
            </label>
            <label className="shipChoice">
              <input
                type="radio"
                checked={online}
                onChange={() => setOnline(true)}
              />
              {mode === "SANDBOX_MOCK"
                ? "Local simulation · no funds"
                : "Razorpay · Test Mode"}
            </label>
          </fieldset>
        ) : (
          <p>
            <Truck size={17} /> Cash on delivery
          </p>
        )}
        {limited && (
          <p role="alert">Adjust unavailable quantities in your bag.</p>
        )}
        {error && <p role="alert">{error}</p>}
        {uncertain ? (
          <Link href="/orders">Check orders</Link>
        ) : checkout ? (
          <button
            className="cxPrimary"
            disabled={busy || limited}
            type={!addressId && !review ? "submit" : "button"}
            form={!addressId && !review ? "shipping" : undefined}
            onClick={
              review ? place : addressId ? () => setReview(true) : undefined
            }
          >
            {busy ? (
              "Confirming…"
            ) : review ? (
              <>
                <Check size={17} />{" "}
                {online ? paymentLabel(mode) : "Place Order"} ·{" "}
                {money(grandTotal)}
              </>
            ) : (
              "Review order"
            )}
          </button>
        ) : (
          <button
            className="cxPrimary"
            disabled={busy || limited}
            onClick={() => location.assign("/checkout")}
          >
            Proceed to Checkout <ChevronRight size={17} />
          </button>
        )}
      </section>
    </div>
  );
}
