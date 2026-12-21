'use client';

import {useEffect,useState} from 'react';
import {request} from '../lib/shopApi';

export const label=(status:string)=>status==='PENDING'?'PLACED':status.replaceAll('_',' ');

export function useOrderRefresh(enabled=true){
  const [tick,setTick]=useState(0);
  useEffect(()=>{
    if(!enabled)return;
    function refresh(){if(!document.hidden)setTick(v=>v+1)}
    const timer=setInterval(refresh,15000);
    window.addEventListener('focus',refresh);
    document.addEventListener('visibilitychange',refresh);
    return ()=>{
      clearInterval(timer);
      window.removeEventListener('focus',refresh);
      document.removeEventListener('visibilitychange',refresh);
    };
  },[enabled]);
  return tick;
}

export function OrderStatus({order,role,changed}:{
  order:{id:string;orderNumber:string;status:string;paymentStatus:string;paymentMethod?:string};
  role:'admin'|'seller';changed:(value:string)=>void
}){
  const [saving,save]=useState(false);
  const [error,fail]=useState(false);
  const unpaid=order.paymentMethod==='RAZORPAY'&&order.paymentStatus!=='PAID';
  async function update(status:string){
    if(status==='CANCELLED'&&!confirm('Cancel order '+order.orderNumber+'?'))return;
    save(true);fail(false);
    try{
      await request('/'+role+'/orders/'+order.id+'/status',undefined,'PATCH',{status},true);
      changed(status);
    }catch{fail(true)}finally{save(false)}
  }
  return <div><label>Order status <select aria-label={'Status for '+order.orderNumber}
    style={{background:'#181510',color:'#f8d593',padding:8,borderRadius:8}}
    value={order.status} disabled={saving} onChange={e=>update(e.target.value)}>
    {['PENDING','CONFIRMED','SHIPPED','DELIVERED','CANCELLED'].map(s=>
      <option key={s} value={s} disabled={unpaid&&s!=='PENDING'&&s!=='CANCELLED'}>{label(s)}</option>)}
  </select></label>
  {saving&&' Saving…'}{error&&<p role="alert">Update failed. Refresh and check permissions. Only admins can update mixed-seller orders.</p>}</div>
}
