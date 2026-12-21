import AdminOrders from './AdminOrders';
import {useEffect,useState} from 'react';
import {request} from '../lib/shopApi';
import {money} from '../lib/catalogue';

const sections=['sellers','resellers','products'] as const;
type Section=typeof sections[number];
type Entry={id:string;name?:string;user?:{name:string;email:string};businessName?:string;approvalStatus?:string;status?:string;sellingPrice?:number;category?:{name:string};seller?:{businessName:string}};
export default function AdminReview(){
  const [tab,select]=useState<Section>('sellers');
  const [entries,setEntries]=useState<Entry[]>([]);
  const [stats,setStats]=useState<Record<string,number>>();
  const [query,search]=useState('');
  const [pending,filter]=useState(true);
  const [busy,setBusy]=useState(true);
  const [attempt,retry]=useState(0);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  useEffect(()=>{
    let active=true;
    setBusy(true);setError('');setEntries([]);
    Promise.all(['dashboard',tab].map(key=>request('/admin/'+key,undefined,'GET',undefined,true)))
      .then(([summary,items])=>{if(active){setStats(summary.stats);setEntries(items[tab])}})
      .catch(()=>{if(active)setError('Could not load the review queue.')})
      .finally(()=>{if(active)setBusy(false)});
    return ()=>{active=false};
  },[tab,attempt]);
  async function decide(entry:Entry,status:'APPROVED'|'REJECTED'){
    const name=entry.name||entry.businessName||entry.user?.name;
    if(!confirm((status==='APPROVED'?'Approve ':'Reject ')+name+'?'))return;
    setBusy(true);setNotice('');setError('');
    try{
      await request('/admin/'+tab+'/'+encodeURIComponent(entry.id)+'/status',undefined,'PATCH',
        tab==='products'?{approvalStatus:status}:{status},true);
      setNotice(name+' · '+status.toLowerCase());retry(n=>n+1);
    }catch{setError('Could not confirm the change. Reload before retrying.');setBusy(false)}
  }
  const shown=entries.filter(row=>(!pending||(row.approvalStatus||row.status)==='PENDING')&&
    [row.name,row.businessName,row.user?.name,row.user?.email,row.seller?.businessName].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
  return <>
    {stats&&<div className="ptMetrics">{[['Accounts',stats.totalUsers],['Pending sellers',stats.pendingSellers],['Pending resellers',stats.pendingResellers],['Pending products',stats.pendingProducts]].map(([label,value])=>
      <div key={label}><span>{label}</span><strong>{value}</strong></div>)}</div>}
    <section className="ptPanel" id="reviews">
      <h2>Approval queue</h2>
      <div className="reviewButtons">{sections.map(key=><button key={key} disabled={busy||tab===key} aria-pressed={tab===key} onClick={()=>{
        setEntries([]);select(key);search('');setNotice('');
      }}>{key}</button>)}</div>
      <label>Search {tab}<input type="search" value={query} onChange={e=>search(e.target.value)}/></label>
      <button aria-pressed={pending} onClick={()=>filter(!pending)}>{pending?'Show all statuses':'Show pending only'}</button>
      {notice&&<p role="status">{notice}</p>}
      {busy?<p>Loading…</p>:error?<p role="alert">{error} <button onClick={()=>retry(n=>n+1)}>Retry</button></p>:
        !shown.length?<p>No matching {tab}.</p>:<div className="ptScroll"><table>
          <thead><tr><th>Name</th><th>Details</th><th>Status</th><th>Decision</th></tr></thead>
          <tbody>{shown.map(row=>{
            const status=row.approvalStatus||row.status;
            return <tr key={row.id}><td>{row.name||row.businessName||row.user?.name}</td>
              <td>{tab==='products'?[row.category?.name,row.seller?.businessName,money(row.sellingPrice||0)].filter(Boolean).join(' · '):row.user?.email}</td>
              <td>{status}</td><td>{status==='PENDING'&&<div className="reviewButtons">
                <button onClick={()=>decide(row,'APPROVED')}>Approve</button><button onClick={()=>decide(row,'REJECTED')}>Reject</button>
              </div>}</td></tr>;
          })}</tbody>
        </table></div>}
    </section>
    <AdminOrders/>
  </>;
}
