import './globals.css';
import type {Metadata} from 'next';
export const metadata:Metadata={title:'Drapexis | Shopping in a new dimension',description:'Indian shopping marketplace'};
export default function Layout({children}:{children:React.ReactNode}){return <html lang="en-IN"><body>{children}</body></html>}
