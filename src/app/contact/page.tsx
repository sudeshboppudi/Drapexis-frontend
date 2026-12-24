"use client";

import { useState, type FormEvent, type CSSProperties } from "react";
import { OrmoLogo } from "../../components/OrmoLogo";
import { submitContactEnquiry } from "../../lib/api";

const inputStyle: CSSProperties = {
  width: "100%",
  padding: "11px 14px",
  borderRadius: 8,
  border: "1px solid rgba(243, 201, 139, 0.22)",
  backgroundColor: "#0e0c0a",
  color: "#f5f0e8",
  fontSize: 14,
  outline: "none",
  boxSizing: "border-box",
};

const labelStyle: CSSProperties = {
  display: "block",
  fontSize: 13,
  color: "#d8c7ad",
  marginBottom: 6,
};

export default function ContactPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [submittedRef, setSubmittedRef] = useState<{
    id: string;
    message: string;
  } | null>(null);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const trimmedMessage = message.trim();

    if (trimmedName.length < 2) {
      setError("Please enter your name (at least 2 characters).");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError("Please enter a valid email address.");
      return;
    }

    if (trimmedMessage.length < 10) {
      setError("Please enter a message of at least 10 characters.");
      return;
    }

    setSubmitting(true);
    try {
      const data = await submitContactEnquiry({
        name: trimmedName,
        email: trimmedEmail,
        phone: phone.trim() || undefined,
        subject: subject.trim() || undefined,
        message: trimmedMessage,
      });

      setSubmittedRef({ id: data.enquiry.id, message: data.message });
      setName("");
      setEmail("");
      setPhone("");
      setSubject("");
      setMessage("");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to send your message right now. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      style={{
        minHeight: "100vh",
        background:
          "radial-gradient(circle at top left, rgba(243, 201, 139, 0.08), transparent 45%), #0c0a08",
        color: "#f5f0e8",
      }}
    >
      <header
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "16px 24px",
          backgroundColor: "#ffffff",
          borderBottom: "1px solid #e5e0d8",
          gap: 16,
        }}
      >
        <a
          href="/"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 10,
            color: "#1a140d",
            textDecoration: "none",
            fontSize: 14,
            fontWeight: 600,
          }}
        >
          <span>←</span>
          <OrmoLogo size="sm" />
        </a>
        <a
          href="/"
          style={{
            color: "#3b3024",
            textDecoration: "none",
            fontSize: 14,
            fontWeight: 500,
          }}
        >
          Back to Store
        </a>
      </header>

      <main
        style={{
          maxWidth: 980,
          margin: "0 auto",
          padding: "48px 20px 72px",
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))",
          gap: 32,
          alignItems: "start",
        }}
      >
        <section>
          <p
            style={{
              fontSize: 12,
              letterSpacing: "0.14em",
              textTransform: "uppercase",
              color: "#f3c98b",
              marginBottom: 10,
            }}
          >
            Customer &amp; Partner Support
          </p>
          <h1
            style={{
              fontSize: 36,
              lineHeight: 1.15,
              margin: "0 0 16px",
              fontWeight: 600,
            }}
          >
            Contact ORMO
          </h1>
          <p
            style={{
              fontSize: 15,
              lineHeight: 1.65,
              color: "#c7bca9",
              margin: "0 0 28px",
            }}
          >
            Have a question about an order, selling on ORMO, or becoming a
            reseller? Send us a message using the form and our team will follow
            up by email.
          </p>

          <div
            style={{
              border: "1px solid rgba(243, 201, 139, 0.18)",
              borderRadius: 12,
              padding: 20,
              backgroundColor: "rgba(255, 255, 255, 0.02)",
            }}
          >
            <div style={{ fontSize: 12, color: "#a89b86", marginBottom: 4 }}>
              Direct Email
            </div>
            <a
              href="mailto:ormo@inforasoftwares.com"
              style={{
                color: "#f3c98b",
                textDecoration: "none",
                fontSize: 15,
                fontWeight: 500,
                wordBreak: "break-word",
              }}
            >
              ormo@inforasoftwares.com
            </a>
          </div>
        </section>

        <section
          style={{
            border: "1px solid rgba(243, 201, 139, 0.18)",
            borderRadius: 14,
            padding: 28,
            backgroundColor: "#14100d",
          }}
        >
          {submittedRef ? (
            <div style={{ textAlign: "left" }}>
              <div
                style={{
                  fontSize: 13,
                  color: "#f3c98b",
                  letterSpacing: "0.08em",
                  textTransform: "uppercase",
                  marginBottom: 8,
                }}
              >
                Message Received
              </div>
              <h2 style={{ margin: "0 0 12px", fontSize: 24 }}>
                Thank you for reaching out
              </h2>
              <p
                style={{
                  color: "#c7bca9",
                  lineHeight: 1.6,
                  margin: "0 0 14px",
                }}
              >
                {submittedRef.message}
              </p>
              <p style={{ fontSize: 13, color: "#a89b86", margin: "0 0 24px" }}>
                Reference ID:{" "}
                <span style={{ color: "#f5f0e8", fontFamily: "monospace" }}>
                  {submittedRef.id}
                </span>
              </p>
              <button
                type="button"
                onClick={() => setSubmittedRef(null)}
                style={{
                  backgroundColor: "#f3c98b",
                  color: "#1a140d",
                  border: "none",
                  borderRadius: 8,
                  padding: "11px 18px",
                  fontSize: 14,
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Send another message
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} style={{ display: "grid", gap: 16 }}>
              <div>
                <label htmlFor="contact-name" style={labelStyle}>
                  Full Name *
                </label>
                <input
                  id="contact-name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={100}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your name"
                  style={inputStyle}
                />
              </div>

              <div>
                <label htmlFor="contact-email" style={labelStyle}>
                  Email Address *
                </label>
                <input
                  id="contact-email"
                  type="email"
                  required
                  maxLength={150}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  style={inputStyle}
                />
              </div>

              <div>
                <label htmlFor="contact-phone" style={labelStyle}>
                  Phone (Optional)
                </label>
                <input
                  id="contact-phone"
                  type="tel"
                  maxLength={20}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  style={inputStyle}
                />
              </div>

              <div>
                <label htmlFor="contact-subject" style={labelStyle}>
                  Subject (Optional)
                </label>
                <input
                  id="contact-subject"
                  type="text"
                  maxLength={150}
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Order help, Seller enquiry, General question"
                  style={inputStyle}
                />
              </div>

              <div>
                <label htmlFor="contact-message" style={labelStyle}>
                  Message *
                </label>
                <textarea
                  id="contact-message"
                  required
                  minLength={10}
                  maxLength={2000}
                  rows={5}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Tell us how we can help..."
                  style={{ ...inputStyle, resize: "vertical" }}
                />
                <div
                  style={{
                    fontSize: 12,
                    color: "#9b8e7a",
                    marginTop: 4,
                    textAlign: "right",
                  }}
                >
                  {message.length}/2000
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  style={{
                    padding: "10px 12px",
                    borderRadius: 8,
                    border: "1px solid rgba(239, 68, 68, 0.4)",
                    backgroundColor: "rgba(239, 68, 68, 0.1)",
                    color: "#fca5a5",
                    fontSize: 13,
                  }}
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                style={{
                  backgroundColor: "#f3c98b",
                  color: "#1a140d",
                  border: "none",
                  borderRadius: 8,
                  padding: "12px 18px",
                  fontSize: 14,
                  fontWeight: 600,
                  cursor: submitting ? "not-allowed" : "pointer",
                  opacity: submitting ? 0.7 : 1,
                }}
              >
                {submitting ? "Sending..." : "Send Message"}
              </button>
            </form>
          )}
        </section>
      </main>
    </div>
  );
}
