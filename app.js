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
 const x=await r.json().catch(()=>{throw Error('Respons server tidak valid. Cek deployment API.')})
 if(!r.ok){if(admin&&r.status===401)login();throw Error(x.error||'Permintaan gagal.')}
 return x
}
function popup(html){modal.innerHTML='<button class="close" aria-label="Tutup" data-act="close">×</button>'+html;modal.showModal()}
const button=(act,label,id='',cls='light')=>`<button type="button" class="${cls}" data-act="${act}" data-id="${id}">${label}</button>`
const row=(e,buttons)=>`<article class="row"><time><b>${fmt(e.starts,{day:'2-digit'})}</b>${fmt(e.starts,{month:'short'})}</time><div class="grow"><strong>${esc(e.title)}</strong><small>${time(e.starts)} · ${labels[e.state]}</small></div>${buttons}</article>`
const waNumber='6285381604786'
function requestToken(e){
 const text=['Halo admin onJKT48! 👋','Aku mau minta token nobar untuk acara ini.','',e.title,date(e.starts)+' · '+time(e.starts),'','Gimana cara dapetinnya, ya? Terima kasih!'].join('\n')
 return `<a class="get-token" href="https://wa.me/${waNumber}?text=${encodeURIComponent(text)}" target="_blank" rel="noopener noreferrer"><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><path d="M4 17A10 10 0 1 1 8 21L2 22Z"/><path fill="currentColor" stroke="none" d="M8 6Q6 7 7 10Q9 16 15 17Q18 17 18 14L15 12.5L13.5 14Q11 13 10 10.5L11 9L9.5 6Z"/></svg>Dapatkan token via WhatsApp</a>`
}
function ordered(list){
 const rank={live:0,soon:1,draft:2,done:3}
 return [...list].sort((a,b)=>rank[a.state]-rank[b.state]||(a.state==='done'?-1:1)*(Date.parse(a.starts)-Date.parse(b.starts)))
}
const cover=e=>demo&&e.poster?'data:image/jpeg;base64,'+e.poster:e.poster_key?'/api/room?id='+e.id+'&v='+e.poster_key:'/onjkt.webp'
function draw(){
 selected=events[0]?.id||''
 main.innerHTML=`<div class="mast hero"><div><div class="kicker"><i></i> ONJKT48 COMMUNITY</div><h1>Ruang nobar</h1><p>Pilih acara dan masuk dengan token kamu.</p></div><img src="/onjkt.webp" alt="onJKT48"></div>
 <section id="schedule"><div class="heading"><h2>Jadwal nobar</h2><span>Waktu Indonesia Barat</span></div><div class="grid">${events.map(e=>`<article class="card"><div class="photo"><img loading="lazy" src="${cover(e)}" alt="${esc(e.title)}"></div><div class="details">${badge(e)}<small>${date(e.starts)} · ${time(e.starts)}</small><h3>${esc(e.title)}</h3><p>${esc(e.description)}</p>${button('choose','Masuk dengan token →',e.id,'primary')}${requestToken(e)}</div></article>`).join('')||'<p>Belum ada acara terjadwal.</p>'}</div></section>`
}

async function refresh(){
 const n=++sequence
 const list=await api('list')
 if(n!==sequence||(modal.open&&!playing))return
 const changed=JSON.stringify(events)!==JSON.stringify(ordered(list))
 events=ordered(list)
 if(!selected)selected=events[0]?.id||''
 if(!selected){playing='';draw();return}
 const e=events.find(v=>v.id===selected)
 const x=e&&!browsing?await api('check',{id:selected}):{}
 if(n!==sequence||(modal.open&&!playing))return
 if(x.access)watch(e,x)
 else if(playing||changed||!$('.hero')){if(playing)toast('Akses berakhir atau acara ditutup.');playing='';draw()}
}
function watch(e,x){
 const key=[e.id,x.state,x.video,e.starts,e.title].join(':')
 if(key===playing)return
 playing=key
 modal.close()
 main.innerHTML=`<section class="room">${button('back','← Semua acara')}<h2>${esc(e.title)}</h2><p>${date(e.starts)} · ${time(e.starts)}</p><div class="screen">${!x.video?(x.state==='done'?'Siaran sudah selesai. Akses kamu tetap aktif.':'Token diterima. Menunggu admin memulai siaran…'):demo?'Akses berhasil · Pemutar YouTube aktif di situs produksi.':`<iframe src="https://www.youtube-nocookie.com/embed/${x.video}?playsinline=1" title="Siaran YouTube" allow="encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`}</div></section>`
}
let browsing=true
async function choose(id){
 ++sequence
 selected=id
 const e=events.find(v=>v.id===id)
 if(!e)return
 const x=await api('check',{id})
 if(selected!==id||modal.open)return
 if(x.access){browsing=false;return watch(e,x)}
 popup(`<h2>Masuk ruang nobar</h2><p>${esc(e.title)}</p><form id="enter"><label>Token acara<input name="code" placeholder="ON-XXXX-XXXX-XXXX-XXXX-XXXX" required maxlength="50" autocomplete="off" autofocus></label><small>${demo?'Coba token DEMO48':'Token terikat ke browser ini setelah berhasil masuk.'}</small><button>Masuk →</button>${requestToken(e)}</form>`)
}
function login(){
 links.innerHTML='<a href="/">Halaman nobar</a>'
 main.innerHTML=`<form class="panel login" id="login"><h2>Studio onJKT48</h2><label>Email admin<input name="email" type="email" required autocomplete="username"></label><label>Kata sandi<input type="password" name="password" required autocomplete="current-password"></label><button>Masuk</button></form>`
}
let posterChange,converting=false
let archiveView=false
async function dashboard(showArchive=false){
 events=ordered(await api('events'))
 archiveView=showArchive
 const active=events.filter(e=>!e.archived),saved=events.filter(e=>e.archived)
 const tabs=`<div class="sections">${button('dashboard','Di streaming ('+active.length+')','',archiveView?'light':'primary')}${button('archives','Arsip ('+saved.length+')','',archiveView?'primary':'light')}</div>`
 links.innerHTML='<a href="/">Lihat situs ↗</a>'+button('logout','Keluar')
 if(archiveView){
 main.innerHTML=`<div class="heading"><h2>Arsip acara</h2></div>${tabs}<p class="hint">Acara di sini tidak tampil di halaman streaming. Token lama bisa dipakai lagi setelah acara dipulihkan.</p>
 ${saved.map(e=>`<article class="row"><div class="grow"><strong>${esc(e.title)}</strong><small>${date(e.starts)} · ${time(e.starts)}</small></div>${button('restore','Pulihkan',e.id)}</article>`).join('')||'<p>Belum ada acara yang diarsipkan.</p>'}`
 return
 }
 main.innerHTML=`<div class="heading"><div><div class="eyebrow">STUDIO ONJKT48</div><h2>Kelola acara</h2></div>${button('edit','＋ Buat acara','','primary')}</div>
 ${tabs}<p class="hint">Semua status bisa dimasuki dengan token. Video hanya tampil saat live.</p>
 ${active.map(e=>`<article class="studio"><img src="${cover(e)}" alt=""><div class="meta">${badge(e)}<h3>${esc(e.title)}</h3><small>${date(e.starts)} · ${time(e.starts)}</small>
 <div class="actions">${button('edit','Edit acara',e.id)}${button('tokens','Kelola token',e.id)}</div></div>
 <div class="control"><strong>Kontrol siaran</strong><small>${e.video?'✓ Link YouTube tersimpan':'Tambahkan link lewat Edit acara untuk memulai live.'}</small>
 <div class="actions">${['soon','live','done'].map(k=>`<button type="button" data-act="${k}" data-id="${e.id}" class="${e.state===k?'current':'neutral'}" ${e.state===k||k==='live'&&!e.video?'disabled':''}>${k==='live'?'Live':labels[k]}</button>`).join('')}</div>
 ${e.state==='done'?button('archive','Hapus dari halaman utama',e.id,'archiveAction'):''}</div></article>`).join('')||'<div class="panel">Belum ada acara. Klik Buat acara untuk menjadwalkan nobar pertama.</div>'}`
}
function edit(id){
 const e=events.find(v=>v.id===id)||{starts:new Date()}
 posterChange=undefined;converting=false
 main.innerHTML=`<form class="panel editor" id="save">${button('dashboard','← Daftar acara')}<h2>${id?'Edit acara':'Buat acara'}</h2>
 <div class="fields"><div class="stack"><input type="hidden" name="eventId" value="${id}"><label>Judul acara<input name="title" required maxlength="90" placeholder="Contoh: Pajama Drive" value="${esc(e.title)}"></label>
 <label>Jadwal (WIB)<input type="datetime-local" name="starts" required value="${inputDate(e.starts)}"></label>
 <label>Link YouTube ${e.state==='live'?'(wajib saat live)':'(opsional)'}<input name="link" type="text" inputmode="url" placeholder="https://youtube.com/live/…" ${e.state==='live'?'required':''} value="${e.video?'https://youtu.be/'+e.video:''}"></label>
 <label>Tentang acara<textarea name="description" maxlength="1200" rows="4" placeholder="Info singkat untuk penonton">${esc(e.description)}</textarea></label></div>
 <div class="stack"><label>Poster acara<input id="photo" type="file" accept="image/jpeg,image/png,image/webp"></label><img id="preview" src="${cover(e)}" alt="Pratinjau poster"><small>JPG, PNG atau WebP hingga 12 MB. Tanpa foto, poster komunitas akan dipakai.</small>${button('remove','Pakai poster bawaan')}</div></div>
 <small>${id?'Status dapat diubah di daftar acara.':'Acara baru langsung terjadwal. Aktifkan live dari daftar acara saat sudah siap.'}</small>
 <div id="feedback" role="status"></div><button type="submit">Simpan acara</button></form>`
 window.scrollTo(0,0)
 const form=$('#save'),picker=$('#photo')
 picker.onchange=async()=>{
 const file=picker.files[0]
 if(!file)return
 const notice=$('#feedback'),submit=form.querySelector('[type=submit]'),remove=form.querySelector('[data-act=remove]')
 converting=submit.disabled=remove.disabled=picker.disabled=true
 notice.textContent='Menyiapkan foto…'
 try{
 if(file.size>12*1024**2||!['image/jpeg','image/webp','image/png'].includes(file.type))throw Error('Pilih JPG, PNG atau WebP maksimal 12 MB.')
 const image=await createImageBitmap(file)
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
 const factor=Math.min(1,1280/Math.max(image.width,image.height))
 canvas.width=Math.max(1,Math.round(image.width*factor));canvas.height=Math.max(1,Math.round(image.height*factor))
 ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height)
 ctx.drawImage(image,0,0,canvas.width,canvas.height);image.close()
 let jpeg
 for(const q of [.88,.77,.63,.48,.32]){jpeg=canvas.toDataURL('image/jpeg',q);if(jpeg.length<700000)break}
 if(jpeg.length>=700000||!jpeg.startsWith('data:image/jpeg;base64,'))throw Error('Gunakan foto berukuran lebih kecil.')
 if(!form.isConnected)return
 posterChange=jpeg.split(',')[1];$('#preview').src=jpeg;notice.textContent='Poster siap disimpan.'
 }catch(err){picker.value='';notice.textContent=err.message||'Foto tidak terbaca.'}
 finally{if(form.isConnected)converting=submit.disabled=remove.disabled=picker.disabled=false}
 }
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
 switch(f.getAttribute('id')){
 case 'enter':{
 const x=await api('enter',{...data,id:selected})
 if(!x.access)throw Error('Akses belum aktif.')
 browsing=false;watch(events.find(e=>e.id===selected),x);break}
 case 'login':await api('login',data);await dashboard();break
 case 'save':{
 const notice=$('#feedback')
 notice.textContent='Menyimpan…'
 try{
 if(converting)throw Error('Tunggu hingga pratinjau poster siap.')
 if(!data.title.trim())throw Error('Judul wajib diisi.')
 const starts=new Date(data.starts.slice(0,16)+':00+07:00').toISOString()
 const result=await api('save',{id:data.eventId,title:data.title,description:data.description,starts,link:data.link.trim(),poster:posterChange})
 notice.textContent='Tersimpan.'
 await dashboard()
 toast('Acara disimpan.')
 }catch(err){notice.textContent=err.message;throw err}
 break}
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
 case 'help':popup('<h2>Cara masuk</h2><p>1. Pilih acara. Kalau belum punya token, tekan Dapatkan token via WhatsApp lalu kirim pesan ke admin.</p><p>2. Masukkan token di browser yang akan dipakai menonton.</p><p>3. Saat siaran dibuka, tekan play. Kalau pindah perangkat atau menghapus cookie, minta admin melepas token lama.</p>');break
 case 'join':case 'choose':await choose(id||selected);break
 case 'back':browsing=true;sequence++;playing='';draw();break
 case 'logout':await api('logout');login();break
 case 'dashboard':await dashboard();break
 case 'archives':await dashboard(true);break
 case 'archive':case 'restore':{
 const e=events.find(v=>v.id===id)
 if(!e||e.state!=='done'||!!e.archived!==(act==='restore'))return
 const title=esc(e.title),removing=act==='archive'
 popup(`<h2>${removing?'Hapus dari streaming?':'Pulihkan acara?'}</h2><p><strong>${title}</strong></p><p>${removing?'Acara akan dipindahkan ke Arsip dan tidak bisa dibuka penonton. Poster dan token tetap tersimpan.':'Acara akan tampil kembali dengan status Selesai. Token yang masih aktif bisa digunakan lagi.'}</p><div class="actions">${button('close','Batal')}${button(removing?'confirmArchive':'confirmRestore',removing?'Ya, hapus':'Ya, pulihkan',id,'primary')}</div>`)
 break}
 case 'confirmArchive':case 'confirmRestore':{
 const removing=act==='confirmArchive'
 await api(removing?'archive':'restore',{id})
 modal.close()
 await dashboard()
 toast(removing?'Acara dipindahkan ke Arsip.':'Acara kembali ke daftar streaming.')
 break}

 case 'edit':edit(id);break
 case 'remove':posterChange=null;$('#photo').value='';$('#preview').src='/onjkt.webp';break
 case 'live':case 'soon':case 'done':
 if(confirm('Ubah status “'+events.find(e=>e.id===id).title+'” menjadi '+labels[act]+'?')){
 await api('status',{id,state:act});await dashboard();toast('Status diperbarui.')
 }break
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


