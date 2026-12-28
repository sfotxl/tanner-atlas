/* Tanner Atlas world route map. Imported flight data remains in memory. */
window.AtlasMap=(function atlasMapModule(){
  let dataPromise, currentRoot, imported=[], importedStats=null, mode="airports", origin="IAH", destination="FCO", zoom=1, center=[500,250], chosen="";
  const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
  function csvRows(text){
    const out=[];let row=[],field="",quoted=false;
    for(let i=0;i<text.length;i++){
      const c=text[i];
      if(c==='"'){if(quoted&&text[i+1]==='"'){field+='"';i++}else quoted=!quoted}
      else if(c===","&&!quoted){row.push(field);field=""}
      else if((c==="\n"||c==="\r")&&!quoted){if(c==="\r"&&text[i+1]==="\n")i++;row.push(field);if(row.some(Boolean))out.push(row);row=[];field=""}
      else field+=c;
    }
    if(quoted)throw Error("Unclosed quotation in CSV");
    if(field||row.length){row.push(field);out.push(row)}
    return out;
  }
  function parseHistory(text,coords){
    const rows=csvRows(text.replace(/^\uFEFF/,"")),headers=(rows.shift()||[]).map(x=>x.trim().toLowerCase());
    const from=headers.indexOf("from"),to=headers.indexOf("to"),cancel=headers.indexOf("canceled"),divert=headers.indexOf("diverted to");
    if(from<0||to<0)throw Error("FlightMemory CSV must contain From and To columns.");
    const pairs=new Map(),airports=new Set(),missing=new Set();let flights=0,skipped=0;
    for(const row of rows){
      if(cancel>=0&&!["","0","false","no","n"].includes(String(row[cancel]||"").trim().toLowerCase())){skipped++;continue}
      const a=String(row[from]||"").trim().toUpperCase(),b=String((divert>=0&&row[divert])||row[to]||"").trim().toUpperCase();
      if(!/^[A-Z0-9]{3}$/.test(a)||!/^[A-Z0-9]{3}$/.test(b)||a===b){skipped++;continue}
      if(!coords[a]||!coords[b]){if(!coords[a])missing.add(a);if(!coords[b])missing.add(b);skipped++;continue}
      const key=[a,b].sort().join("|");const item=pairs.get(key)||{from:key.split("|")[0],to:key.split("|")[1],count:0};item.count++;pairs.set(key,item);airports.add(a);airports.add(b);flights++;
    }
    return {routes:[...pairs.values()],flights,airports:[...airports],skipped,missing:[...missing]};
  }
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
  function load(){if(!dataPromise)dataPromise=fetch("atlas-map-data.json").then(r=>{if(!r.ok)throw Error("Map data unavailable");return r.json()}).catch(e=>{dataPromise=null;throw e});return dataPromise}
  function mount(root,airports,visited){
    currentRoot=root;root.innerHTML=`<a class="back" href="#/">← All departures</a><div class="fishhero"><div class="eyebrow">THE TANNER ATLAS / CARTOGRAPHY</div><h1>World route map ↗</h1><p>Explore the atlas from above. Draw a route or import your flight history.</p></div><div class="route-map-loading" role="status">Loading world map…</div>`;
    load().then(data=>{if(currentRoot!==root||root.classList.contains("hidden"))return;render(root,airports,visited,data)}).catch(()=>{if(currentRoot===root)root.querySelector(".route-map-loading").textContent="The map couldn't load. Return to Departures and try again."});
  }
  function render(root,airports,visited,data){
    const coords=data.coordinates,atlas=new Map(airports.map(a=>[a.code,a])),mapped=airports.filter(a=>coords[a.code]),opts=mapped.slice().sort((a,b)=>a.city.localeCompare(b.city)).map(a=>`<option value="${esc(a.code)}">${esc(a.code+" · "+a.city)}</option>`).join("");
    root.innerHTML=`<a class="back" href="#/">← All departures</a><div class="fishhero"><div class="eyebrow">THE TANNER ATLAS / CARTOGRAPHY</div><h1>World route map ↗</h1><p>Explore the world one airport at a time.</p></div><div class="route-map-toolbar" role="group" aria-label="Map mode"><button type="button" data-map-mode="airports">Destinations</button><button type="button" data-map-mode="plot">Draw a route</button><button type="button" data-map-mode="history">Flight history</button></div><div class="route-map-plot" id="route-map-plot"><label>From<select id="map-origin">${opts}</select></label><label>To<select id="map-destination">${opts}</select></label><div id="map-distance" role="status"></div><small>Illustrative great-circle line, not a confirmed nonstop service or actual flight track.</small></div><div class="route-map-import" id="route-map-import"><label for="map-flight-file">Load FlightMemory CSV (private)</label><input id="map-flight-file" type="file" accept=".csv,text/csv"><button id="map-clear-history" type="button">Clear</button><p class="fishnote">Only airport pairs and counts are retained in this open tab. Your file, dates and flight details are not uploaded or saved.</p><p id="map-import-message" role="status"></p></div><div class="route-map-frame"><div class="route-map-tools" aria-label="Map zoom"><button type="button" id="map-zoom-in" aria-label="Zoom in">+</button><button type="button" id="map-zoom-out" aria-label="Zoom out">−</button><button type="button" id="map-reset">Reset</button></div><svg id="route-world" viewBox="0 0 1000 500" xmlns="http://www.w3.org/2000/svg" aria-label="World map of airport locations and route lines" role="group"><rect width="1000" height="500" fill="#0b3029"/><g stroke="#45685a" stroke-width=".5" opacity=".5">${Array.from({length:11},(_,i)=>`<path d="M${(i+1)*1000/12},0V500"/>`).join("")}${Array.from({length:5},(_,i)=>`<path d="M0,${(i+1)*500/6}H1000"/>`).join("")}</g><g fill="#285845" stroke="#719487" stroke-width=".45" fill-rule="evenodd">${data.land.map(p=>`<path d="${esc(p)}"/>`).join("")}</g><g id="route-lines"></g><g id="route-dots"></g></svg></div><div class="route-map-legend"><span>● Atlas airport</span><span class="route-map-gold">● Kalani's flight-history airport</span><span class="route-map-cyan">━ Drawn route</span></div><div id="route-map-summary" role="status"></div><div id="route-map-airport" aria-live="polite"></div><label class="route-map-find">Find an airport <select id="map-airport-find"><option value="">Select a destination</option>${opts}</select></label><p class="fishnote">${mapped.length} of ${airports.length} atlas entries have matching IATA airport coordinates. Unmatched codes are omitted rather than placed incorrectly. Historical airport codes may refer to closed airports. This is not a live schedule or navigation chart.</p><p class="fishnote">Map: <a href="https://www.naturalearthdata.com/" target="_blank" rel="noopener noreferrer">Natural Earth (public domain)</a> · Coordinates: <a href="https://openflights.org/data" target="_blank" rel="noopener noreferrer">OpenFlights / OurAirports</a>, <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noopener noreferrer">ODbL 1.0</a>; contents DbCL 1.0. <a href="atlas-map-data.json">Download map data</a>.</p>`;
    const $=id=>root.querySelector("#"+id),svg=$("route-world"),from=$("map-origin"),to=$("map-destination");from.value=origin;to.value=destination;
    function viewport(){const w=1000/zoom,h=500/zoom;center[0]=Math.max(w/2,Math.min(1000-w/2,center[0]));center[1]=Math.max(h/2,Math.min(500-h/2,center[1]));svg.setAttribute("viewBox",`${center[0]-w/2} ${center[1]-h/2} ${w} ${h}`)}
    function selectAirport(code,focus=false){
      chosen=code;const a=atlas.get(code),p=coords[code];if(!p)return;
      $("route-map-airport").innerHTML=`<div class="route-map-selection"><strong>${esc(code)} · ${esc(a?.city||p[2])}</strong><span>${esc(a?.country||"Flight-history airport")}</span>${a?`<a class="fishlink" href="#/${esc(code)}">Explore destination ↗</a>`:""}<button type="button" id="map-use-origin">Use as origin</button><button type="button" id="map-use-destination">Use as destination</button></div>`;
      if(a){$("map-use-origin").onclick=()=>{origin=code;from.value=code;mode="plot";draw()};$("map-use-destination").onclick=()=>{destination=code;to.value=code;mode="plot";draw()}}else{$("map-use-origin").remove();$("map-use-destination").remove()}
      if(focus){center=project(p);zoom=3;viewport()}drawDots();
    }
    function drawDots(){
      const items=mode==="history"&&importedStats?importedStats.airports.map(code=>({code,city:atlas.get(code)?.city||coords[code][2]})):mapped;
      const emph=new Set(mode==="plot"?[origin,destination]:[]),gold=code=>mode==="history"||visited.has(code);
      $("route-dots").innerHTML=items.map(a=>{const [x,y]=project(coords[a.code]),selected=emph.has(a.code)||chosen===a.code;return `<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="${selected?4:gold(a.code)?2.4:1.55}" fill="${selected?"#9de9f2":gold(a.code)?"#ffe4a8":"#b9d1c4"}" opacity="${selected||gold(a.code)?1:.75}" stroke="${selected?"#082b22":"none"}" stroke-width=".8" data-map-code="${esc(a.code)}"><title>${esc(a.code+" · "+a.city)}</title></circle>`}).join("");
    }
    function draw(){
      for(const b of root.querySelectorAll("[data-map-mode]"))b.setAttribute("aria-pressed",String(b.dataset.mapMode===mode));
      $("route-map-plot").hidden=mode!=="plot";$("route-map-import").hidden=mode!=="history";
      let routes=[],summary=`${mapped.length} mapped destinations`;
      if(mode==="plot"&&coords[origin]&&coords[destination]&&origin!==destination){routes=[{from:origin,to:destination,count:1}];const miles=greatCircle(coords[origin],coords[destination]).miles;$("map-distance").textContent=`${origin} → ${destination} · ${Math.round(miles).toLocaleString()} mi / ${Math.round(miles*1.609344).toLocaleString()} km`;summary="Illustrative great-circle route"}
      else if(mode==="plot"){$("map-distance").textContent="Choose two different airports."}
      if(mode==="history"){
        routes=imported;summary=importedStats?`${importedStats.flights} flights · ${routes.length} distinct routes · ${importedStats.airports.length} airports${importedStats.skipped?` · ${importedStats.skipped} skipped records`:""}`:"Import a CSV to display your flown routes.";
        $("map-import-message").textContent=importedStats?.missing.length?`Unmapped airport codes: ${importedStats.missing.join(", ")}`:"";
      }
      $("route-lines").innerHTML=routes.map(r=>`<path d="${greatCircle(coords[r.from],coords[r.to]).path}" fill="none" stroke="${mode==="history"?"#ffe4a8":"#9de9f2"}" stroke-width="${mode==="history"?Math.min(2.8,.55+Math.sqrt(r.count)*.27):2.2}" opacity="${mode==="history"?.65:1}" stroke-linecap="round"><title>${esc(r.from+" ↔ "+r.to+(mode==="history"?` · ${r.count} flights`:""))}</title></path>`).join("");
      $("route-map-summary").textContent=summary;drawDots();viewport();
    }
    for(const b of root.querySelectorAll("[data-map-mode]"))b.onclick=()=>{mode=b.dataset.mapMode;draw()};
    from.onchange=()=>{origin=from.value;draw()};to.onchange=()=>{destination=to.value;draw()};
    $("map-flight-file").onchange=async e=>{const file=e.target.files?.[0];if(!file)return;if(file.size>5000000){$("map-import-message").textContent="Please use a CSV smaller than 5 MB.";return}try{const result=parseHistory(await file.text(),coords);imported=result.routes;importedStats=result;mode="history";draw()}catch(error){$("map-import-message").textContent=error.message||"Unable to read CSV."}finally{e.target.value=""}};
    $("map-clear-history").onclick=()=>{imported=[];importedStats=null;draw()};
    $("map-airport-find").onchange=e=>{if(e.target.value)selectAirport(e.target.value,true)};
    svg.addEventListener("click",e=>{const code=e.target.getAttribute("data-map-code");if(code)selectAirport(code)});
    $("map-zoom-in").onclick=()=>{zoom=Math.min(8,zoom*1.5);viewport()};$("map-zoom-out").onclick=()=>{zoom=Math.max(1,zoom/1.5);viewport()};$("map-reset").onclick=()=>{zoom=1;center=[500,250];viewport()};
    // Pointer drag for pan; a click still selects airport markers.
    let drag=null;svg.addEventListener("pointerdown",e=>{if(e.target.hasAttribute("data-map-code"))return;drag={x:e.clientX,y:e.clientY,center:[...center]};svg.setPointerCapture?.(e.pointerId)});svg.addEventListener("pointermove",e=>{if(!drag)return;const b=svg.getBoundingClientRect();center=[drag.center[0]-(e.clientX-drag.x)*1000/zoom/b.width,drag.center[1]-(e.clientY-drag.y)*500/zoom/b.height];viewport()});for(const type of ["pointerup","pointercancel"])svg.addEventListener(type,()=>{drag=null});
    draw();
  }
  return {mount,parseHistory,greatCircle};
})();
