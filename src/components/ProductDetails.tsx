import {useState} from 'react';
import Link from 'next/link';
import {Heart,ShoppingBag,Star} from 'lucide-react';
import {money,slugify,type Product} from '../lib/catalogue';
import type {Selection} from '../lib/shopApi';
import {SpinButton,canSpin} from './SpinViewer';
import '../app/product-details.css';

type Props={
  product:Product;busy:boolean;saved:boolean;inBag:number;
  toggle:()=>void;add:(selection:Selection)=>void;
};

export default function ProductDetails({product:p,busy,saved,inBag,toggle,add}:Props){
  const [index,select]=useState(0);
  const [failed,setFailed]=useState<string[]>([]);
  const [size,setSize]=useState(p.sizes[0]);
  const [color,setColor]=useState(p.colours[0]);
  const [qty,setQty]=useState(1);
  const [zoom,setZoom]=useState(false);
  const photos=p.images.filter(src=>!failed.includes(src));
  const image=photos[index]||photos[0];
  const sold=p.stock===0||p.available===false;
  const limit=Math.max(0,(p.stock??Number.MAX_SAFE_INTEGER)-inBag);
  const quantity=Math.min(qty,limit);
  const discount=p.discountPercent??(p.original>p.price?Math.round(100*(1-p.price/p.original)):0);
  const rows=[...p.specs,['Category',p.category],['Sizes',p.sizes.join(', ')],['Colours',p.colours.join(', ')]];
  function choices(name:string,values:string[],selected:string,set:(v:string)=>void){
    return values.length>0&&<fieldset><legend>{name}</legend>
      {values.map(value=><button key={value} aria-pressed={selected===value}
        onClick={()=>set(value)}>{value}</button>)}
    </fieldset>;
  }
  return <>
    <div className="pdCrumb" role="navigation" aria-label="Breadcrumb">
      <Link href="/">Home</Link> / <Link href={'/category/'+slugify(p.category)}>{p.category}</Link> / {p.name}
    </div>
    <div className="pdLayout">
      <div className="pdMedia">
        {image?<button className="pdPhoto" aria-label={zoom?'Reset zoom':'Zoom product image'} aria-pressed={zoom}
          onClick={()=>setZoom(!zoom)} onPointerMove={e=>{
            const r=e.currentTarget.getBoundingClientRect();
            e.currentTarget.style.setProperty('--focus',100*(e.clientX-r.left)/r.width+'% '+100*(e.clientY-r.top)/r.height+'%');
          }}>
          <img src={image} alt={p.name} onError={()=>{setFailed(old=>[...old,image]);select(0);setZoom(false)}}/>
          <span>{zoom?'− Reset zoom':'+ Zoom'}</span>
        </button>:<p>Image unavailable</p>}
        <div className="pdThumbs">
          {photos.length>1&&photos.map((src,i)=><button aria-label={'Show image '+(i+1)} key={src}
            aria-pressed={image===src} onClick={()=>{select(i);setZoom(false)}}><img src={src} alt=""/></button>)}
          {canSpin(p)&&<SpinButton product={p}/>}
          {image&&<SpinButton key={image} product={{...p,image,modelUrl:undefined,frames:[]}} detail/>}
        </div>
      </div>
      <div className="pdInfo">
        <small>{p.category}</small><h1>{p.name}</h1>
        <div className="pdStatus"><Star size={16} fill="currentColor"/>
          {p.rating==null?'Unrated':p.rating.toFixed(1)+' / 5'} · {sold?'Out of stock':p.stock!=null?p.stock+' in stock':p.available?'In stock':'Stock unconfirmed'}
        </div>
        <div className="pdPrice"><strong>{money(p.price)}</strong>
          {p.original>p.price&&<del>{money(p.original)}</del>}{discount>0&&<span>{discount}% off</span>}
        </div>
        <p>{p.description||'No description available.'}</p>
        {choices('Size',p.sizes,size,setSize)}
        {choices('Colour',p.colours,color,setColor)}
        <div className="pdQty">Quantity
          <button aria-label="Decrease quantity" disabled={sold||quantity<=1} onClick={()=>setQty(quantity-1)}>−</button>
          <output>{sold?0:quantity}</output>
          <button aria-label="Increase quantity" disabled={sold||quantity>=limit} onClick={()=>setQty(quantity+1)}>+</button>
        </div>
        <div className="pdActions">
          <button disabled={busy||sold||!quantity} onClick={()=>add({quantity,size,color})}>
            <ShoppingBag size={18}/>{sold?'Sold out':!quantity?'Stock limit reached':'Add to Cart'}</button>
          <button disabled={busy} aria-pressed={saved} onClick={toggle}>
            <Heart size={18} fill={saved?'currentColor':'none'}/>{saved?'Remove from Wishlist':'Add to Wishlist'}</button>
        </div>
        <table><caption>Specifications</caption><tbody>
          {rows.map(([key,value],i)=>value&&<tr key={i}><th scope="row">{key}</th><td>{value}</td></tr>)}
        </tbody></table>
      </div>
    </div>
  </>;
}
