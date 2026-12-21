const key='drapexis_ref';
const info=key+'_context';
const valid=/^DRP-[A-Za-z0-9_-]{1,64}$/;

export function rememberReferral(code:string,slug:string){
  if(!valid.test(code)||!slug)return;
  try{
    localStorage.setItem(info,JSON.stringify({slug,code}));
    localStorage.setItem(key,code);
  }catch{/* Browsing must still work when storage is blocked. */}
}

function read(){
  const code=localStorage.getItem(key);
  const context=JSON.parse(localStorage.getItem(info)||'null');
  if(code&&valid.test(code)&&context?.code===code&&context.slug)return context as {code:string;slug:string;userId?:string};
}

export function bindReferral(slug:string,userId:string){
  try{
    const ref=read();
    if(ref?.slug===slug&&!ref.userId)localStorage.setItem(info,JSON.stringify({...ref,userId}));
  }catch{}
}

export function checkoutReferral(userId:string,slugs:string[]){
  try{
    const ref=read();
    if(ref&&(!ref.userId||ref.userId===userId)&&slugs.includes(ref.slug))return ref.code;
  }catch{}
}

export function finishReferral(code?:string){
  try{
    if(code&&localStorage.getItem(key)===code){
      localStorage.removeItem(key);
      localStorage.removeItem(info);
    }
  }catch{}
}
