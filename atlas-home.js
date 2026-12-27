/* Tanner Atlas v23 — destination discovery */
window.AtlasHome=(function homeModule(){
  let ctx, selected, photoMap=new Map(), observer;
  const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
  function nextAirport(list,current,rng=Math.random){const pool=list.length>1?list.filter(a=>a.code!==current):list;return pool.length?pool[Math.min(pool.length-1,Math.floor(rng()*pool.length))]:null}
  const pick=a=>a?.length?a[Math.floor(Math.random()*a.length)]:null;
  function tiles(a){
    const code=a.code,r=ctx.runDestinations[code]||{},f=ctx.fishDestinations[code]||{},p=ctx.playDestinations[code]||{},l=ctx.listenDestinations[code]||{},d=ctx.readDestinations[code]||{};
    const run=pick([r.road,r.trail].filter(x=>x?.name)),fish=pick(ctx.catches.filter(x=>x.code===code)),play=pick((p.items||[]).filter(x=>["culture","event","dance"].includes(x.category))),music=pick([...(l.venues||[]),...(l.history||[]),...(l.events||[])]),book=pick((d.entries||[]).filter(x=>x.kind==="book"))||pick((d.entries||[]).filter(x=>x.kind==="author"));
    return [["run","Run",run?.name||"Running guide",run?.distance||"Find local paths"],["fish","Fish",fish?.species||pick(f.species)||f.water||"Fishing guide",fish?.spot||f.water||"Regional fishing resources"],["play","Play",play?.name||"Explore queer culture",play?"Community & local culture":"Destination discovery links"],["listen","Listen",music?.name||"Discover local music",music?.city||"Jazz & musical heritage"],["read","Read",book?.name||"Explore local literature",book?.author||"Writers, books & literary places"]];
  }
  function photo(a,variant="thumb"){return `<figure class="discovery-photo discovery-photo--${esc(variant)}" data-city-photo="${esc(a.code)}" data-photo-size="${esc(variant)}"><div class="discovery-photo-fallback"><strong>${esc(a.code)}</strong><small>Destination photo not yet available</small></div></figure>`}
  function card(a){return `<article class="discovery-airport"><a href="#/${esc(a.code)}" aria-label="${esc(a.code+", "+a.city+", "+a.country)}">${photo(a)}<div class="discovery-airport-info"><strong>${esc(a.code)}</strong><div><b>${esc(a.city)}</b><small>${esc(a.country)}</small>${a.status==="announced"?'<small class="discovery-new">2027 NEW</small>':''}</div></div></a></article>`}
  function draw(){
    const a=selected;if(!a)return;
    const target=document.getElementById("discovery-feature");
    target.innerHTML=`<div class="discovery-hero">${photo(a,"hero")}<div class="discovery-copy"><div class="label">YOUR NEXT DEPARTURE</div><span class="discovery-code">${esc(a.code)}</span><h2>${esc(a.city)}</h2><p>${esc(a.country)}${a.status==="announced"?" · Announced for 2027":""}</p><p>One destination. Five ways to explore it.</p><div class="discovery-actions"><a class="discovery-primary" href="#/${esc(a.code)}">Explore destination ↗</a>${ctx.saveButton("destination",a.code,a.city,"",a.country)}</div></div></div><div class="discovery-guides">${tiles(a).map(([k,n,t,sub])=>`<a href="#/${esc(a.code)}/${k}"><strong>${ctx.ai(k)} ${n} ↗</strong><span>${esc(t)}</span><small>${esc(sub)}</small></a>`).join("")}</div>`;
    hydrate(target);ctx.updateSavedUI();
  }
  function safePath(path){return typeof path==="string"&&/^[a-z0-9][a-z0-9/_-]*\.(jpg|jpeg|png|webp)$/i.test(path)&&!path.includes("..")}
  function safeSource(value){try{const u=new URL(value);return u.protocol==="https:"&&u.hostname==="commons.wikimedia.org"}catch{return false}}
  function attach(node){
    if(!node.isConnected||node.dataset.loaded)return;
    const row=photoMap.get(node.dataset.cityPhoto),thumb=node.dataset.photoSize==="thumb";
    const path=thumb?row?.thumb_path:row?.hero_path;if(!safePath(path))return;
    const base=String(window.ATLAS_CONFIG?.supabaseUrl||"").replace(/\/$/,"");if(!base&&!row.repository)return;
    node.dataset.loaded="1";const img=document.createElement("img");img.alt=row.caption||`${row.city}, ${row.country}`;img.decoding="async";img.loading="eager";
    img.addEventListener("load",()=>{if(!node.isConnected)return;node.classList.add("photo-ready");if(safeSource(row.source_url)){const a=document.createElement("a");a.href=row.source_url;a.target="_blank";a.rel="noopener noreferrer";a.className="discovery-credit";a.textContent=`${row.photo_kind==="airport"?"Airport photo · ":""}${row.author} · ${row.license}`;a.title=`${row.caption||row.city} — ${row.author} · ${row.license}; resized from Wikimedia Commons`;const card=node.closest(".discovery-airport");if(card)card.appendChild(a);else node.appendChild(a)}},{once:true});
    img.addEventListener("error",()=>{img.remove();delete node.dataset.loaded;node.classList.remove("photo-ready")},{once:true});
    node.appendChild(img);img.src=row.repository?"https://raw.githubusercontent.com/sfotxl/tanner-atlas/master/"+path:base+"/storage/v1/object/public/atlas-destination-photos/"+path;
  }
  function hydrate(root=document){
    if(!ctx)return;
    if(!observer&&typeof IntersectionObserver==="function")observer=new IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting){observer.unobserve(e.target);attach(e.target)}},{rootMargin:"200px"});
    for(const node of root.querySelectorAll("[data-city-photo]")){if(node.closest(".hidden")||node.dataset.loaded||!photoMap.has(node.dataset.cityPhoto))continue;if(observer)observer.observe(node);else attach(node)}
  }
  async function loadPhotos(){
    const cfg=window.ATLAS_CONFIG||{};
    const read=async(url,options={})=>{const res=await fetch(url,{...options,signal:AbortSignal.timeout(8000)});if(!res.ok)throw Error("Photo catalog "+res.status);return res.json()};
    const apply=rows=>{for(const r of rows)for(const code of r.airports||[])if(!photoMap.has(code))photoMap.set(code,r);hydrate()};
    // Catalog stored in Supabase when available; the repository archive requires no secret key.
    const database=async()=>{if(!cfg.supabaseUrl||!cfg.publishableKey)return;try{const rows=await read(cfg.supabaseUrl.replace(/\/$/,"")+"/rest/v1/atlas_destination_photos?select=airports,city,country,hero_path,thumb_path,source_url,author,license,license_url,caption&status=eq.ready&limit=1000",{headers:{apikey:cfg.publishableKey}});if(Array.isArray(rows))apply(rows)}catch(e){console.warn("Supabase photo catalog unavailable",e)}};
    const archive=async()=>{for(const url of ["https://raw.githubusercontent.com/sfotxl/tanner-atlas/master/photos/manifest.json","photos/manifest.json"]){try{const data=await read(url,{cache:"no-cache"});const rows=Object.values(data.records||{}).filter(r=>r.status==="ready"&&safePath(r.hero_path)&&safePath(r.thumb_path)&&r.hero_path.startsWith("photos/")&&r.thumb_path.startsWith("photos/")&&safeSource(r.source_url));apply(rows.map(r=>({...r,repository:true})));return}catch(e){}}};
    await Promise.all([database(),archive()]);
  }
  function mount(data){ctx=data;selected=nextAirport(ctx.airports,null);draw();document.getElementById("discovery-random").addEventListener("click",()=>{selected=nextAirport(ctx.airports,selected?.code);draw()});loadPhotos()}
  return {mount,card,photo,hydrate,nextAirport,esc};
})();
