import type {UIProduct} from './api';

export function slugify(label:string) {
  return label.trim().toLowerCase().replace(/[’']/g,'').replace(/&/g,' and ')
    .replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
}

// These are the site's permanent routes and art direction, not inventory.
export const themes = [
  ['Men’s Fashion','#234666','The menswear edit','shirt'],
  ['Women’s Fashion','#86283e','The womenswear edit','dress'],
  ['Kids Fashion','#995117','Made for play','hoodie'],
  ['Girls’ Fashion','#744b85','Everyday to occasion','lilac'],
  ['Electronics','#126076','Sound, vision and technology','headphones'],
  ['Home & Kitchen','#8a5429','Details for your space','lamp'],
  ['Beauty & Personal Care','#975a54','Daily rituals','cream'],
  ['Footwear & Accessories','#35574d','The finishing touches','sneakers'],
].map(([name,color,subtitle,art])=>({name,slug:slugify(name),color,subtitle,art}));

export const money=(value:number)=>new Intl.NumberFormat('en-IN',{
  style:'currency',currency:'INR',minimumFractionDigits:0,maximumFractionDigits:2
}).format(value);

export type Product=UIProduct & {
  images:string[]; specs:[string,string][]; modelUrl?:string; frames?:string[];
  slug:string; description:string; discountPercent?:number; stock?:number; rating?:number;
  popularity?:number; colours:string[]; sizes:string[]; available?:boolean
};
export function listing(items:Product[],query:string,category:string,min:string,max:string,sort:string){
  const terms=query.trim().toLowerCase().replace(/[’']/g,'').split(/\s+/);
  const results=items.filter(p=>{
    const text=[p.name,p.category,...p.colours,...p.sizes].join(' ').toLowerCase().replace(/[’']/g,'');
    return (!category||slugify(p.category)===category)&&terms.every(term=>text.includes(term))
      &&(!min||p.price>=Number(min))&&(!max||p.price<=Number(max));
  });
  if(sort==='low')results.sort((a,b)=>a.price-b.price);
  if(sort==='high')results.sort((a,b)=>b.price-a.price);
  if(sort==='popular')results.sort((a,b)=>(b.popularity??-1)-(a.popularity??-1));
  return results;
}