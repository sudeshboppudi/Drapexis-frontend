import { notFound } from "next/navigation";
import PortalClient from "../../components/PortalClient";

const VALID_PORTALS = [
  "login",
  "register",
  "customer",
  "seller",
  "reseller",
  "admin",
];

export default async function Portal({
  params,
}: {
  params: Promise<{ portal: string }>;
}) {
  const { portal } = await params;
  if (!VALID_PORTALS.includes(portal)) notFound();
  return <PortalClient portal={portal} />;
}
