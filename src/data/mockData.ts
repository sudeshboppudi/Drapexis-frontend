export const categories=['Men’s Fashion','Women’s Fashion','Kids’ Fashion','Girls’ Fashion','Electronics','Home & Kitchen','Beauty & Personal Care','Footwear & Accessories'];
const samples: [string,number,number,string,number][] = [
 ['Wireless Headphones',1999,3999,'headphones',4],
 ['Sneakers',1499,2999,'sneakers',7],
 ['Cotton Shirt',799,1499,'shirt',0],
 ['Ruby Midi Dress',999,1999,'dress',1],
 ['Kids Hoodie',599,1299,'hoodie',2],
 ['Lilac Dress',899,1499,'lilac',3],
 ['Table Lamp',699,1299,'lamp',5],
 ['Repair Cream',899,1499,'cream',6]
];
export const products=samples.map(([name,price,original,file,id])=>({
  id,name,price,original,image:`/showcase/${file}.png`,category:categories[id]
}));
export const money=(n:number)=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0}).format(n);
