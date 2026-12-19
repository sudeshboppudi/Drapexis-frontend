'use client';

import {useEffect,useRef,useState} from 'react';
import dynamic from 'next/dynamic';
import {ChevronLeft,ChevronRight,Pause,Play,X,Rotate3D,ZoomIn} from 'lucide-react';
import type {Product} from '../lib/catalogue';
const Model=dynamic(()=>import('./ProductModel'),{ssr:false,loading:()=> <p>Loading model…</p>});

export function canSpin(product:Product){
  return Boolean(product.modelUrl || (product.frames?.length??0)>=4);
}

export function SpinButton({product,onOpenChange,detail=false}:{
  product:Product;onOpenChange?:(value:boolean)=>void;detail?:boolean
}){
  const [open,setOpen]=useState(false);
  const dialog=useRef<HTMLDialogElement>(null);
  const spin=canSpin(product);
  if(!spin&&(!detail||!product.image))return null;
  return <>
    <button type="button" className="spinButton" aria-label={(spin?'360° view of ':'Enlarge ')+product.name}
      onClick={()=>{setOpen(true);onOpenChange?.(true);dialog.current?.showModal()}}>
      {spin?<Rotate3D size={18}/>:<ZoomIn size={18}/>}{spin?'360°':'View photo'}
    </button>
    <dialog ref={dialog} aria-label={product.name} className="spinDialog"
      onClose={()=>{setOpen(false);onOpenChange?.(false)}}>
      <div className="spinHeader"><strong>{product.name}</strong>
        <button aria-label="Close viewer" onClick={()=>dialog.current?.close()}><X/></button>
      </div>
      {open&&<Player product={product}/>}
    </dialog>
  </>;
}

function Player({product:p}:{product:Product}){
  const [reset,setReset]=useState(0);
  const [broken,setBroken]=useState(false);
  const [unavailable,setUnavailable]=useState(false);
  const [playing,setPlaying]=useState(false);
  const [index,setIndex]=useState(0);
  const [full,setFull]=useState(false);
  const start=useRef({x:0,index:0});
  const photo=useRef<HTMLImageElement>(null);
  const frames=p.frames??[];
  const model=!!p.modelUrl&&!broken;
  const sequence=!model&&!unavailable&&frames.length>=4;
  const count=frames.length;
  const wrap=(n:number)=>((n%count)+count)%count;
  useEffect(()=>setPlaying(!matchMedia('(prefers-reduced-motion: reduce)').matches),[]);
  // Only swap in a fully decoded frame. Retain the last sharp angle on slow networks.
  useEffect(()=>{
    if(!sequence)return;
    let active=true;
    let timer:number|undefined;
    const img=new Image();
    img.src=frames[index];
    img.decode().then(()=>{
      if(!active||!photo.current)return;
      photo.current.src=img.src;
      const next=(index+1)%count;
      const preload=new Image();
      preload.src=frames[next];
      if(playing&&!full)timer=window.setTimeout(()=>setIndex(next),Math.max(48,6000/count));
    }).catch(()=>{if(active)setUnavailable(true)});
    return ()=>{active=false;clearTimeout(timer)};
  },[sequence,frames,index,count,playing,full]);
  function step(n:number){setPlaying(false);setIndex(i=>wrap(i+n))}
  return <>
    <div className="spinViewport" data-full={full} data-drag={sequence&&!full}
      onPointerDown={e=>{
        if(model)setPlaying(false);
        if(!sequence||full||!e.isPrimary||e.button!==0)return;
        setPlaying(false);
        start.current={x:e.clientX,index};
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={e=>{
        if(!sequence||full||!e.currentTarget.hasPointerCapture(e.pointerId))return;
        const delta=(e.clientX-start.current.x)/e.currentTarget.clientWidth;
        setIndex(wrap(start.current.index+Math.round(delta*count)));
      }}>
      {model?<Model key={reset} url={p.modelUrl!} still={!playing} onError={()=>setBroken(true)}/>:
        <img key={sequence?'spin':'front'} ref={photo} draggable={false} alt={p.name}
          src={p.image||frames[0]} onError={e=>{if(!sequence)e.currentTarget.alt='Photo unavailable'}}/>}
    </div>
    <div className="spinControls">
      {(model||sequence)&&<button onClick={()=>{
        setPlaying(false);setIndex(0);setFull(false);setReset(n=>n+1);
      }}>Reset</button>}
      {sequence&&<button aria-label="Previous angle" onClick={()=>step(-1)}><ChevronLeft/></button>}
      {(sequence||model)&&!full&&<button onClick={()=>setPlaying(!playing)}>
        {playing?<Pause size={16}/>:<Play size={16}/>}{playing?'Pause':'Play'}
      </button>}
      {sequence&&<button aria-label="Next angle" onClick={()=>step(1)}><ChevronRight/></button>}
      {!model&&<button onClick={()=>{setPlaying(false);setFull(!full)}}>{full?'Fit image':'Original size'}</button>}
    </div>
    <p>{full?'Scroll to inspect the image':model||sequence?'Drag to rotate · 360°':
      broken||unavailable?'Rotation unavailable · Showing the product photo':'Product photo'}</p>
  </>;
}