#!/usr/bin/env python3
"""Bounded source monitoring. Never treats page changes or errors as confirmed facts.
No external API or credentials. Honors robots.txt, skips disallowed or non-public URLs.
"""
import argparse, datetime as dt, hashlib, html.parser, ipaddress, json, pathlib, re, socket, time, urllib.error, urllib.parse, urllib.request, urllib.robotparser
from collections import Counter
ROOT=pathlib.Path(__file__).resolve().parents[1]
AGENT='TannerAtlasResearch/1.0 (public source change monitor)'
MAX_BYTES=1_000_000
TIMEOUT=10
class Skip(Exception):pass
def checked_url(url):
 u=urllib.parse.urlsplit(url)
 if u.scheme!='https' or not u.hostname or u.username or u.password or u.port not in (None,443):raise Skip('Not a public HTTPS source')
 for info in socket.getaddrinfo(u.hostname,443,type=socket.SOCK_STREAM):
  if not ipaddress.ip_address(info[4][0]).is_global:raise Skip('Non-public address')
 return url
class SafeRedirect(urllib.request.HTTPRedirectHandler):
 def redirect_request(self,req,fp,code,msg,headers,newurl):
  checked_url(newurl)
  # Cross-origin redirects are not followed automatically; new host needs separate robots check.
  if urllib.parse.urlsplit(req.full_url).netloc!=urllib.parse.urlsplit(newurl).netloc:raise Skip('Cross-origin redirect; verify manually')
  if not req.full_url.endswith('/robots.txt') and not robots_allowed(newurl):raise Skip('Redirect path disallowed by robots.txt')
  return super().redirect_request(req,fp,code,msg,headers,newurl)
OPENER=urllib.request.build_opener(SafeRedirect())
ROBOTS={}
def get(url):
 checked_url(url)
 req=urllib.request.Request(url,headers={'User-Agent':AGENT,'Accept':'text/html,text/plain;q=0.9,*/*;q=0.1'})
 with OPENER.open(req,timeout=TIMEOUT) as res:
  content=res.read(MAX_BYTES+1)
  if len(content)>MAX_BYTES:raise Skip('Page exceeds fetch size limit')
  return content.decode(res.headers.get_content_charset() or 'utf-8',errors='replace'),res.headers.get_content_type()
def robots_allowed(url):
 u=urllib.parse.urlsplit(url);base=f'{u.scheme}://{u.netloc}'
 if base not in ROBOTS:
  try:
   body,_=get(base+'/robots.txt');rp=urllib.robotparser.RobotFileParser();rp.parse(body.splitlines());ROBOTS[base]=rp
  except urllib.error.HTTPError as e:ROBOTS[base]=True if e.code in (404,410) else False
  except Exception:ROBOTS[base]=False
 rule=ROBOTS[base]
 return rule if isinstance(rule,bool) else rule.can_fetch(AGENT,url)
class TextParser(html.parser.HTMLParser):
 def __init__(self):super().__init__(convert_charrefs=True);self.skip=0;self.parts=[]
 def handle_starttag(self,tag,attrs):
  if tag in {'script','style','noscript','svg','template'}:self.skip+=1
  elif not self.skip and tag in {'p','div','li','h1','h2','h3','h4','tr','br','section','article','td','time'}:self.parts.append('\n')
 def handle_endtag(self,tag):
  if tag in {'script','style','noscript','svg','template'}:self.skip=max(0,self.skip-1)
  elif not self.skip and tag in {'p','div','li','h1','h2','h3','h4','tr','section','article','td','time'}:self.parts.append('\n')
 def handle_data(self,data):
  if not self.skip:self.parts.append(data)
PATTERN=re.compile(r'\b(?:mon(?:day)?|tue(?:sday)?|wed(?:nesday)?|thu(?:rsday)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?|2027|cancel(?:led|ed|lation)?|closed|relocat\w*|reschedul\w*|meeting point|meet at|weekly|opening hours|registration|\d{1,2}:\d{2})\b',re.I)
def signals(body,mime):
 if mime=='text/html':p=TextParser();p.feed(body);body=''.join(p.parts)
 elif mime!='text/plain':raise Skip('Non-text source; verify manually')
 lines=list(dict.fromkeys(re.sub(r'\s+',' ',x).strip() for x in body.splitlines() if x.strip()))
 if len(' '.join(lines))<100:raise Skip('Too little readable content')
 relevant=[x for x in lines if PATTERN.search(x)]
 # Hash normalized text, but retain only short review cues; no page copies.
 hashes={hashlib.sha256(x.encode()).hexdigest():x for x in relevant}
 return hashlib.sha256('\n'.join(lines).encode()).hexdigest(),hashes

def check(entry,prev,stamp):
 out={**entry,'checkedAt':stamp}
 try:
  if not robots_allowed(entry['url']):raise Skip('Robots policy unavailable or disallows this fetch')
  body,mime=get(entry['url']);digest,lines=signals(body,mime)
  old=prev.get('digest');old_signals=set(prev.get('signalHashes',[]));new_signals=set(lines)-old_signals
  changed=bool(old and old!=digest)
  # Retain unresolved change flags across unchanged runs until edited/acknowledged in report.
  sticky=prev.get('status')=='changed' and not prev.get('acknowledged')
  status='changed' if changed or sticky else 'unchanged' if old else 'baseline'
  evidence=[lines[k][:140] for k in sorted(new_signals)[:2]] if changed else prev.get('evidence',[]) if sticky else []
  out.update(status=status,digest=digest,signalHashes=sorted(lines),evidence=evidence,detail='Page changed; verify dates and details at source.' if status=='changed' else 'Baseline captured; not independently verified.' if status=='baseline' else 'No normalized text change detected.')
 except Exception as e:
  # HTTP failures are not proof of closure or cancellation.
  out.update({k:prev[k] for k in ('digest','signalHashes') if k in prev},status='unavailable',detail=f'{type(e).__name__}: {str(e)[:160]}',evidence=[])
 return out

def main():
 parser=argparse.ArgumentParser();parser.add_argument('--limit',type=int,default=80);parser.add_argument('--dry-run',action='store_true');args=parser.parse_args()
 registry=json.loads((ROOT/'research-sources.json').read_text());report_path=ROOT/'research-report.json';old=json.loads(report_path.read_text()) if report_path.exists() else {};previous={x['url']:x for x in old.get('sources',[])}
 # Check never-checked and oldest sources first, prioritized within same age. Domain spacing is deliberately conservative.
 work=sorted(registry,key=lambda x:(previous.get(x['url'],{}).get('checkedAt',''),x['priority'],x['url']))[:max(0,min(args.limit,120))]
 if args.dry_run:print(json.dumps({'registered':len(registry),'nextBatch':len(work),'modules':dict(Counter(x['module'] for x in work))}));return
 stamp=dt.datetime.now(dt.timezone.utc).isoformat(timespec='seconds');results={};host_time={}
 for x in work:
  host=urllib.parse.urlsplit(x['url']).netloc;delay=1.5-(time.monotonic()-host_time.get(host,0));
  if delay>0:time.sleep(delay)
  results[x['url']]=check(x,previous.get(x['url'],{}),stamp);host_time[host]=time.monotonic();print(results[x['url']]['status'],x['url'],flush=True)
 rows=[results.get(x['url'],{**previous.get(x['url'],{}),**{k:v for k,v in x.items() if k!='status'},'status':previous.get(x['url'],{}).get('status','pending')}) for x in registry]
 report={'checkedAt':stamp,'summary':{'checked':len(results),**dict(Counter(x['status'] for x in rows))},'sources':rows}
 tmp=report_path.with_suffix('.tmp');tmp.write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n');tmp.replace(report_path)
if __name__=='__main__':main()
