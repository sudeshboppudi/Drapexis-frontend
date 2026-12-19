'use client';

import {useState,useEffect,useRef} from 'react';
import Link from 'next/link';
import {Check,ChevronRight,Minus,Plus,ShoppingBag,Trash2,Truck} from 'lucide-react';
import {request,normalizeProduct} from '../lib/shopApi';
import {money,type Product} from '../lib/catalogue';
import './purchase.css';

type Address={id:string;fullName:string;phone:string;line1:string;line2?:string;city:string;state:string;pincode:string;isDefault:boolean};
type Line={id:string;quantity:number;size?:string;color?:string;product:Product};
type Cart={items:Line[];subtotal:number};
type Order={id:string;orderNumber:string;createdAt:string;status:string;paymentMethod:string;totalAmount:number;address:Address;items:(Omit<Line,'product'> & {price:number;product:Pick<Product,'name'|'slug'>})[]};
const get=(path:string)=>request(path,undefined,'GET',undefined,true);
const addressText=(a:Address)=>[a.line1,a.line2,a.city,a.state,a.pincode].filter(Boolean).join(', ');
const variants=(item:Pick<Line,'size'|'color'>)=>[item.size,item.color].filter(Boolean).join(' · ');
function cartProduct(raw:unknown){
  const p=normalizeProduct(raw,new Map());
  const record=raw as {approvalStatus?:string;isActive?:boolean};
  if(record.isActive===false||(record.approvalStatus&&record.approvalStatus!=='APPROVED'))p.available=false;
  return p;
}
async function readCart():Promise<Cart>{
  const result=await get('/cart');
  return {subtotal:result.subtotal,items:result.items.map((line:Line)=>({...line,product:cartProduct(line.product)}))};
}
function signature(cart:Cart){
  return JSON.stringify(cart.items.map(l=>[l.id,l.quantity,l.product.price,l.product.stock,l.product.available]).sort());
}
function Orders({orders}:{orders:Order[]}){
  return <div className="orderList">
    {!orders.length&&<p>No orders yet. <Link href="/#collections">Browse products</Link></p>}
    {orders.map(o=><details className="cxPanel" key={o.id}>
      <summary><strong>{o.orderNumber}</strong><span>{new Date(o.createdAt).toLocaleDateString('en-IN',{dateStyle:'medium'})}</span>
        <small>{o.status.replaceAll('_',' ')}</small><b>{money(o.totalAmount)}</b><ChevronRight size={16}/></summary>
      {o.items.map(i=><div className="purchaseRow" key={i.id}>
        <Link href={'/product/'+encodeURIComponent(i.product.slug)}>{i.product.name}</Link>
        <span>{variants(i)} · Qty {i.quantity}</span><b>{money(i.price*i.quantity)}</b>
      </div>)}
      <p>{o.paymentMethod==='COD'?'Cash on delivery':o.paymentMethod}</p>
      {o.address&&<p>{o.address.fullName} · {addressText(o.address)}</p>}
    </details>)}
  </div>;
}
export default function Purchase({page,addresses,setCount,userId}:{page:string;addresses:Address[];setCount:(n:number)=>void;userId:string}){
  const checkout=page==='checkout';
  const [cart,setCart]=useState<Cart>();
  const [orders,setOrders]=useState<Order[]>();
  const [addressId,select]=useState((addresses.find(a=>a.isDefault)||addresses[0])?.id||'');
  const [review,setReview]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [uncertain,block]=useState(false);
  const [placed,setPlaced]=useState<Order>();
  const lock=useRef(false);
  useEffect(()=>{
    let active=true;
    const load=async()=>{
      if(page==='orders'){
        const history=await get('/orders/my-orders');
        if(active)setOrders(history.orders);
      }else{
        const result=await readCart();
        if(active)setCart(result);
      }
    };
    load().catch(()=>{if(active)setError('Could not load this page. Please refresh.')});
    return ()=>{active=false};
  },[page]);
  useEffect(()=>{if(cart)setCount(cart.items.reduce((sum,l)=>sum+l.quantity,0))},[cart,setCount]);

  async function change(line:Line,quantity:number){
    if(lock.current)return;
    lock.current=true;setBusy(true);setError('');
    try{
      await request('/cart/item/'+encodeURIComponent(line.id),undefined,quantity?'PUT':'DELETE',quantity?{quantity}:undefined,true);
      setCart(await readCart());
    }catch{setError('Could not confirm this change. Refresh to check your bag.')}
    finally{setBusy(false);lock.current=false}
  }
  async function place(){
    if(!cart||!addressId||lock.current||uncertain)return;
    setError('');lock.current=true;setBusy(true);
    let sent=false;
    try{
      const latest=await readCart();
      if(signature(latest)!==signature(cart)||latest.subtotal!==cart.subtotal){
        setCart(latest);setReview(false);setError('Your bag changed. Review the updated items and total.');return;
      }
      const referral=readReferral(userId,latest);
      sent=true;
      const result=await request('/orders/checkout',undefined,'POST',{addressId,paymentMethod:'COD',resellerCode:referral},true);
      setPlaced(result.order);setCart({items:[],subtotal:0});
      try{sessionStorage.removeItem('drapexis-order-ref')}catch{}
      window.scrollTo(0,0);
    }catch{
      block(sent);
      setError(sent?'Order status is uncertain. Check your orders before trying again.':'Unable to verify the bag. Try again.');
    }finally{lock.current=false;setBusy(false)}
  }
  if(placed)return <section className="cxPanel"><small>Order received</small><h2>{placed.orderNumber}</h2>
    <p>{money(placed.totalAmount)} payable on delivery</p><Link href="/orders">See my orders →</Link></section>;
  if(page==='orders')return orders?<Orders orders={orders}/>:<p role="status">{error||'Loading orders…'}</p>;
  if(!cart)return <p role="status">{error||'Loading bag…'}</p>;
  if(!cart.items.length)return <div className="cxPanel"><ShoppingBag/><h2>Your bag is empty</h2><Link href="/#collections">Explore the collections →</Link></div>;
  const totals=new Map<string,number>();
  for(const i of cart.items)totals.set(i.product.id,(totals.get(i.product.id)||0)+i.quantity);
  const invalid=(p:Product)=>p.available===false||(p.stock!=null&&totals.get(p.id)!>p.stock);
  const limited=cart.items.some(i=>invalid(i.product));
  const savings=cart.items.reduce((sum,i)=>sum+Math.max(0,i.product.original-i.product.price)*i.quantity,0);
  return <div className="purchase">
    <div>
      {checkout&&<section className="cxPanel">
        <small>{review?'02 / Review':'01 / Delivery'}</small><h2>Delivery address</h2>
        {!addresses.length&&<p>Add a delivery address to continue.</p>}
        {addresses.filter(a=>!review||a.id===addressId).map(a=><label className="shipChoice" key={a.id}>
          {!review&&<input type="radio" name="delivery" checked={a.id===addressId} onChange={()=>select(a.id)}/>}
          <span><strong>{a.fullName}</strong><br/>{addressText(a)}<br/>{a.phone}</span>
        </label>)}
        {review?<button disabled={busy} onClick={()=>setReview(false)}>Change address</button>:<Link href="/profile?return=checkout">Add or edit address</Link>}
      </section>}
      <section className="cxPanel">
        <h2>{checkout?'Order items':'Your selections'}</h2>
        {cart.items.map(line=>{
          const p=line.product;
          return <div className="purchaseLine" key={line.id}>
            {p.image&&<img src={p.image} alt={p.name}/>}
            <div><Link href={'/product/'+encodeURIComponent(p.slug)}>{p.name}</Link>
              <p>{variants(line)}</p><p>{money(p.price)} each</p>
              {invalid(p)&&<p role="alert">{p.available!==false&&p.stock? 'Only '+p.stock+' available across all options':'Unavailable'}</p>}
              {checkout?<span>Qty {line.quantity}</span>:<div className="bagAdjust">
                <button disabled={busy||line.quantity<=1} aria-label={'Decrease '+p.name} onClick={()=>change(line,line.quantity-1)}><Minus size={15}/></button>
                <output>{line.quantity}</output>
                <button disabled={busy||invalid(p)||(p.stock!=null&&totals.get(p.id)!>=p.stock)} aria-label={'Increase '+p.name} onClick={()=>change(line,line.quantity+1)}><Plus size={15}/></button>
                <button disabled={busy} onClick={()=>change(line,0)}><Trash2 size={15}/>Remove</button>
              </div>}
            </div><strong>{money(line.quantity*p.price)}</strong>
          </div>;
        })}
        {checkout&&<Link href="/cart">Edit bag</Link>}
      </section>
    </div>
    <section className="cxPanel bagSummary"><h2>Order summary</h2>
      <div className="purchaseRow">Subtotal <span>{money(cart.subtotal)}</span></div>
      {savings>0&&<p>You save {money(savings)} on list prices.</p>}
      <div className="purchaseRow">Delivery <span>{money(0)}</span></div>
      <div className="purchaseRow"><strong>Total</strong><strong>{money(cart.subtotal)}</strong></div>
      <p><Truck size={17}/> Cash on delivery</p>
      {limited&&<p role="alert">Adjust unavailable quantities in your bag.</p>}
      {error&&<p role="alert">{error}</p>}
      {uncertain?<Link href="/orders">Check orders</Link>:checkout?
        <button className="cxPrimary" disabled={!addressId||busy||limited} onClick={review?place:()=>setReview(true)}>
          {busy?'Confirming…':review?<><Check size={17}/> Place order · {money(cart.subtotal)}</>:'Review order'}
        </button>:<button className="cxPrimary" disabled={busy||limited} onClick={()=>location.assign('/checkout')}>Continue to checkout <ChevronRight size={17}/></button>}
    </section>
  </div>;
}

function readReferral(userId:string,cart:Cart){
  try{
    const ref=JSON.parse(sessionStorage.getItem('drapexis-order-ref')||'null');
    if(ref?.userId===userId&&cart.items.some(i=>i.product.slug===ref.slug)&&/^DRP-[A-Z0-9]+$/.test(ref.code))return ref.code;
  }catch{}
}
