import {randomBytes,createHash} from 'node:crypto'
const hash=v=>createHash('sha256').update(v).digest('hex')
const fail=(msg,status=400)=>{throw Object.assign(new Error(msg),{status})}
const uuid=v=>/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(String(v))?String(v):fail('ID tidak valid.')
export function youtube(s){
 let u
 try{u=new URL(s)}catch{return ''}
 if(!['https:','http:'].includes(u.protocol))return ''
 const h=u.hostname.replace(/^(www\.|m\.|music\.)/,'')
 const id=h==='youtu.be'?u.pathname.slice(1):['youtube.com','youtube-nocookie.com'].includes(h)?
 (u.pathname==='/watch'?u.searchParams.get('v'):u.pathname.match(/^\/(?:live|embed|shorts)\/([^/]+)\/?$/)?.[1]):''
 return /^[a-zA-Z0-9_-]{11}$/.test(id||'')?id:''
}
export default async function handler(req,res){
 res.setHeader('Cache-Control','private, no-store')
 try{
 if(req.method!=='POST'||req.headers.origin!=='https://'+req.headers.host||req.headers['content-type']?.split(';')[0]!=='application/json')fail('Permintaan ditolak.',403)
 const {SUPABASE_URL:url,SUPABASE_SERVICE_ROLE_KEY:key,ADMIN_USER_ID:owner}=process.env
 if(!url||!key||!owner)fail('Konfigurasi server belum lengkap.',503)
 const {action:a,id,title,starts,state,link,count,email,password,code}=req.body||{}
 const cookie=n=>req.headers.cookie?.split(/; */).find(c=>c.startsWith('__Host-'+n+'='))?.split('=').slice(1).join('=')||''
 const set=(n,v,t)=>res.setHeader('Set-Cookie','__Host-'+n+'='+v+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age='+t)
 async function call(path,method='GET',data,token=key,auth=false){
 const r=await fetch(url.replace(/\/$/,'')+(auth?'/auth/v1/':'/rest/v1/')+path,{method,headers:{apikey:key,Authorization:'Bearer '+token,'Content-Type':'application/json',Prefer:'return=representation'},body:JSON.stringify(data),signal:AbortSignal.timeout(9500)})
 if(!r.ok){
 console.error('onJKT48',a?.toString().slice(0,16),r.status)
 if(r.status===429)fail('Terlalu banyak percobaan. Tunggu sebentar.',429)
 if(auth)fail('Login gagal atau sesi berakhir.',401)
 fail('Gagal mengakses data. Cek konfigurasi dan setup.sql.',502)
 }
 return r.status===204?null:r.json()
 }
 const out=x=>res.status(200).json(x)
 let device=cookie('seat')
 if(a==='list'){
 if(!/^[a-f0-9]{64}$/.test(device))set('seat',randomBytes(32).toString('hex'),15552000)
 return out(await call('on_events?select=id,title,starts,state&state=in.(live,soon)&order=state.asc,starts.asc'))
 }
 if(a==='enter'||a==='check'){
 uuid(id)
 if(!/^[a-f0-9]{64}$/.test(device))fail('Izinkan cookie lalu muat ulang.')
 const d=hash(device)
 if(a==='enter'){
 const k=String(code).replace(/[\s-]/g,'').toUpperCase()
 if(!/^ON[A-F0-9]{20}$/.test(k))fail('Format token salah.')
 const result=await call('rpc/on_enter','POST',{e:id,d,k:hash(k)})
 if(result!=='ok')fail(result==='bound'?'Token dipakai di browser lain. Hubungi admin.':result==='closed'?'Ruang sudah ditutup.':'Token tidak aktif atau salah acara.')
 }
 const [pass]=await call('on_passes?select=id&event=eq.'+id+'&device=eq.'+d+'&revoked=eq.false')
 if(!pass)return out({})
 const [e]=await call('on_events?id=eq.'+id+'&state=in.(live,soon)&select=state,video')
 return out(e?{access:true,video:e.state==='live'?e.video:null}:{})
 }
 if(a==='logout'){set('admin','',0);return out({})}
 if(a==='login'){
 if(typeof email!=='string'||typeof password!=='string'||!password)fail('Lengkapi login.')
 const x=await call('token?grant_type=password','POST',{email,password},key,true)
 if(x.user?.id!==owner)fail('Akses ditolak.',403)
 set('admin',x.access_token,Math.min(3600,x.expires_in))
 return out({})
 }
 const jwt=cookie('admin')
 if(!jwt||(await call('user','GET',undefined,jwt,true)).id!==owner)fail('Masuk sebagai admin.',401)
 if(a==='events')return out(await call('on_events?order=starts.desc'))
 if(a==='save'){
 const video=youtube(link)
 if(!video)fail('Masukkan link video atau live YouTube yang valid.')
 if(!['draft','soon','live','done'].includes(state)||!title?.trim()||title.length>90||!Number.isFinite(Date.parse(starts)))fail('Periksa data acara.')
 const [event]=await call('on_events'+(id?'?id=eq.'+uuid(id):''),id?'PATCH':'POST',{title:title.trim(),starts,state,video})
 if(!event)fail('Acara tidak ditemukan.')
 return out(event)
 }
 uuid(id)
 if(a==='passes')return out(await call('on_passes?select=id,hint,used,revoked&event=eq.'+id+'&order=created.desc,id.asc&limit=100&offset='+(Number.isSafeInteger(req.body.offset)&&req.body.offset>0?req.body.offset:0)))
 if(a==='issue'){
 if(!Number.isInteger(count)||count<1||count>200)fail('Jumlah harus 1–200.')
 const codes=Array.from({length:count},()=> 'ON-'+randomBytes(10).toString('hex').toUpperCase().match(/.{4}/g).join('-'))
 await call('on_passes','POST',codes.map(c=>({event:id,hint:c.slice(-9),digest:hash(c.replaceAll('-',''))})))
 return out(codes)
 }
 if(a==='reset'||a==='revoke'){
 const [p]=await call('on_passes?id=eq.'+id+'&revoked=eq.false','PATCH',a==='reset'?{device:null,used:null}:{device:null,revoked:true})
 if(!p)fail('Token sudah tidak aktif.')
 return out({})
 }
 fail('Aksi tidak dikenal.')
 }catch(e){res.status(e.status||500).json({error:e.status?e.message:'Server tidak bisa dihubungi. Coba lagi.'})}
}
