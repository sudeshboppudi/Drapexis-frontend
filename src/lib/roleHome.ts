export function roleHome(role:string){
  switch(role){
    case 'SELLER': return '/seller/dashboard';
    case 'RESELLER': return '/reseller/dashboard';
    case 'ADMIN': return '/admin';
    default: return '/profile';
  }
}
