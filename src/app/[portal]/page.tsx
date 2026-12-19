import { notFound,redirect } from "next/navigation";
import Customer from "../../components/Customer";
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
  if(portal==='seller'||portal==='reseller')redirect('/'+portal+'/dashboard');
  if(portal==='customer')redirect('/profile');
  if (["register","login","profile","wishlist"].includes(portal)) return <Customer key={portal} page={portal}/>;
  if (!VALID_PORTALS.includes(portal)) notFound();
  return <PortalClient portal={portal} />;
}
