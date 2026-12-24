import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Contact Us | ORMO",
  description: "Get in touch with the ORMO support team.",
};

export default function ContactLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
