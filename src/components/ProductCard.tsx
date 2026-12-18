import Link from 'next/link';
import {Heart,Star,ShoppingBag} from 'lucide-react';
import {money,type Product} from '../lib/catalogue';
import {Photo} from './Hero';
import {SpinButton} from './SpinViewer';

type Props={
  product:Product; saved:boolean; quantity:number; inBag:boolean; busy:boolean;
  toggle:()=>void; add:()=>void; remove:()=>void; detail?:boolean;
};
export default function ProductCard({product:p,saved,quantity,inBag,busy,toggle,add,remove,detail}:Props){
  const discount=p.discountPercent??(p.original>p.price?Math.round(100*(1-p.price/p.original)):0);
  const sold=p.stock===0||p.available===false;
  const limit=p.stock!==undefined&&quantity>=p.stock;
  const href='/product/'+encodeURIComponent(p.slug);
  const photo=<Photo product={p} lazy={!detail}/>;
  return <article className={detail?'item singleProduct':'item'}>
    {detail?photo:<Link href={href} className="productPhoto" aria-label={p.name}>{photo}</Link>}
    {discount>0&&<span className="rebate">{discount}% off</span>}
    <div className="details">
      <SpinButton key={p.id} product={p} detail={detail}/>
      <div className="meta"><small>{p.category}</small>
        <span><Star size={13} fill="currentColor"/> {p.rating==null?'Unrated':p.rating.toFixed(1)+'/5'}</span>
      </div>
      {detail?<h1>{p.name}</h1>:<h3><Link href={href}>{p.name}</Link></h3>}
      <div><strong>{money(p.price)}</strong> {p.original>p.price&&<del>{money(p.original)}</del>}</div>
      {detail&&p.description&&<p>{p.description}</p>}
      <dl>
        <dt>Colours</dt><dd>{p.colours.join(', ')||'Not listed'}</dd>
        <dt>Sizes</dt><dd>{p.sizes.join(' · ')||'Not listed'}</dd>
      </dl>
      <p className="availability" data-empty={sold}>
        {sold?'Out of stock':p.stock!=null&&p.stock<=5?'Only '+p.stock+' left':
          p.available||p.stock!=null?'In stock':'Stock unconfirmed'}
      </p>
      <button className="wishAction" disabled={busy} aria-pressed={saved} onClick={toggle}>
        <Heart size={16} fill={saved?'currentColor':'none'}/>{saved?'Remove from wishlist':'Add to wishlist'}
      </button>
      <div className="cardButtons">
        <button className="add" disabled={busy||sold||limit} onClick={add}>
          <ShoppingBag size={16}/>{sold?'Sold out':limit?'Limit reached':quantity?'Add to cart ('+quantity+')':'Add to cart'}
        </button>
        {!detail&&<Link className="inspect" href={href}>View product</Link>}
        {inBag&&<button disabled={busy} onClick={remove}>Remove</button>}
      </div>
    </div>
  </article>;
}