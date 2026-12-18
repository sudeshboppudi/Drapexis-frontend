import Storefront from '../../../components/Storefront';

export default async function ProductPage({params}:{params:Promise<{slug:string}>}){
  const {slug}=await params;
  return <Storefront key={slug} productSlug={slug}/>;
}