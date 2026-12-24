import Script from "next/script";
import { useEffect, useRef, useState } from "react";
import { request } from "../lib/shopApi";

type Proof = Record<string, unknown>;
type Gateway = new (options: Record<string, unknown>) => { open: () => void };
export type Mode = "DISABLED" | "SANDBOX_MOCK" | "RAZORPAY_TEST";
export const paymentLabel = (mode: Mode) =>
  mode === "SANDBOX_MOCK" ? "Simulate payment" : "Pay Now (Test Mode)";
export function CheckoutScript() {
  return (
    <Script
      src="https://checkout.razorpay.com/v1/checkout.js"
      strategy="afterInteractive"
    />
  );
}

export function TestPayment({
  id,
  mode,
  auto = false,
  paid,
}: {
  id: string;
  mode: Mode;
  auto?: boolean;
  paid: () => void;
}) {
  const proof = useRef<Proof | null>(null);
  const running = useRef(false);
  const started = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function pay() {
    if (running.current || mode === "DISABLED") return;
    running.current = true;
    setBusy(true);
    setError("");
    const post = (action: string, body: Proof) =>
      request(
        "/orders/" + id + "/payment/" + action,
        undefined,
        "POST",
        body,
        true,
      );
    try {
      if (!proof.current) {
        const p = await post("create", {});
        if (p.mode !== mode || p.orderId !== id) throw Error();
        if (mode === "SANDBOX_MOCK") {
          if (
            !confirm(
              "Simulate a successful payment locally? No funds will move.",
            )
          )
            return;
          proof.current = {
            simulate: true,
            razorpay_order_id: p.razorpayOrderId,
          };
        } else {
          const Gateway = (window as Window & { Razorpay?: Gateway }).Razorpay;
          if (!Gateway || !p.keyId?.startsWith("rzp_test_")) throw Error();
          proof.current = await new Promise<Proof | null>((resolve) => {
            new Gateway({
              key: p.keyId,
              amount: p.amount,
              currency: p.currency,
              name: "ORMO",
              order_id: p.razorpayOrderId,
              description: p.orderNumber,
              handler: resolve,
              modal: { ondismiss: () => resolve(null) },
            }).open();
          });
          if (!proof.current) return;
        }
      }
      const result = await post("verify", proof.current);
      if (result.order?.id !== id || result.order.paymentStatus !== "PAID")
        throw Error();
      paid();
    } catch {
      setError(
        proof.current
          ? "Payment unconfirmed. Check My Orders or retry verification."
          : "Checkout unavailable. Retry this order when connected.",
      );
    } finally {
      running.current = false;
      setBusy(false);
    }
  }
  useEffect(() => {
    if (auto && !started.current) {
      started.current = true;
      void pay();
    }
  });
  if (mode === "DISABLED") return <p>Test payment unavailable</p>;
  return (
    <div>
      <button className="cxPrimary" disabled={busy} onClick={pay}>
        {busy
          ? "Processing…"
          : proof.current
            ? "Retry verification"
            : paymentLabel(mode)}
      </button>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
