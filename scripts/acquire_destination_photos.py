#!/usr/bin/env python3
"""Acquire destination photographs from Wikimedia Commons, with attribution.
Only accepts freely licensed lead images of matching geographic articles.
No API keys or database write credentials are needed. Images are stored in Git."""
import argparse, json, pathlib, re, time, urllib.request, urllib.parse, html, unicodedata
ROOT=pathlib.Path(__file__).resolve().parents[1]
OUT=ROOT/"photos"
MANIFEST=OUT/"manifest.json"
UA="TannerAtlasPhotoCatalog/1.0 (https://github.com/sfotxl/tanner-atlas)"
ALIASES={"LHR":"London","LGW":"London","NRT":"Tokyo","HND":"Tokyo","JFK":"New York City","LGA":"New York City","EWR":"Newark, New Jersey","CDG":"Paris","ORY":"Paris","IAD":"Washington, D.C.","DCA":"Washington, D.C.","FCO":"Rome","AMS":"Amsterdam","HOU":"Houston","IAH":"Houston","SFO":"San Francisco","SJC":"San Jose, California","PDX":"Portland, Oregon","PHX":"Phoenix, Arizona","MCO":"Orlando, Florida","ICN":"Seoul","EZE":"Buenos Aires","GRU":"São Paulo","GIG":"Rio de Janeiro","FRA":"Frankfurt","MUC":"Munich","BOM":"Mumbai","DEL":"Delhi","MEX":"Mexico City","YYZ":"Toronto","YUL":"Montreal","YVR":"Vancouver"}
STATES=dict(zip("AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC".split(),"Alabama|Alaska|Arizona|Arkansas|California|Colorado|Connecticut|Delaware|Florida|Georgia|Hawaii|Idaho|Illinois|Indiana|Iowa|Kansas|Kentucky|Louisiana|Maine|Maryland|Massachusetts|Michigan|Minnesota|Mississippi|Missouri|Montana|Nebraska|Nevada|New Hampshire|New Jersey|New Mexico|New York|North Carolina|North Dakota|Ohio|Oklahoma|Oregon|Pennsylvania|Rhode Island|South Carolina|South Dakota|Tennessee|Texas|Utah|Vermont|Virginia|Washington|West Virginia|Wisconsin|Wyoming|District of Columbia".split("|")))
COUNTRIES={"United States":["United States","U.S.","American",*STATES.values()],"United Kingdom":["United Kingdom","England","Scotland","Wales","Northern Ireland","British"],"South Korea":["South Korea","Korea"],"Czech Republic":["Czech Republic","Czechia"],"Türkiye":["Turkey","Türkiye"],"United Arab Emirates":["United Arab Emirates","UAE"]}
PRIORITY="FCO IAH AMS SFO HNL BER CDG LHR NRT EWR ORD LAX DEN IAD GUM SYD AKL MEX SIN HKG BCN DUB LIS YVR".split()
def normalized(s):
    return re.sub(r"[^a-z0-9]+"," ",unicodedata.normalize("NFKD",s).encode("ascii","ignore").decode().lower()).strip()
def clean(s):
    return re.sub(r"\s+"," ",html.unescape(re.sub(r"<[^>]*>"," ",str(s or "")))).strip()[:400]
def fetch(url,max_bytes=2000000):
    req=urllib.request.Request(url,headers={"User-Agent":UA})
    with urllib.request.urlopen(req,timeout=20) as res:
        data=res.read(max_bytes+1)
        if len(data)>max_bytes: raise ValueError("File exceeds size limit")
        return data,res.headers.get_content_type()
def query(host,**kwargs):
    time.sleep(.4)
    url="https://"+host+"/w/api.php?"+urllib.parse.urlencode(dict(action="query",format="json",formatversion=2,**kwargs))
    return json.loads(fetch(url)[0]).get("query",{}).get("pages",[])
def airports():
    s=(ROOT/"index.html").read_text()
    m=re.search(r"const airports=\(atlasLiveData\?\.airports \?\? ",s)
    if not m: raise ValueError("Bundled airport data not found")
    return json.JSONDecoder().raw_decode(s[m.end():])[0]
def title_for(a):
    return ALIASES.get(a["code"]) or re.sub(r",\s*([A-Z]{2})$",lambda m:", "+STATES.get(m[1],m[1]),a["city"])
def candidate(a):
    title=title_for(a)
    titles=[title] if "," in title else [title,title+", "+a["country"]]
    pages=query("en.wikipedia.org",titles="|".join(titles),redirects=1,prop="pageimages|pageprops|pageterms",piprop="name",pilicense="free",wbptterms="description")
    for p in pages:
        if p.get("missing") or "disambiguation" in p.get("pageprops",{}) or not p.get("pageimage"): continue
        desc=" ".join(p.get("terms",{}).get("description",[]))
        if re.search(r"\b(airport|airline|airfield|film|song|album|surname|football club|disambiguation)\b",desc,re.I): continue
        actual=normalized(p["title"]); root=normalized(title.split(",")[0])
        if not (actual==root or actual.startswith(root+" ") or actual==normalized(title)): continue
        country_ok=any(normalized(c) in normalized(p["title"]+" "+desc) for c in COUNTRIES.get(a["country"],[a["country"]]))
        explicit=actual==normalized(title) and (a["code"] in ALIASES or "," in title)
        if country_ok or explicit: return "File:"+p["pageimage"],p["title"]+" — destination reference"
    raise ValueError("No matching freely illustrated city article; review")
def info(file,width):
    pages=query("commons.wikimedia.org",titles=file,redirects=1,prop="imageinfo",iiprop="url|mime|size|extmetadata",iiurlwidth=width,iiextmetadatafilter="Artist|Credit|LicenseShortName|LicenseUrl|Restrictions")
    i=pages[0]["imageinfo"][0]; m=i.get("extmetadata",{})
    val=lambda k:clean(m.get(k,{}).get("value",""))
    author=val("Artist") or val("Credit"); license=val("LicenseShortName"); license_url=val("LicenseUrl")
    if not author or not re.fullmatch(r"CC BY(?:-SA)? [1-4]\.0|CC0|Public domain|PD",license,re.I): raise ValueError("Unsupported or incomplete license metadata")
    if val("Restrictions"): raise ValueError("Additional restrictions; review")
    if i["mime"] not in ("image/jpeg","image/png","image/webp") or i["width"]<500 or i["height"]<280: raise ValueError("Not a suitable image")
    if not .8<=i["width"]/i["height"]<=5: raise ValueError("Unsuitable aspect ratio")
    url=i.get("thumburl",i["url"]); source=i["descriptionurl"]
    if urllib.parse.urlparse(url).hostname not in ("upload.wikimedia.org","thumb.wikimedia.org") or not url.startswith("https://"): raise ValueError("Unexpected image URL")
    if urllib.parse.urlparse(source).hostname!="commons.wikimedia.org" or not source.startswith("https://"): raise ValueError("Unexpected attribution URL")
    return dict(url=url,source_url=source,author=author,license=license,license_url=license_url or source)
def acquire(a):
    file,caption=candidate(a)
    large=info(file,960); small=info(file,320)
    if large["source_url"]!=small["source_url"]: raise ValueError("Source mismatch")
    result={k:v for k,v in large.items() if k!="url"}
    result.update(caption=caption,city=a["city"],country=a["country"],airports=[a["code"]],status="ready")
    folder=OUT/a["code"].lower(); folder.mkdir(parents=True,exist_ok=True)
    for variant,record,budget in [("hero",large,600000),("thumb",small,180000)]:
        data,mime=fetch(record["url"],budget)
        ext={"image/jpeg":"jpg","image/png":"png","image/webp":"webp"}.get(mime)
        if not ext or not data: raise ValueError("Unsupported file response")
        path=folder/(variant+"."+ext); path.write_bytes(data)
        result[variant+"_path"]=str(path.relative_to(ROOT))
    return result
def main():
    parser=argparse.ArgumentParser();parser.add_argument("--limit",type=int,default=30);parser.add_argument("--retry-review",action="store_true");args=parser.parse_args()
    OUT.mkdir(exist_ok=True)
    manifest=json.loads(MANIFEST.read_text()) if MANIFEST.exists() else {"version":1,"records":{}}
    rows=manifest["records"]; data=airports(); rank={code:i for i,code in enumerate(PRIORITY)}
    pending=[a for a in data if rows.get(a["code"],{}).get("status")!="ready" and (args.retry_review or rows.get(a["code"],{}).get("status")!="review")]
    pending.sort(key=lambda a:(rows.get(a["code"],{}).get("attempts",0),rank.get(a["code"],999),a["code"]))
    for a in pending[:max(0,min(args.limit,80))]:
        code=a["code"]; prior=rows.get(code,{})
        try:
            rows[code]=acquire(a)
        except Exception as e:
            attempts=prior.get("attempts",0)+1
            rows[code]={"airports":[code],"status":"review" if isinstance(e,(ValueError,KeyError,IndexError)) or attempts>=3 else "pending","attempts":attempts,"error":clean(str(e))}
            # A general network failure must not permanently reject the remaining catalog.
            if isinstance(e,urllib.error.HTTPError) and e.code in (429,503):
                print(code,e,flush=True);break
        print(code,rows[code]["status"],flush=True)
        MANIFEST.write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+"\n")
    MANIFEST.write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+"\n")
    print("Ready:",sum(r["status"]=="ready" for r in rows.values()),"/",len(data))
if __name__=="__main__":main()
