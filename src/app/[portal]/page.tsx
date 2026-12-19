import {notFound,redirect} from 'next/navigation';
import Customer from '../../components/Customer';
import PartnerDashboard from '../../components/PartnerDashboard';

export default async function Portal({params}:{params:Promise<{portal:string}>}){
  const {portal}=await params;
  if(portal==='seller'||portal==='reseller')redirect('/'+portal+'/dashboard');
  if(portal==='customer')redirect('/profile');
  if(portal==='admin')return <PartnerDashboard portal="admin"/>;
  if(['register','login','profile','wishlist','cart','checkout','orders'].includes(portal))
    return <Customer key={portal} page={portal}/>;
  notFound();
}
