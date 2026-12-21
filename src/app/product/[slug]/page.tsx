import Storefront from '../../../components/Storefront';

export default async function ProductPage({params,searchParams}:{params:Promise<{slug:string}>;searchParams:Promise<{ref?:string|string[]}>}){
  const {slug}=await params;
  const {ref}=await searchParams;
  return <Storefront referral={typeof ref==='string'?ref:undefined} key={slug} productSlug={slug}/>;
}