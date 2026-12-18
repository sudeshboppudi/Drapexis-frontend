import Link from 'next/link';
import dynamic from 'next/dynamic';
import type {CSSProperties} from 'react';
import {Pause,Play} from 'lucide-react';
import {useEffect,useState} from 'react';
import {Photo} from './Hero';
import type {Product} from '../lib/catalogue';
import {themes} from '../lib/catalogue';

const Floating=dynamic(()=>import('./FloatingProduct'),{ssr:false});

export default function CategoryBanner({theme,product,info}:{
  theme:typeof themes[number];product?:Product;info?:{title:string;subtitle:string;banner:string}
}){
  const [paused,setPaused]=useState(true);
  useEffect(()=>{
    const mq=matchMedia('(prefers-reduced-motion: reduce)');
    const sync=()=>setPaused(mq.matches);
    sync();
    mq.addEventListener('change',sync);
    return ()=>mq.removeEventListener('change',sync);
  },[]);
  return <section className="collectionBanner" style={{'--tone':theme.color} as CSSProperties}>
    {info?.banner&&<img className="bannerBackdrop" src={info.banner} alt="" onError={e=>e.currentTarget.hidden=true}/>}
    <div className="bannerCopy">
      <Link href="/#collections">← All products</Link>
      <h1>{info?.title||theme.name}</h1>
      <p>{info?.subtitle||theme.subtitle}</p>
    </div>
    <div className="displayObject" data-paused={paused}>
      <div className="orbit"/>
      {!product&&<img src={`/showcase/${theme.art}.png`} alt="" className="themeArt"/>}
      {product&&(product.image.startsWith('/showcase/')?
        <Floating key={product.image} src={product.image} still={paused} angle={null}
          fallback={<Photo product={product}/>}/>:<Photo product={product}/>)}
    </div>
    <button className="stopMotion" onClick={()=>setPaused(!paused)} aria-label={paused?'Play animation':'Pause animation'}>
      {paused?<Play size={16}/>:<Pause size={16}/>}
    </button>
  </section>;
}