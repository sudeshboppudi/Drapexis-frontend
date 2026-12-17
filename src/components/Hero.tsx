import {useEffect, useRef, useState} from 'react';
import dynamic from 'next/dynamic';
import {ArrowRight, ChevronLeft, ChevronRight, Play, Pause, X, ZoomIn} from 'lucide-react';
import type {UIProduct} from '../lib/api';
import {money} from '../data/mockData';

const FloatingProduct=dynamic(()=>import('./FloatingProduct'),{ssr:false});
const ProductModel=dynamic(()=>import('./ProductModel'),{ssr:false});
// Use verified, self-contained files from public/models, keyed by live product ID.
const models:Record<string,string>={};

export function Photo({product, lazy=false}:{product:UIProduct; lazy?:boolean}) {
  const [failed,setFailed]=useState('');
  if(!product.image || failed===product.image)
    return <span className="noPhoto">Photo unavailable</span>;
  return <img src={product.image} alt={product.name} loading={lazy?'lazy':'eager'}
    onError={()=>setFailed(product.image)}/>;
}

export default function Hero({products,paused,toggle,shop}:{
  products:UIProduct[]; paused:boolean; toggle:()=>void; shop:(id:string)=>void
}){
  const [turn,setTurn]=useState(0);
  const [drag,setDrag]=useState<number|null>(null);
  const [reduced,setReduced]=useState(true);
  const [zoom,setZoom]=useState(false);
  const [failed,setFailed]=useState('');
  const start=useRef(0);
  const dialog=useRef<HTMLDialogElement>(null);
  const rail=useRef<HTMLDivElement>(null);
  const total=products.length;
  const wrap=(n:number)=>((n%total)+total)%total;
  const active=total?wrap(turn):0;
  const product=products[active];
  const url=product && Object.prototype.hasOwnProperty.call(models,product.id)?models[product.id]:'';
  const model=url && failed!==url;
  const still=paused||reduced||zoom;
  useEffect(()=>{
    const media=matchMedia('(prefers-reduced-motion: reduce)');
    const update=()=>setReduced(media.matches);
    update();
    media.addEventListener('change',update);
    return ()=>media.removeEventListener('change',update);
  },[]);
  useEffect(()=>{
    if(still||drag!==null||model||total<2) return;
    const timer=setTimeout(()=>setTurn(t=>t+1),11000);
    return ()=>clearTimeout(timer);
  },[still,turn,drag,model,total]);
  useEffect(()=>{
    const row=rail.current;
    const item=row?.children[active] as HTMLElement|undefined;
    if(!row||!item) return;
    row.scrollLeft=item.offsetLeft-(row.clientWidth-item.offsetWidth)/2;
  },[active]);
  if(!product) return null;
  function move(step:number){setTurn(t=>t+step)}
  function go(index:number){
    const diff=wrap(index-active);
    move(diff>total/2?diff-total:diff);
  }
  return <>
    <section className="stage" aria-label="Featured products" data-still={still}
      onPointerMove={event=>{
        if(still || event.pointerType!=='mouse')return;
        const box=event.currentTarget.getBoundingClientRect();
        const x=(event.clientX-box.left)/box.width;
        event.currentTarget.style.setProperty('--light-shift', (x-.5)*12+'%');
      }}
      onPointerLeave={event=>event.currentTarget.style.removeProperty('--light-shift')}>
      <div className="roomLight" aria-hidden="true"/>
      <div className="pitch" key={product.id}>
        <small>{product.category}</small>
        <h1>{product.name}</h1>
        <p>{money(product.price)}</p>
        <button className="buy" onClick={()=>shop(product.id)}>Shop now <ArrowRight/></button>
      </div>
      <div className="viewer">
        <div className="halo"/>
        {model?<ProductModel key={url} url={url} still={still} onError={()=>setFailed(url)}/>:
          <div className="spinZone" role="group" aria-label="Floating product"
            onPointerDown={e=>{
              if(!e.isPrimary||e.button!==0)return;
              e.currentTarget.setPointerCapture(e.pointerId);
              start.current=e.clientX;
              setDrag(0);
            }}
            onPointerMove={e=>{
              if(e.currentTarget.hasPointerCapture(e.pointerId))
                setDrag((e.clientX-start.current)*1.65/e.currentTarget.clientWidth);
            }}
            onPointerCancel={()=>setDrag(null)}
            onLostPointerCapture={()=>setDrag(null)}
            onPointerUp={e=>{
              if(!e.currentTarget.hasPointerCapture(e.pointerId))return;
              setDrag(null);
            }}>
            {product.image.startsWith('/showcase/')?
              <FloatingProduct key={product.id} src={product.image} still={still} angle={drag}
                fallback={<Photo product={product}/>}/>:
              <Photo product={product}/>}
          </div>}
      </div>
      <div className="instruction">
        <span>{model?'↔ Drag to rotate':product.image.startsWith('/showcase/')?'↔ Drag to tilt':'Product photo'}</span>
        <button aria-label="View photo" onClick={()=>{setZoom(true);dialog.current?.showModal()}}><ZoomIn size={18}/></button>
        <button className="motion" aria-label={paused?'Play':'Pause'} onClick={toggle}>
          {paused?<Play size={16}/>:<Pause size={16}/>}
        </button>
      </div>
      {total>1&&<div className="stepper">
        <button aria-label="Previous product" onClick={()=>move(-1)}><ChevronLeft/></button>
        {String(active+1).padStart(2,'0')} / {String(total).padStart(2,'0')}
        <button aria-label="Next product" onClick={()=>move(1)}><ChevronRight/></button>
      </div>}
    </section>
    {total>1&&<div className="rail" ref={rail}>
      {products.map((p,i)=><button key={p.id} aria-pressed={active===i} onClick={()=>go(i)}>
        <Photo product={p} lazy/><span>{p.name}</span>
      </button>)}
    </div>}
    <dialog ref={dialog} aria-label={product.name} className="zoom" onClose={()=>setZoom(false)}>
      <button aria-label="Close photo" onClick={()=>dialog.current?.close()}><X/></button>
      <Photo product={product}/><p>{product.name} · {money(product.price)}</p>
    </dialog>
  </>;
}