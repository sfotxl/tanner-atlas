/* Tanner Atlas United nonstop route explorer */
window.AtlasMap=(function networkModule(){
  let dataPromise, currentRoot, selectedOrigin="IAH", zoom=1, center=[500,250];
  const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
    const rad=x=>x*Math.PI/180,deg=x=>x*180/Math.PI;
  const xyz=p=>[Math.cos(rad(p[0]))*Math.cos(rad(p[1])),Math.cos(rad(p[0]))*Math.sin(rad(p[1])),Math.sin(rad(p[0]))];
  const project=p=>[(p[1]+180)*1000/360,(90-p[0])*500/180];
  function greatCircle(a,b){
    const u=xyz(a),v=xyz(b),angle=Math.acos(Math.max(-1,Math.min(1,u.reduce((n,x,i)=>n+x*v[i],0)))),sin=Math.sin(angle);
    const points=[];
    for(let i=0;i<=72;i++){
      const t=i/72;let lat,lon;
      if(Math.abs(sin)<1e-8){lat=a[0]+(b[0]-a[0])*t;let delta=((b[1]-a[1]+540)%360)-180;lon=((a[1]+t*delta+540)%360)-180}
      else{const x=u.map((n,k)=>(Math.sin((1-t)*angle)*n+Math.sin(t*angle)*v[k])/sin);lat=deg(Math.atan2(x[2],Math.hypot(x[0],x[1])));lon=deg(Math.atan2(x[1],x[0]))}
      points.push(project([lat,lon]));
    }
    let path="";
    for(let i=0;i<points.length;i++){
      const [x,y]=points[i],prev=points[i-1];
      if(!prev){path+=`M${x.toFixed(2)},${y.toFixed(2)}`;continue}
      if(Math.abs(x-prev[0])>500){const left=prev[0]>x,edge=left?1000:0,adj=x+(left?1000:-1000),t=(edge-prev[0])/(adj-prev[0]),ey=prev[1]+(y-prev[1])*t;path+=`L${edge},${ey.toFixed(2)}M${left?0:1000},${ey.toFixed(2)}`}
      path+=`L${x.toFixed(2)},${y.toFixed(2)}`;
    }
    return {path,miles:angle*3958.76};
  }

  function routesFrom(network,coords,origin){
    return Object.entries(network.routes[origin]||{}).filter(([code])=>code!==origin&&coords[code]).map(([code,kinds])=>({code,kinds,miles:greatCircle(coords[origin],coords[code]).miles}));
  }
  function load(){
    if(!dataPromise)dataPromise=Promise.all(["atlas-map-data.json","atlas-united-routes.json"].map(url=>fetch(url).then(r=>{if(!r.ok)throw Error("Map data unavailable");return r.json()}))).then(([geo,network])=>{for(const [code,old] of Object.entries(network.aliases||{}))if(!geo.coordinates[code]&&geo.coordinates[old])geo.coordinates[code]=geo.coordinates[old];return {geo,network}}).catch(e=>{dataPromise=null;throw e});
    return dataPromise;
  }
  function mount(root,airports,visited,initial){
    if(initial&&/^[A-Z0-9]{3}$/.test(initial))selectedOrigin=initial;
    currentRoot=root;
    root.innerHTML='<a class="back" href="#/">← All departures</a><div class="fishhero"><div class="eyebrow">THE TANNER ATLAS / CARTOGRAPHY</div><h1>United route network</h1><p>Pick a departure airport and discover where United flies nonstop.</p></div><div class="route-map-loading" role="status">Loading world map…</div>';
    load().then(data=>{if(currentRoot===root&&!root.classList.contains("hidden"))render(root,airports,visited,data)}).catch(()=>{const el=root.querySelector(".route-map-loading");if(currentRoot===root&&el)el.textContent="The route map couldn't load. Return to Departures and try again."});
  }
  function render(root,airports,visited,{geo,network}){
    const coords=geo.coordinates,atlas=new Map(airports.map(a=>[a.code,a]));
    const name=code=>atlas.get(code)?.city||coords[code]?.[2]||code;
    const all=[...new Set([...airports.map(a=>a.code),...Object.keys(network.routes)])].filter(c=>coords[c]).sort((a,b)=>name(a).localeCompare(name(b))||a.localeCompare(b));
    if(!all.includes(selectedOrigin))selectedOrigin=all.includes("IAH")?"IAH":all[0];
    const opts=all.map(c=>`<option value="${esc(c)}">${esc(c+" · "+name(c))}</option>`).join("");
    root.innerHTML=`<a class="back" href="#/">← All departures</a><div class="fishhero"><div class="eyebrow">THE TANNER ATLAS / CARTOGRAPHY</div><h1>United route network</h1><p>Pick an airport to see its published United and United Express nonstop connections.</p></div><div class="route-network-control"><label for="map-origin">Where are you departing from?</label><select id="map-origin">${opts}</select><div class="route-network-hubs" role="group" aria-label="United hubs">${["IAH","ORD","DEN","EWR","IAD","SFO","LAX","GUM","NRT"].filter(c=>all.includes(c)).map(c=>`<button type="button" data-origin="${c}">${c}</button>`).join("")}</div><div id="map-origin-summary" aria-live="polite"></div></div><div class="route-map-frame"><div class="route-map-tools" aria-label="Map zoom"><button type="button" id="map-zoom-in" aria-label="Zoom in">+</button><button type="button" id="map-zoom-out" aria-label="Zoom out">−</button><button type="button" id="map-reset">Reset</button></div><svg id="route-world" viewBox="0 0 1000 500" xmlns="http://www.w3.org/2000/svg" aria-label="World map of United route connections" role="group"><rect width="1000" height="500" fill="#0b3029"/><g stroke="#45685a" stroke-width=".5" opacity=".5">${Array.from({length:11},(_,i)=>`<path d="M${(i+1)*1000/12},0V500"/>`).join("")}${Array.from({length:5},(_,i)=>`<path d="M0,${(i+1)*500/6}H1000"/>`).join("")}</g><g fill="#285845" stroke="#719487" stroke-width=".45" fill-rule="evenodd">${geo.land.map(p=>`<path d="${esc(p)}"/>`).join("")}</g><g id="route-lines"></g><g id="route-dots"></g></svg></div><div class="route-map-legend"><span class="route-map-cyan">● Nonstop connection / route</span><span class="route-map-gold">● Kalani's flight-history airport</span><span>◉ Selected origin</span><span>● Other airport</span></div><p class="fishnote">Tap an airport dot to make it the new origin. Zoom and drag to explore. Lines illustrate great-circle routes, not actual flight tracks.</p><div class="route-network-list-heading"><h2 id="map-list-title">Nonstop destinations</h2><label><span class="route-network-sr">Filter destinations</span><input id="map-route-filter" type="search" placeholder="Filter destinations"></label></div><div id="map-route-list" class="route-network-list"></div><div class="route-network-source"><p class="fishnote">${esc(network.coverage)} <a href="https://www.united.com/en/us" target="_blank" rel="noopener noreferrer">Check dates with United ↗</a></p><details><summary>Route data sources and map attribution</summary><ul>${network.sources.map(s=>`<li><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.name)} ↗</a></li>`).join("")}</ul><p class="fishnote">Map: <a href="https://www.naturalearthdata.com/" target="_blank" rel="noopener noreferrer">Natural Earth (public domain)</a> · Coordinates: <a href="https://openflights.org/data" target="_blank" rel="noopener noreferrer">OpenFlights / OurAirports</a>, <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noopener noreferrer">ODbL 1.0</a>; contents DbCL 1.0.</p><p class="fishnote"><a href="atlas-united-routes.json">Download route reference</a> · <a href="atlas-map-data.json">Download map data</a></p></details></div>`;
    const $=id=>root.querySelector("#"+id),svg=$("route-world"),from=$("map-origin"),filter=$("map-route-filter");
    function viewport(){const w=1000/zoom,h=500/zoom;center[0]=Math.max(w/2,Math.min(1000-w/2,center[0]));center[1]=Math.max(h/2,Math.min(500-h/2,center[1]));svg.setAttribute("viewBox",`${center[0]-w/2} ${center[1]-h/2} ${w} ${h}`)}
    function select(code){if(!all.includes(code))return;selectedOrigin=code;filter.value="";zoom=1;center=[500,250];draw()}
    function list(routes){
      const q=filter.value.trim().toLowerCase();
      const filtered=routes.filter(r=>`${r.code} ${name(r.code)} ${atlas.get(r.code)?.country||""}`.toLowerCase().includes(q));
      $("map-list-title").textContent=`Nonstop destinations (${filtered.length})`;
      $("map-route-list").innerHTML=filtered.length?filtered.map(r=>{
        const a=atlas.get(r.code),kind=r.kinds.includes("mainline")&&r.kinds.includes("express")?"United / Express":r.kinds.includes("express")?"United Express":r.kinds.includes("mainline")?"United":"Published update";
        return `<article class="route-network-row"><div class="route-network-code">${esc(r.code)}${visited.has(r.code)?'<span title="Kalani’s flight-history airport">✦</span>':""}</div><div class="route-network-name"><strong>${esc(name(r.code))}</strong><small>${esc(a?.country||"")} · ${Math.round(r.miles).toLocaleString()} mi · ${kind}</small></div><div class="route-network-actions"><button type="button" data-origin="${esc(r.code)}">Routes ↗</button>${a?`<a class="fishlink" href="#/${esc(r.code)}">Guide ↗</a>`:""}</div></article>`;
      }).join(""):`<p class="fishnote">${q?"No matches for that filter.":"No published connections in the current reference. Check United for the latest service."}</p>`;
    }
    function draw(){
      const a=atlas.get(selectedOrigin),routes=routesFrom(network,coords,selectedOrigin).sort((x,y)=>name(x.code).localeCompare(name(y.code))||x.code.localeCompare(y.code));
      const linked=new Set(routes.map(r=>r.code));from.value=selectedOrigin;
      for(const b of root.querySelectorAll(".route-network-hubs [data-origin]"))b.setAttribute("aria-pressed",String(b.dataset.origin===selectedOrigin));
      $("map-origin-summary").innerHTML=`<div class="route-network-origin"><strong>${esc(selectedOrigin)} · ${esc(name(selectedOrigin))}</strong><span>${routes.length} published nonstop connection${routes.length===1?"":"s"}</span>${a?`<a class="fishlink" href="#/${esc(selectedOrigin)}">Explore destination ↗</a>`:""}</div>`;
      $("route-lines").innerHTML=routes.map(r=>`<path class="route-network-arc" d="${greatCircle(coords[selectedOrigin],coords[r.code]).path}" fill="none" stroke="#9de9f2" stroke-width="${routes.length>70?.9:1.65}" opacity="${routes.length>70?.46:.8}" stroke-linecap="round" pointer-events="none"><title>${esc(selectedOrigin+" ↔ "+r.code)}</title></path>`).join("");
      const order=[...all.filter(c=>c!==selectedOrigin&&!linked.has(c)),...routes.map(r=>r.code),selectedOrigin];
      $("route-dots").innerHTML=order.map(code=>{
        const [x,y]=project(coords[code]),origin=code===selectedOrigin,connected=linked.has(code),gold=visited.has(code),fill=origin?"#ffffff":gold?"#ffe4a8":connected?"#9de9f2":"#b9d1c4";
        return `<g data-map-code="${esc(code)}" class="route-airport-dot"><circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="${origin?9:connected?5:3.8}" fill="transparent" pointer-events="all"/><circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="${origin?4.5:connected?2.5:1.35}" fill="${fill}" stroke="${origin?"#ffe4a8":connected&&gold?"#9de9f2":"none"}" stroke-width="${origin?2:1}" opacity="${origin||connected||gold?1:.45}" pointer-events="none"/><title>${esc(code+" · "+name(code))}</title></g>`;
      }).join("");
      list(routes);viewport();
    }
    from.onchange=()=>select(from.value);
    filter.oninput=()=>list(routesFrom(network,coords,selectedOrigin).sort((x,y)=>name(x.code).localeCompare(name(y.code))||x.code.localeCompare(y.code)));
    root.onclick=e=>{const b=e.target.closest("[data-origin]");if(b){select(b.dataset.origin);$("map-origin").focus({preventScroll:true})}};
    svg.addEventListener("click",e=>{const mark=e.target.closest("[data-map-code]");if(mark)select(mark.dataset.mapCode)});
    $("map-zoom-in").onclick=()=>{zoom=Math.min(8,zoom*1.5);viewport()};
    $("map-zoom-out").onclick=()=>{zoom=Math.max(1,zoom/1.5);viewport()};
    $("map-reset").onclick=()=>{zoom=1;center=[500,250];viewport()};
    let drag=null;svg.addEventListener("pointerdown",e=>{if(e.target.closest("[data-map-code]"))return;drag={x:e.clientX,y:e.clientY,center:[...center]};svg.setPointerCapture?.(e.pointerId)});
    svg.addEventListener("pointermove",e=>{if(!drag)return;const b=svg.getBoundingClientRect();center=[drag.center[0]-(e.clientX-drag.x)*1000/zoom/b.width,drag.center[1]-(e.clientY-drag.y)*500/zoom/b.height];viewport()});
    for(const type of ["pointerup","pointercancel"])svg.addEventListener(type,()=>{drag=null});
    draw();
  }
  return {mount,greatCircle,routesFrom};
})();
