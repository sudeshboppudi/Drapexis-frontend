'use client';

import {useState,useEffect} from 'react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {Search} from 'lucide-react';
import Navigation from './Navigation';
import Hero from './Hero';
import CategoryBanner from './CategoryBanner';
import ProductCard from './ProductCard';
import {AuthUser, clearStoredToken, fetchCurrentUser, getStoredToken} from '../lib/api';
import {listing,slugify,themes,money,type Product} from '../lib/catalogue';
import {fetchStorefrontData,queryString,categoryInfo,searchProducts,type Catalogue,readCollection,changeCollection,type Collection} from '../lib/shopApi';
import '../app/showroom.css';
import '../app/catalogue.css';

export default function Storefront({slug='',productSlug=''}:{slug?:string;productSlug?:string}){
  const router=useRouter();
  const theme=themes.find(t=>t.slug===slug);
  const [catalogue,setCatalogue]=useState<Catalogue>();
  const products=catalogue?.products??[];
  const categories=catalogue?.categories??[];
  const [info,setInfo]=useState<Awaited<ReturnType<typeof categoryInfo>>>();
  const [result,setResult]=useState<{key:string;items:Product[];failed:boolean}>();
  const [searchRetry,repeatSearch]=useState(0);
  const [currentUser,setCurrentUser]=useState<AuthUser|null>(null);
  const [state,setState]=useState<'loading'|'ready'|'error'>('loading');
  const [attempt,retry]=useState(0);
  const [query,setQuery]=useState('');
  const [category,setCategory]=useState(slug);
  const [min,setMin]=useState('');
  const [max,setMax]=useState('');
  const [sort,setSort]=useState('');
  const [view,setView]=useState('');
  const [paused,setPaused]=useState(false);
  const [wish,setWish]=useState<string[]>([]);
  const [cart,setCart]=useState<Record<string,number>>({});
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState('');
  const [unavailable,setUnavailable]=useState<string[]>([]);

  useEffect(()=>{
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),12000);
    let active=true;
    setState('loading');
    fetchStorefrontData(controller.signal).then(data=>{
      if(!active)return;
      setCatalogue(data);
      setState('ready');
    }).catch(()=>{if(active)setState('error')}).finally(()=>clearTimeout(timer));
    return ()=>{active=false;clearTimeout(timer);controller.abort()};
  },[attempt]);

  useEffect(()=>{
    const token=getStoredToken();
    if(!token)return;
    let active=true;
    fetchCurrentUser(token).then(user=>{
      if(active)setCurrentUser(user);
    }).catch(error=>{
      if(active){
        if(error.message==='Session expired')clearStoredToken();
        setCurrentUser(null);
      }
    });
    return ()=>{active=false};
  },[]);

  function sync(kind:Collection,entries:{id:string;quantity:number}[]){
    if(kind==='wishlist')setWish(entries.map(item=>item.id));
    else setCart(Object.fromEntries(entries.map(item=>[item.id,item.quantity])));
  }
  useEffect(()=>{
    if(!currentUser)return;
    let active=true;
    setBusy(true);
    setUnavailable([]);
    Promise.all((['cart','wishlist'] as const).map(async kind=>{
      try{
        const items=await readCollection(kind);
        if(active)sync(kind,items);
      }catch{if(active)setUnavailable(old=>[...old,kind])}
    })).finally(()=>{if(active)setBusy(false)});
    return ()=>{active=false};
  },[currentUser,attempt]);

  async function update(kind:Collection,p:Product,remove=false){
    if(!getStoredToken()){router.push('/login');return}
    if(!currentUser||unavailable.includes(kind)){
      setNotice('Could not load your '+kind+'. Please retry before making changes.');
      return;
    }
    if(busy)return;
    setBusy(true);setNotice('');
    try{
      const items=await changeCollection(kind,p.id,remove);
      sync(kind,items);
      setNotice(p.name+(remove?' removed from ':' added to ')+kind+'.');
    }catch{setNotice('Could not confirm the '+kind+' update. Refresh to check its status.')}
    finally{setBusy(false)}
  }

  const names=Array.from(new Map([...themes.map(t=>t.name),...categories,...products.map(p=>p.category)]
    .filter(Boolean).map(name=>[slugify(name),name])).values());
  function clear(next=slug){
    setQuery('');setCategory(next);setMin('');setMax('');setSort('');setNotice('');
  }
  const [filtersOpen,setFiltersOpen]=useState(false);
  function refreshAll(){
    setFiltersOpen(false);
    clear('');
    setView('');
    if(!slug&&!productSlug&&!products.length)retry(n=>n+1);
  }
  useEffect(()=>{
    if(state!=='error')return;
    const reconnect=()=>{if(!document.hidden)retry(n=>n+1)};
    const timer=window.setTimeout(reconnect,30000);
    window.addEventListener('online',reconnect);
    document.addEventListener('visibilitychange',reconnect);
    return ()=>{
      window.clearTimeout(timer);
      window.removeEventListener('online',reconnect);
      document.removeEventListener('visibilitychange',reconnect);
    };
  },[state]);
  function browse(name='',section=''){
    const next=slugify(name);
    if(!section&&(next!==slug||productSlug)&&(!next||themes.some(t=>t.slug===next))){
      router.push(next?'/category/'+next:'/#collections');
      return;
    }
    setFiltersOpen(false);
    if(section==='Search')requestAnimationFrame(()=>document.getElementById('find')?.focus({preventScroll:true}));
    if(!section&&!next)refreshAll();
    clear(section?'':next);setView(section==='Search'?'':section);
    document.getElementById('collections')?.scrollIntoView();
  }
  const invalid=Number(min)<0||Number(max)<0||Boolean(min&&max&&Number(min)>Number(max));
  const source=products.filter(p=>view==='Bag'?cart[p.id]>0:view==='Wishlist'?wish.includes(p.id):true);
  const categorySlug=catalogue?.slugs.get(category)??category;
  const pageSlug=catalogue?.slugs.get(slug)??slug;
  const params=queryString(categorySlug,query,min,max,sort);
  const remote=!invalid&&!view&&params!=='sort=newest';
  const key=JSON.stringify([params,attempt,searchRetry]);

  useEffect(()=>{
    if(!pageSlug||!catalogue)return;
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),8000);
    categoryInfo(pageSlug,controller.signal).then(data=>{
      if(!controller.signal.aborted)setInfo(data);
    }).catch(()=>{}).finally(()=>clearTimeout(timer));
    return ()=>{controller.abort();clearTimeout(timer)};
  },[pageSlug,catalogue]);

  useEffect(()=>{
    if(!catalogue||state!=='ready'||!remote)return;
    const controller=new AbortController();
    let active=true;
    const limit=setTimeout(()=>controller.abort(),12000);
    const debounce=setTimeout(()=>{
      searchProducts(params,catalogue.names,controller.signal).then(items=>{
        if(active)setResult({key,items,failed:false});
      }).catch(()=>{
        if(active)setResult({key,items:[],failed:true});
      }).finally(()=>clearTimeout(limit));
    },query.trim()?280:0);
    return ()=>{active=false;clearTimeout(debounce);clearTimeout(limit);controller.abort()};
  },[catalogue,state,remote,key,params,query]);

  const pending=remote&&result?.key!==key;
  const failed=remote&&result?.key===key&&result.failed;
  const filtered=invalid||pending?[]:remote&&!failed?result?.items??[]:listing(source,query,category,min,max,sort);
  const current=products.find(p=>p.slug===productSlug);
  const subtotal=products.reduce((sum,p)=>sum+(cart[p.id]||0)*p.price,0);
  const offline=unavailable.includes(view==='Bag'?'cart':'wishlist');
  const bannerProduct=products.find(p=>slugify(p.category)===slug);
  function card(p:Product,detail=false){
    const saved=wish.includes(p.id);
    return <ProductCard key={p.id} product={p} saved={saved} inBag={!detail&&view==='Bag'} busy={busy}
      quantity={cart[p.id]||0} detail={detail}
      toggle={()=>update('wishlist',p,saved)} add={()=>update('cart',p)} remove={()=>update('cart',p,true)}/>;
  }
  return <main className="drape" id="top">
    <Navigation currentUser={currentUser} categories={names} saved={wish.length}
      count={Object.values(cart).reduce((a,b)=>a+b,0)} browse={browse}/>
    {theme?<CategoryBanner theme={theme} info={info} product={bannerProduct}/>:
      productSlug?<section className="detailPage">
        <Link href="/#collections">← All products</Link>
        {current?card(current,true):state==='ready'?<h1>Product unavailable</h1>:null}
      </section>:products.length?<Hero products={products} paused={paused} toggle={()=>setPaused(!paused)}
        shop={id=>{const p=products.find(p=>p.id===id);if(p)router.push('/product/'+encodeURIComponent(p.slug))}}/>:
      <section className="welcome"><small>DRAPEXIS</small><h1>Explore the collections</h1>
        <a href="#collections">Browse all categories ↓</a></section>}
    <section id="collections" aria-label="Product listing">
      <div className="listTitle"><h2>{view==='Bag'?'Shopping cart':view||names.find(n=>slugify(n)===category)||'All products'}</h2></div>
      <div className="categoryLinks">
        <Link href="/#collections" aria-current={!category&&!view?'page':undefined} onClick={refreshAll}>All products</Link>
        {themes.map(t=><Link key={t.slug} href={'/category/'+t.slug} aria-current={category===t.slug?'page':undefined}
          onClick={()=>{if(slug===t.slug){setFiltersOpen(false);clear();setView('')}}}>{t.name}</Link>)}
      </div>
      <div className="catalogueTools">
        <label className="inlineSearch"><Search size={18}/>
          <input id="find" type="search" placeholder="Search products" aria-label="Search products"
            value={query} onChange={e=>setQuery(e.target.value)}/>
        </label>
        <button aria-expanded={filtersOpen} aria-controls="listingFilters"
          onClick={()=>setFiltersOpen(open=>!open)}>
          {filtersOpen?'Hide filters':'Filters & Sort'}
        </button>
      </div>
      <div id="listingFilters" hidden={!filtersOpen}>
      <div className="filterBar">
        <label>Category<select value={category} onChange={e=>setCategory(e.target.value)}>
          <option value="">All categories</option>
          {names.map(c=><option key={c} value={slugify(c)}>{c}</option>)}
        </select></label>
        <label>Min ₹<input type="number" min="0" placeholder="0" value={min} onChange={e=>setMin(e.target.value)}/></label>
        <label>Max ₹<input type="number" min="0" placeholder="Any" value={max} onChange={e=>setMax(e.target.value)}/></label>
        <label>Sort by<select value={sort} onChange={e=>setSort(e.target.value)}>
          <option value="">Newest</option><option value="low">Price: Low to High</option>
          <option value="high">Price: High to Low</option><option value="popular">Popularity</option>
        </select></label>
      </div>
      </div>
      <div className="listTitle">
        <span role="status">{invalid?'Enter a valid price range.':state==='error'?'':state==='loading'||pending?'Loading products…':filtered.length+' product'+(filtered.length===1?'':'s')}</span>
        {(query||min||max||sort||category!==(view?'':slug))&&
          <button onClick={()=>clear(view?'':slug)}>Reset filters</button>}
      </div>
      {state==='error'?<>
        <div className="shopMessage" role="alert">
          Products are temporarily unavailable. We’ll retry automatically.
          <button onClick={()=>retry(n=>n+1)}>Try again</button>
        </div>
        <div className="browseTiles" aria-label="Browse categories">
          {themes.map(t=><Link href={'/category/'+t.slug} key={t.slug}>
            <img src={'/showcase/'+t.art+'.png'} alt=""/><span>{t.name} →</span>
          </Link>)}
        </div>
      </>:state==='loading'||pending||invalid?null:<>
      {failed&&<div className="shopMessage">Showing matches from the loaded catalogue. <button onClick={()=>repeatSearch(n=>n+1)}>Retry search</button></div>}
      {view&&!currentUser?<Link href="/login">Sign in to view your {view.toLowerCase()} →</Link>:
        view&&offline?<div className="shopMessage">Could not load your {view.toLowerCase()}. <button onClick={()=>retry(n=>n+1)}>Try again</button></div>:<>
          {(view||failed)&&sort==='popular'&&!source.some(p=>p.popularity!=null)&&<p>Popularity data unavailable. Showing featured order.</p>}
          {view==='Bag'&&<p>Cart subtotal · {money(subtotal)}</p>}
          <div className="shelf">{filtered.map(p=>card(p))}</div>
          {!invalid&&!filtered.length&&<p>{!category&&!query&&!min&&!max&&!view?'No products have been published yet.':'No matching products. Try another category or reset the filters.'}</p>}
        </>}
      </>}
    </section>
    {notice&&<div className="shopNotice" role="status">{notice}<button aria-label="Dismiss" onClick={()=>setNotice('')}>×</button></div>}
    <footer>DRAPEXIS · <Link href="/seller">Seller</Link> · <Link href="/reseller">Reseller</Link> ·
      <Link href="/customer">Customer</Link> · <Link href="/admin">Admin</Link><p>Prices in INR</p></footer>
  </main>;
}