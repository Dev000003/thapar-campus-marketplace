"use client";
import {useState,useEffect,type FormEvent} from 'react';
import {useRouter} from 'next/navigation';
import {classroom,enterCampus,hasSession,startCampusLogin} from '@/lib/market';
import {explain,useMarket} from './store';
import {Heading} from './common';
type Fields={name:string;email:string;hostel:string};
const storageKey='campusx:pending-profile';
export function Auth({register=false}:{register?:boolean}){
 const {data,refresh}=useMarket(),router=useRouter(),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function finish(fields:Fields){await enterCampus(fields);sessionStorage.removeItem(storageKey);await refresh();router.replace('/dashboard')}
 useEffect(()=>{const pending=sessionStorage.getItem(storageKey);if(!pending||classroom)return;
 let live=true;hasSession().then(async signedIn=>{if(live&&signedIn){setBusy(true);try{await finish(JSON.parse(pending))}catch(e){setError(explain(e));sessionStorage.removeItem(storageKey)}finally{setBusy(false)}}}).catch(e=>{if(live)setError(explain(e))});return()=>{live=false}},[]);
 async function submit(e:FormEvent<HTMLFormElement>){e.preventDefault();const f=new FormData(e.currentTarget),fields={name:String(f.get('name')).trim(),email:String(f.get('email')).trim().toLowerCase(),hostel:String(f.get('hostel'))};setBusy(true);setError('');
 try{if(classroom || await hasSession()){await finish(fields);return}
 sessionStorage.setItem(storageKey,JSON.stringify(fields));await startCampusLogin(location.origin+'/login');
 }catch(e){setError(explain(e))}finally{setBusy(false)}}
 return <><Heading title={register?'Create your campus profile':'Student sign-in'}/><form className="editor panel" onSubmit={submit}><label>Full name<input name="name" required minLength={2} maxLength={80} autoComplete="name"/></label><label>Thapar email<input name="email" type="email" required pattern="[^@\s]+@thapar\.edu" title="Use your @thapar.edu email" autoComplete="email"/></label><label>Hostel<select name="hostel" defaultValue="" required><option value="" disabled>Select your hostel</option>{data.hostels.map(h=><option key={h.code} value={h.code}>{h.name}</option>)}</select></label>
 <small>{classroom?'Classroom demo: any @thapar.edu address can be entered here without email verification. Use fictional details.':'Your Google account must match this @thapar.edu email.'}</small>{error&&<p className="notice error" role="alert">{error}</p>}<button className="btn primary" disabled={busy}>{busy?'Opening…':'Continue'}</button></form></>}
