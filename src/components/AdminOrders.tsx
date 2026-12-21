import {label,useOrderRefresh,OrderStatus} from './OrderControls';
import {useEffect,useState} from 'react';
import {request} from '../lib/shopApi';
import {money} from '../lib/catalogue';

type Order={
  id:string;orderNumber:string;createdAt:string;totalAmount:number;
  status:string;paymentStatus:string;paymentMethod:string;
  customer:{name:string;email:string};
  items:{id:string;quantity:number;price:number;size?:string;color?:string;product:{name:string}}[];
};

export default function AdminOrders(){
  const [orders,setOrders]=useState<Order[]>([]);
  const [busy,setBusy]=useState(true);
  const [error,setError]=useState(false);
  const [attempt,refresh]=useState(0);
  const [query,search]=useState('');
  const [status,filter]=useState('');
  const tick=useOrderRefresh();
  useEffect(()=>{
    let active=true;
    setError(false);
    request('/admin/orders',undefined,'GET',undefined,true)
      .then(result=>{if(active)setOrders(result.orders)})
      .catch(()=>{if(active)setError(true)})
      .finally(()=>{if(active)setBusy(false)});
    return ()=>{active=false};
  },[attempt,tick]);
  const shown=orders.filter(o=>(!status||o.status===status)&&
    [o.orderNumber,o.customer.name,o.customer.email,...o.items.map(i=>i.product.name)]
      .join(' ').toLowerCase().includes(query.trim().toLowerCase()));
  return <section className="ptPanel" id="all-orders">
    <div className="inventoryTitle"><h2>All Orders</h2>
      <button disabled={busy} onClick={()=>refresh(n=>n+1)}>Refresh orders</button>
    </div>
    <div className="ptPair">
      <label>Search orders<input type="search" placeholder="Order number, customer or product" value={query} onChange={e=>search(e.target.value)}/></label>
      <label>Order status<select value={status} onChange={e=>filter(e.target.value)}>
        <option value="">All statuses</option>
        {Array.from(new Set(orders.map(o=>o.status))).map(s=><option key={s} value={s}>{label(s)}</option>)}
      </select></label>
    </div>
    {busy?<p role="status">Loading orders…</p>:error?<p role="alert">Unable to load orders. Refresh to try again.</p>:
      !shown.length?<p>{orders.length?'No matching orders.':'No orders yet.'}</p>:<>
      <p>{shown.length} of {orders.length} orders</p>
      {shown.map(o=><details className="partnerSale" key={o.id}>
        <summary>{o.orderNumber} · {new Date(o.createdAt).toLocaleDateString('en-IN')} · {o.customer.name} · {money(o.totalAmount)}</summary>
        <OrderStatus role="admin" order={o} changed={status=>setOrders(rows=>rows.map(r=>r.id===o.id?{...r,status}:r))}/>
        <p>Order {label(o.status)} · Payment {o.paymentStatus.replaceAll('_',' ')} ({o.paymentMethod})</p>
        {o.items.map(item=><div className="saleLine" key={item.id}>
          <span>{[item.product.name,item.size,item.color].filter(Boolean).join(' · ')}</span>
          <strong>{item.quantity} × {money(item.price)}</strong>
        </div>)}
      </details>)}
    </>}
  </section>;
}
