const $=s=>document.querySelector(s), main=$('#main'),modal=$('#modal'),links=$('#links')
const demo=!!window.simulate, admin=demo?location.hash==='#admin':document.body.dataset.page==='admin'
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const labels={draft:'Draf',soon:'Terjadwal',live:'Sedang live',done:'Selesai'}
const fmt=(s,opts)=>new Date(s).toLocaleString('id-ID',{timeZone:'Asia/Jakarta',...opts})
const date=s=>fmt(s,{weekday:'long',day:'numeric',month:'long',year:'numeric'})
const time=s=>fmt(s,{hour:'2-digit',minute:'2-digit',hourCycle:'h23'})+' WIB'
const inputDate=s=>new Date(+new Date(s)+25200000).toISOString().slice(0,16)
const badge=e=>`<span class="badge ${e.state}">${labels[e.state]}</span>`
let timer,events=[],selected='',playing='',offset=0,latest='',sequence=0
function toast(msg){clearTimeout(timer);$('#toast').textContent=msg;timer=setTimeout(()=>$('#toast').textContent='',4800)}
async function api(action,data={}){
 if(demo)return window.simulate(action,data)
 const r=await fetch('/api/room',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...data})})
 const x=await r.json()
 if(!r.ok){if(admin&&r.status===401)login();throw Error(x.error||'Permintaan gagal.')}
 return x
}
function popup(html){modal.innerHTML='<button class="close" aria-label="Tutup" data-act="close">×</button>'+html;modal.showModal()}
const button=(act,label,id='',cls='light')=>`<button type="button" class="${cls}" data-act="${act}" data-id="${id}">${label}</button>`
const row=(e,buttons)=>`<article class="row"><time><b>${fmt(e.starts,{day:'2-digit'})}</b>${fmt(e.starts,{month:'short'})}</time><div class="grow"><strong>${esc(e.title)}</strong><small>${time(e.starts)} · ${labels[e.state]}</small></div>${buttons}</article>`
function draw(){
 const e=events.find(v=>v.id===selected)||events[0]
 selected=e?.id||''
 main.innerHTML=`<section class="hero"><div class="art"><img src="/onjkt.webp" alt="Komunitas onJKT48"></div><div class="info"><div class="kicker"><i></i> NOBAR KOMUNITAS ${e?badge(e):''}</div><h1>${e?esc(e.title):'Nobar bareng onJKT48'}</h1>${e?`<p>${date(e.starts)}<br>${time(e.starts)}</p><button data-act="join" class="white">Masuk ruang nobar <span>→</span></button>`:'<p>Belum ada acara terjadwal.<br>Cek lagi nanti, ya!</p>'}</div></section>
 <section id="schedule"><div class="heading"><h2>Jadwal nobar</h2><span>Waktu Indonesia Barat</span></div>${events.map(v=>row(v,button('choose','Masuk ↗',v.id))).join('')||'<p>Jadwal akan muncul setelah admin membuka acara.</p>'}</section>`
}
async function refresh(){
 const n=++sequence
 const list=await api('list')
 if(n!==sequence||(modal.open&&!playing))return
 const changed=JSON.stringify(events)!==JSON.stringify(list)
 events=list
 if(!selected)selected=events[0]?.id||''
 if(!selected){playing='';draw();return}
 const e=events.find(v=>v.id===selected)
 const x=e&&!browsing?await api('check',{id:selected}):{}
 if(n!==sequence||(modal.open&&!playing))return
 if(x.access)watch(e,x)
 else if(playing||changed||!$('.hero')){if(playing)toast('Akses berakhir atau acara ditutup.');playing='';draw()}
}
function watch(e,x){
 const key=e.id+':'+x.video
 if(key===playing)return
 playing=key
 modal.close()
 main.innerHTML=`<section class="room">${button('back','← Semua acara')}<h2>${esc(e.title)}</h2><p>${date(e.starts)} · ${time(e.starts)}</p><div class="screen">${!x.video?'Token diterima. Menunggu admin memulai siaran…':demo?'Akses berhasil · Pemutar YouTube aktif di situs produksi.':`<iframe src="https://www.youtube-nocookie.com/embed/${x.video}?playsinline=1" title="Siaran YouTube" allow="encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`}</div></section>`
}
let browsing=false
async function choose(id){
 ++sequence
 selected=id
 const e=events.find(v=>v.id===id)
 if(!e)return
 const x=await api('check',{id})
 if(selected!==id||modal.open)return
 if(x.access){browsing=false;return watch(e,x)}
 popup(`<h2>Masuk ruang nobar</h2><p>${esc(e.title)}</p><form id="enter"><label>Token acara<input name="code" placeholder="ON-XXXX-XXXX-XXXX-XXXX-XXXX" required maxlength="50" autocomplete="off" autofocus></label><small>${demo?'Coba token DEMO48':'Token terikat ke browser ini setelah berhasil masuk.'}</small><button>Masuk →</button></form>`)
}
function login(){
 links.innerHTML='<a href="/">Halaman nobar</a>'
 main.innerHTML=`<form class="panel login" id="login"><h2>Studio onJKT48</h2><label>Email admin<input name="email" type="email" required autocomplete="username"></label><label>Kata sandi<input type="password" name="password" required autocomplete="current-password"></label><button>Masuk</button></form>`
}
async function dashboard(){
 events=await api('events')
 links.innerHTML='<a href="/">Lihat situs</a>'+button('logout','Keluar')
 main.innerHTML=`<div class="heading"><h2>Studio acara</h2>${button('edit','＋ Acara baru','','primary')}</div>${events.map(e=>row(e,button('edit','Atur',e.id)+button('tokens','Token',e.id))).join('')||'<p>Buat acara pertama untuk menyiapkan token.</p>'}`
}
function edit(id){
 const e=events.find(v=>v.id===id)||{starts:new Date(),state:'draft'}
 main.innerHTML=`<form class="panel" id="save">${button('dashboard','← Studio')}<h2>${id?'Atur acara':'Acara baru'}</h2><input type="hidden" name="id" value="${id}"><label>Nama acara<input name="title" required maxlength="90" value="${esc(e.title)}"></label><label>Jadwal (WIB)<input type="datetime-local" name="starts" required value="${inputDate(e.starts)}"></label><label>Link YouTube<input name="link" type="url" required placeholder="https://www.youtube.com/live/…" value="${e.video?'https://youtu.be/'+e.video:''}"></label><label>Status<select name="state">${Object.entries(labels).map(([k,v])=>`<option value="${k}" ${e.state===k?'selected':''}>${v}</option>`).join('')}</select></label><small>Terjadwal membuka ruang tunggu. Pilih Sedang live untuk menayangkan video. Draf dan Selesai menutup ruang.</small><button>Simpan acara</button></form>`
}
async function tokens(id,page=0){
 selected=id;offset=page
 const list=await api('passes',{id,offset})
 main.innerHTML=`${button('dashboard','← Studio')}<h2>Token · ${esc(events.find(e=>e.id===id).title)}</h2><form id="issue" class="row"><label class="grow">Jumlah token<input name="count" type="number" min="1" max="200" value="1" required></label><button>Buat token</button></form><div class="heading"><h3>Daftar token</h3>${button('reload','Perbarui')}</div>${list.map(p=>`<article class="row"><div class="grow"><strong>…${esc(p.hint)}</strong><small>${p.revoked?'Dicabut':p.used?'Aktif · '+date(p.used)+' '+time(p.used):'Belum dipakai'}</small></div>${p.revoked?'':(p.used?button('reset','Lepas',p.id):'')+button('revoke','Cabut',p.id)}</article>`).join('')||'<p>Tidak ada token di halaman ini.</p>'}${offset?button('prev','← Sebelumnya'):''} ${list.length===100?button('next','Berikutnya →'):''}`
}
async function run(el,fn){
 if(el)el.disabled=true
 try{await fn()}catch(e){
 if(modal.open){modal.querySelector('.error')?.remove();const p=document.createElement('p');p.className='error';p.textContent=e.message;modal.append(p)}
 else toast(e.message)
 }finally{if(el)el.disabled=false}
}
document.addEventListener('submit',ev=>{
 ev.preventDefault()
 const f=ev.target,data=Object.fromEntries(new FormData(f))
 run(ev.submitter,async()=>{
 switch(f.id){
 case 'enter':{
 const x=await api('enter',{...data,id:selected})
 if(!x.access)throw Error('Akses belum aktif.')
 browsing=false;watch(events.find(e=>e.id===selected),x);break}
 case 'login':await api('login',data);await dashboard();break
 case 'save':await api('save',{...data,starts:new Date(data.starts+':00+07:00').toISOString()});await dashboard();toast('Acara disimpan.');break
 case 'issue':{
 latest=(await api('issue',{id:selected,count:Number(data.count)})).join('\n')
 popup(`<h2>Token siap dibagikan</h2><p>Simpan sekarang. Kode lengkap hanya muncul sekali.</p><textarea readonly rows="7">${esc(latest)}</textarea>${button('download','Unduh TXT','','primary')} ${button('copy','Salin semua')}`)
 await tokens(selected);break}
 }
 })
})
document.addEventListener('click',ev=>{
 const b=ev.target.closest('[data-act]')
 if(!b)return
 const {act,id}=b.dataset
 run(b,async()=>{
 switch(act){
 case 'close':modal.close();break
 case 'help':popup('<h2>Cara masuk</h2><p>1. Pilih acara sesuai token dari pengurus komunitas.</p><p>2. Masukkan token di browser yang akan dipakai menonton.</p><p>3. Saat siaran dibuka, tekan play. Kalau pindah perangkat atau menghapus cookie, minta admin melepas token lama.</p>');break
 case 'join':case 'choose':await choose(id||selected);break
 case 'back':browsing=true;sequence++;playing='';draw();break
 case 'logout':await api('logout');login();break
 case 'dashboard':await dashboard();break
 case 'edit':edit(id);break
 case 'tokens':await tokens(id);break
 case 'reload':case 'next':case 'prev':await tokens(selected,offset+(act==='next'?100:act==='prev'?-100:0));break
 case 'reset':case 'revoke':
 if(confirm(act==='reset'?'Putus akses browser lama dan izinkan token dipakai lagi?':'Cabut token secara permanen?')){await api(act,{id});await tokens(selected,offset)}break
 case 'download':{
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([latest],{type:'text/plain'}));a.download='onJKT48-'+selected+'.txt';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);break}
 case 'copy':await navigator.clipboard.writeText(latest);b.textContent='Tersalin';break
 }
 })
})
modal.onclose=()=>{latest='';modal.innerHTML=''}
if(demo){
 window.onhashchange=()=>location.reload()
 document.querySelector('.brand').href='#home'
 document.body.insertAdjacentHTML('afterbegin','<aside>DEMO · Token DEMO48 &nbsp; / &nbsp; <a href="'+(admin?'#home':'#admin')+'">'+(admin?'Penonton':'Studio admin')+' ↗</a></aside>')
}
if(admin)run(null,dashboard)
else{
 links.innerHTML='<a href="'+(demo?'#home':'#schedule')+'" id="jump">Jadwal</a>'+button('help','Cara masuk')
 $('#jump').onclick=e=>{e.preventDefault();if(playing){browsing=true;sequence++;playing='';draw()}$('#schedule')?.scrollIntoView({behavior:'smooth'})}
 main.innerHTML='<p>Memuat jadwal…</p>'
 async function poll(){
 if(!modal.open||playing){
 try{await refresh()}catch(e){if(playing){playing='';draw()}toast(e.message);if(!events.length)main.innerHTML='<p>Jadwal belum bisa dimuat. Mencoba lagi…</p>'}
 }
 setTimeout(poll,playing?15000:30000)
 }
 poll()
}


