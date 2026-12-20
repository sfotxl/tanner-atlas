/* Tanner Atlas Data API client: public read-only snapshot, bundled fallback. */
window.loadAtlasData = async function () {
  const status=document.getElementById('atlasDataStatus');
  const setStatus=(s)=>{if(status)status.textContent='ATLAS DATA / '+s};
  const {supabaseUrl='',publishableKey=''}=window.ATLAS_CONFIG||{};
  if(!supabaseUrl || !publishableKey){setStatus('Bundled edition · database not configured');return null;}
  const controller=new AbortController(); const timer=setTimeout(()=>controller.abort(),8000);
  try {
    const base=new URL(supabaseUrl);
    if(base.protocol!=='https:' || !/^[a-z0-9-]+\.supabase\.co$/.test(base.hostname) || base.port || base.username || base.password || base.pathname!=='/' || base.search || base.hash)throw new Error('Invalid project URL');
    if(publishableKey.startsWith('sb_secret_'))throw new Error('Secret keys must not be used in the browser');
    const headers={apikey:publishableKey,accept:'application/json'};
    if(!publishableKey.startsWith('sb_publishable_')){
      const token=publishableKey.split('.')[1];
      if(!token || JSON.parse(atob(token.replace(/-/g,'+').replace(/_/g,'/'))).role!=='anon')throw new Error('Use only a publishable or legacy anon key');
      headers.Authorization='Bearer '+publishableKey;
    }
    const response=await fetch(new URL('/rest/v1/rpc/atlas_snapshot',base),{headers,signal:controller.signal,cache:'no-store'});
    if(!response.ok)throw new Error('Data API '+response.status);
    const snapshot=await response.json();
    if(!snapshot||typeof snapshot!=='object')throw new Error('Invalid snapshot');
    const arrays=["listenHistory", "listenEvents", "airports", "catches", "frontRunnerClubs"], objects=["readDestinations", "listenDestinations", "playDestinations", "fishing", "fishDestinations", "runDestinations"];
    for(const n of arrays)if(!Array.isArray(snapshot[n])||!snapshot[n].length)throw new Error('Missing '+n);
    for(const n of objects)if(!snapshot[n]||typeof snapshot[n]!=='object'||Array.isArray(snapshot[n]))throw new Error('Missing '+n);
    const codes=new Set(snapshot.airports.map(a=>a.code));
    if(codes.size!==snapshot.airports.length||[...codes].some(c=>!(/^[A-Z0-9]{3}$/.test(c))))throw new Error('Invalid airport codes');
    for(const a of snapshot.airports){
      if(typeof a.city!=='string'||typeof a.country!=='string'||typeof a.region!=='string')throw new Error('Invalid airport');
      const code=a.code;
      for(const n of ['readDestinations','listenDestinations','playDestinations','fishDestinations','runDestinations'])if(!snapshot[n][code])throw new Error('Missing '+n+' '+code);
      if(!snapshot.runDestinations[code].road||!snapshot.runDestinations[code].trail||!Array.isArray(snapshot.fishDestinations[code].species)||!Array.isArray(snapshot.readDestinations[code].entries))throw new Error('Incomplete guide '+code);
    }
    if(snapshot.catches.some(c=>!codes.has(c.code)))throw new Error('Unknown catch airport');
    setStatus('Live database · loaded '+new Date().toLocaleString());
    return snapshot;
  }catch(e){console.warn('Atlas database unavailable; using bundled data.',e);setStatus('Bundled edition · live database unavailable');return null;}
  finally{clearTimeout(timer);}
};
