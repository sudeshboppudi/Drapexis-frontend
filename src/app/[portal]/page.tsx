import Link from 'next/link';
import {notFound} from 'next/navigation';
export default async function Portal({params}:{params:Promise<{portal:string}>}){const {portal}=await params;if(!['login','register','customer','seller','reseller','admin'].includes(portal))notFound();return <main style={{padding:'5%'}}><Link href="/">← Drapexis home</Link><h1>{portal[0].toUpperCase()+portal.slice(1)}</h1><p>Portal foundation only. Authentication and protected data require backend integration.</p>{portal==='login'&&<Link href="/register">Registration foundation →</Link>}</main>}
