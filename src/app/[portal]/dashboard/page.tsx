import {notFound} from 'next/navigation';
import PartnerDashboard from '../../../components/PartnerDashboard';

export default async function Dashboard({params}:{params:Promise<{portal:string}>}){
  const {portal}=await params;
  if(portal!=='seller'&&portal!=='reseller')notFound();
  return <PartnerDashboard key={portal} portal={portal}/>;
}
