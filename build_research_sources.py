#!/usr/bin/env python3
"""Build a monitored-source registry from the bundled public snapshot; no private data."""
import json, pathlib, urllib.parse, urllib.request, os, re, base64
ROOT=pathlib.Path(__file__).resolve().parents[1]
D=json.loads((ROOT/'supabase/snapshot.json').read_text())
# Optional live mode: only public API credentials; never use a service-role key.
base=os.environ.get('ATLAS_SUPABASE_URL','').strip().rstrip('/')
key=os.environ.get('ATLAS_PUBLISHABLE_KEY','').strip()
if base or key:
 if not re.fullmatch(r'https://[a-z0-9-]+\.supabase\.co',base) or not key:raise SystemExit('Invalid live snapshot configuration')
 headers={'apikey':key,'Accept':'application/json'}
 if not key.startswith('sb_publishable_'):
  try:
   token=key.split('.')[1];role=json.loads(base64.urlsafe_b64decode(token+'='*(-len(token)%4)))['role']
  except Exception:raise SystemExit('Only a publishable or legacy anon key is accepted')
  if role!='anon':raise SystemExit('Only a publishable or legacy anon key is accepted')
  headers['Authorization']='Bearer '+key
 with urllib.request.urlopen(urllib.request.Request(base+'/rest/v1/rpc/atlas_snapshot',headers=headers),timeout=30) as response:
  raw=response.read(20_000_001)
  if len(raw)>20_000_000:raise SystemExit('Live snapshot too large')
  candidate=json.loads(raw)
 if not isinstance(candidate,dict) or not all(k in candidate for k in D):raise SystemExit('Incomplete live snapshot; existing report retained')
 D=candidate

sources={}
EXCLUDE={'google.com','www.google.com','maps.google.com','search.worldcat.org','www.strava.com','strava.com','facebook.com','www.facebook.com','instagram.com','www.instagram.com','x.com','twitter.com','www.twitter.com','www.meetup.com','meetup.com','www.google.co.uk','www.youtube.com','youtu.be'}
def add(url,module,label,priority):
 if not isinstance(url,str):return
 try:
  u=urllib.parse.urlsplit(url); host=(u.hostname or '').lower()
  if u.scheme!='https' or not host or u.username or u.password or host in EXCLUDE or host.endswith('.google.com') or host.endswith('.facebook.com') or host.endswith('.instagram.com'):return
  url=urllib.parse.urlunsplit((u.scheme,u.netloc,u.path or '/',u.query,''))
 except ValueError:return
 entry=sources.setdefault(url,{'url':url,'module':module,'labels':[],'priority':priority,'status':'pending'})
 entry['priority']=min(priority,entry['priority'])
 if label not in entry['labels']:entry['labels'].append(label)
for c in D['frontRunnerClubs']:
 for url in {c.get('schedule'),c.get('website'),*(x.get('source') for x in c.get('sessions',[]))}:add(url,'Front Runners',f"{'/'.join(c['codes'])} · {c['name']}",1)
for x in D['listenEvents']:add(x.get('url'),'Listen',f"{'/'.join(x['airports'])} · {x['name']}",1);add(x.get('source'),'Listen',f"{'/'.join(x['airports'])} · {x['name']}",1)
for code,g in D['playDestinations'].items():
 for x in g['items']:add(x.get('source'),'Play',f"{code} · {x['name']}",1 if x['category']=='event' else 3)
for code,g in D['runDestinations'].items():
 for x in [g.get('road',{}),g.get('race',{})]:add(x.get('url') or x.get('source'),'Run',f"{code} · {x.get('name','Running guide')}",2)
for code,g in D['listenDestinations'].items():
 for x in g['venues']+g['history']:add(x.get('url'),'Listen',f"{code} · {x['name']}",3)
for code,g in D['readDestinations'].items():
 for x in g['entries']:
  if x['kind'] in {'library','bookshop','heritage'}:add(x.get('url'),'Read',f"{code} · {x['name']}",3)
for code,g in D['fishDestinations'].items():add(g.get('rules'),'Fish',f'{code} · fishing rules',3)
for code,spots in D['fishing'].items():
 for x in spots:add(x.get('source'),'Fish',f"{code} · {x['name']}",3)
for x in D['catches']:add(x.get('rules'),'Fish',f"{x['code']} · fishing rules",3)
rows=sorted(sources.values(),key=lambda x:(x['priority'],x['module'],x['url']))
(ROOT/'research-sources.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2)+'\n')
print(f'{len(rows)} distinct HTTPS sources')
