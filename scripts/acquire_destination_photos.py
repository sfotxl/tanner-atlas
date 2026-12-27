#!/usr/bin/env python3
"""Acquire destination photographs from Wikimedia Commons, with attribution.
Tries licensed lead and alternative city images, then IATA-verified airport photos.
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
# Exact geographic titles for ambiguous US destinations and regional gateways.
US_TITLES="""ABE|Allentown, Pennsylvania
ABI|Abilene, Texas
ACK|Nantucket
ACV|Eureka, California
AEX|Alexandria, Louisiana
ALB|Albany, New York
AMA|Amarillo, Texas
ASE|Aspen, Colorado
ATW|Appleton, Wisconsin
ATY|Watertown, South Dakota
AVP|Wilkes-Barre, Pennsylvania
BFD|Bradford, Pennsylvania
BFF|Scottsbluff, Nebraska
BFL|Bakersfield, California
BGR|Bangor, Maine
BHM|Birmingham, Alabama
BIH|Bishop, California
BIL|Billings, Montana
BIS|Bismarck, North Dakota
BOI|Boise, Idaho
BRO|Brownsville, Texas
BTM|Butte, Montana
BTV|Burlington, Vermont
BUF|Buffalo, New York
BUR|Burbank, California
BZN|Bozeman, Montana
CAK|Akron, Ohio
CHA|Chattanooga, Tennessee
CHO|Charlottesville, Virginia
CID|Cedar Rapids, Iowa
CKB|Clarksburg, West Virginia
CLD|Carlsbad, California
CLE|Cleveland, Ohio
CLT|Charlotte, North Carolina
CMH|Columbus, Ohio
CMX|Houghton, Michigan
CNY|Moab, Utah
COD|Cody, Wyoming
COU|Columbia, Missouri
CPR|Casper, Wyoming
CRP|Corpus Christi, Texas
CYS|Cheyenne, Wyoming
DAY|Dayton, Ohio
DDC|Dodge City, Kansas
DEC|Decatur, Illinois
DFW|Dallas
DIK|Dickinson, North Dakota
DJT|West Palm Beach, Florida
DLH|Duluth, Minnesota
DRO|Durango, Colorado
DSM|Des Moines, Iowa
DVL|Devils Lake, North Dakota
EAR|Kearney, Nebraska
EAU|Eau Claire, Wisconsin
EGE|Vail, Colorado
ELP|El Paso, Texas
EUG|Eugene, Oregon
EYW|Key West
FAI|Fairbanks, Alaska
FAR|Fargo, North Dakota
FAT|Fresno, California
FCA|Kalispell, Montana
FLG|Flagstaff, Arizona
FLL|Fort Lauderdale, Florida
FMN|Farmington, New Mexico
FNT|Flint, Michigan
FOD|Fort Dodge, Iowa
FSD|Sioux Falls, South Dakota
FWA|Fort Wayne, Indiana
GCC|Gillette, Wyoming
GEG|Spokane, Washington
GJT|Grand Junction, Colorado
GPT|Gulfport, Mississippi
GRB|Green Bay, Wisconsin
GRR|Grand Rapids, Michigan
GSO|Greensboro, North Carolina
GSP|Greenville, South Carolina
GTF|Great Falls, Montana
GUC|Gunnison, Colorado
HDN|Hayden, Colorado
HEZ|Natchez, Mississippi
HHH|Hilton Head Island, South Carolina
HLN|Helena, Montana
HOB|Hobbs, New Mexico
HRL|Harlingen, Texas
HSV|Huntsville, Alabama
HYS|Hays, Kansas
ICT|Wichita, Kansas
IDA|Idaho Falls, Idaho
ILM|Wilmington, North Carolina
ITH|Ithaca, New York
JAC|Jackson Hole
JAX|Jacksonville, Florida
JLN|Joplin, Missouri
JMS|Jamestown, North Dakota
JST|Johnstown, Pennsylvania
KOA|Kailua-Kona, Hawaii
LAR|Laramie, Wyoming
LBB|Lubbock, Texas
LBF|North Platte, Nebraska
LBL|Liberal, Kansas
LCH|Lake Charles, Louisiana
LEX|Lexington, Kentucky
LIH|Lihue, Hawaii
LNK|Lincoln, Nebraska
LNS|Lancaster, Pennsylvania
LRD|Laredo, Texas
LYH|Lynchburg, Virginia
MAF|Midland, Texas
MBS|Saginaw, Michigan
MCI|Kansas City, Missouri
MCW|Mason City, Iowa
MDT|Harrisburg, Pennsylvania
MEI|Meridian, Mississippi
MEM|Memphis, Tennessee
MFE|McAllen, Texas
MFR|Medford, Oregon
MGM|Montgomery, Alabama
MGW|Morgantown, West Virginia
MHT|Manchester, New Hampshire
MLI|Moline, Illinois
MOB|Mobile, Alabama
MOT|Minot, North Dakota
MRY|Monterey, California
MSN|Madison, Wisconsin
MSO|Missoula, Montana
MTJ|Montrose, Colorado
MYR|Myrtle Beach, South Carolina
OGG|Kahului, Hawaii
ONT|Ontario, California
ORF|Norfolk, Virginia
OTH|North Bend, Oregon
OWB|Owensboro, Kentucky
PAH|Paducah, Kentucky
PIA|Peoria, Illinois
PIB|Hattiesburg, Mississippi
PIR|Pierre, South Dakota
PNS|Pensacola, Florida
PRC|Prescott, Arizona
PSC|Pasco, Washington
PSP|Palm Springs, California
PVD|Providence, Rhode Island
RAP|Rapid City, South Dakota
RDD|Redding, California
RDM|Bend, Oregon
RDU|Raleigh, North Carolina
RIC|Richmond, Virginia
RIW|Riverton, Wyoming
RKS|Rock Springs, Wyoming
RNO|Reno, Nevada
ROA|Roanoke, Virginia
ROC|Rochester, New York
ROW|Roswell, New Mexico
RSW|Fort Myers, Florida
SAF|Santa Fe, New Mexico
SAT|San Antonio
SAV|Savannah, Georgia
SBA|Santa Barbara, California
SBN|South Bend, Indiana
SBP|San Luis Obispo, California
SCE|State College, Pennsylvania
SDF|Louisville, Kentucky
SGF|Springfield, Missouri
SGU|St. George, Utah
SHR|Sheridan, Wyoming
SHV|Shreveport, Louisiana
SLN|Salina, Kansas
SMF|Sacramento, California
SNA|Orange County, California
SRQ|Sarasota, Florida
SUN|Sun Valley, Idaho
SUX|Sioux City, Iowa
SYR|Syracuse, New York
TPA|Tampa, Florida
TUL|Tulsa, Oklahoma
TUS|Tucson, Arizona
TVC|Traverse City, Michigan
TYS|Knoxville, Tennessee
VCT|Victoria, Texas
XNA|Northwest Arkansas
XWA|Williston, North Dakota"""
ALIASES.update(dict(line.split("|",1) for line in US_TITLES.splitlines()))
ALIASES.update({"AGU":"Aguascalientes City","ANU":"St. John's, Antigua and Barbuda","BON":"Bonaire","BRI":"Bari","CUU":"Chihuahua City","BJX":"León, Guanajuato","CEB":"Cebu City","CUR":"Willemstad","FNC":"Madeira","GCM":"Grand Cayman","IBZ":"Ibiza","LIR":"Liberia, Costa Rica","LUX":"Luxembourg City","MID":"Mérida, Yucatán","OAX":"Oaxaca City","OKA":"Okinawa Island","PLS":"Providenciales","PPT":"Tahiti","SKB":"Saint Kitts","SPN":"Saipan","STI":"Santiago de los Caballeros","STT":"Saint Thomas, U.S. Virgin Islands","STX":"Saint Croix","TER":"Terceira Island","TKK":"Chuuk State","UVF":"Saint Lucia","YYT":"St. John's, Newfoundland and Labrador","ZLO":"Manzanillo, Colima","YHZ":"Halifax, Nova Scotia","GEO":"Georgetown, Guyana","PBC":"Puebla (city)","QRO":"Querétaro City","SLP":"San Luis Potosí (city)","VER":"Veracruz (city)","KSA":"Kosrae","KWA":"Kwajalein Atoll","MAJ":"Majuro","PNI":"Pohnpei","YAP":"Yap","SNN":"Shannon, County Clare"})
IMPORT_VERSION=2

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
def photo_name(name):
    return bool(re.search(r"\.(jpe?g|png|webp)$",name,re.I)) and not re.search(r"\b(flag|coat of arms|seal|logo|map|locator|diagram|chart|icon|symbol|signature|portrait|stamp|banner|montage|collage|screenshot|route map)\b",name.replace("_"," "),re.I)
def city_candidates(a):
    title=title_for(a)
    titles=list(dict.fromkeys([title,title+", "+a["country"]]))
    pages=query("en.wikipedia.org",titles="|".join(titles),redirects=1,prop="pageimages|pageprops|pageterms|images",piprop="name",pilicense="free",wbptterms="description",imlimit=100)
    for p in pages:
        if p.get("missing") or "disambiguation" in p.get("pageprops",{}): continue
        desc=" ".join(p.get("terms",{}).get("description",[]))
        if re.search(r"\b(airport|airline|airfield|film|song|album|surname|football club|disambiguation)\b",desc,re.I): continue
        actual=normalized(p["title"]); root=normalized(title.split(",")[0])
        if not (actual==root or actual.startswith(root+" ") or actual==normalized(title)): continue
        country_ok=any(normalized(c) in normalized(p["title"]+" "+desc) for c in COUNTRIES.get(a["country"],[a["country"]]))
        explicit=actual==normalized(title) and (a["code"] in ALIASES or "," in title)
        if not (country_ok or explicit): continue
        lead="File:"+p["pageimage"] if p.get("pageimage") else ""
        names=[i["title"] for i in p.get("images",[]) if photo_name(i["title"])]
        # Images embedded in an exact city article; prefer those naming the place.
        names.sort(key=lambda n:(root not in normalized(n), not bool(re.search(r"skyline|downtown|cityscape|panorama|aerial|harbour|harbor|river|beach|square|street|view",n,re.I))))
        for name in dict.fromkeys(([lead] if photo_name(lead) else [])+names[:12]):
            yield name,p["title"]+" — destination reference","city"
def airport_candidates(a):
    if a["code"]=="DJT": return # Atlas record is a known nonmatching IATA code.
    code=a["code"]
    pages=query("en.wikipedia.org",generator="search",gsrsearch='"'+code+'" airport '+a["city"].split("/")[0],gsrnamespace=0,gsrlimit=7,prop="revisions|pageimages|images",rvprop="content",rvslots="main",piprop="name",pilicense="free",imlimit=80)
    for p in pages:
        w=(p.get("revisions") or [{}])[0].get("slots",{}).get("main",{}).get("content","")
        if not re.search(r"\|\s*iata(?:_code)?\s*=\s*"+re.escape(code)+r"\b",w,re.I): continue
        lead="File:"+p["pageimage"] if p.get("pageimage") else ""
        names=[i["title"] for i in p.get("images",[]) if photo_name(i["title"]) and re.search(r"airport|terminal|aerial|runway|airfield|"+re.escape(code),i["title"],re.I)]
        names.sort(key=lambda n:not bool(re.search(r"terminal|aerial|airport",n,re.I)))
        for name in dict.fromkeys(([lead] if photo_name(lead) else [])+names[:8]):
            yield name,p["title"]+" — airport reference","airport"
        return
def info(file,width):
    pages=query("commons.wikimedia.org",titles=file,redirects=1,prop="imageinfo",iiprop="url|mime|size|extmetadata",iiurlwidth=width,iiextmetadatafilter="Artist|Credit|Attribution|LicenseShortName|LicenseUrl|Restrictions")
    i=pages[0]["imageinfo"][0]; m=i.get("extmetadata",{})
    val=lambda k:clean(m.get(k,{}).get("value",""))
    author=val("Attribution") or val("Artist") or val("Credit"); license=val("LicenseShortName"); license_url=val("LicenseUrl")
    if not author or not re.fullmatch(r"CC BY(?:-SA)? [1-4]\.0|CC0|Public domain|PD",license,re.I): raise ValueError("Unsupported or incomplete license metadata")
    if val("Restrictions"): raise ValueError("Additional restrictions; review")
    if i["mime"] not in ("image/jpeg","image/png","image/webp") or i["width"]<500 or i["height"]<280: raise ValueError("Not a suitable image")
    if not .5<=i["width"]/i["height"]<=8: raise ValueError("Unsuitable aspect ratio")
    url=i.get("thumburl",i["url"]); source=i["descriptionurl"]
    if urllib.parse.urlparse(url).hostname not in ("upload.wikimedia.org","thumb.wikimedia.org") or not url.startswith("https://"): raise ValueError("Unexpected image URL")
    if urllib.parse.urlparse(source).hostname!="commons.wikimedia.org" or not source.startswith("https://"): raise ValueError("Unexpected attribution URL")
    return dict(url=url,source_url=source,author=author,license=license,license_url=license_url or source)
def get_variant(file,widths,budget):
    last=None
    for width in widths:
        try:
            record=info(file,width)
            data,mime=fetch(record["url"],budget)
            ext={"image/jpeg":"jpg","image/png":"png","image/webp":"webp"}.get(mime)
            if not ext or not data: raise ValueError("Unsupported image response")
            return record,data,ext
        except ValueError as e:
            if "size limit" not in str(e): raise
            last=e
        except urllib.error.HTTPError as e:
            if e.code in (429,503): raise
            last=e
    raise ValueError(str(last or "No suitable thumbnail"))
def acquire(a):
    errors=[]
    for candidates in (city_candidates,airport_candidates):
        for file,caption,kind in candidates(a):
            try:
                large,hero,hext=get_variant(file,[960,640,480],600000)
                small,thumb,text=get_variant(file,[320,240,160],180000)
                if large["source_url"]!=small["source_url"]: raise ValueError("Source mismatch")
                result={k:v for k,v in large.items() if k!="url"}
                result.update(caption=caption,city=a["city"],country=a["country"],airports=[a["code"]],status="ready",photo_kind=kind,import_version=IMPORT_VERSION)
                folder=OUT/a["code"].lower();folder.mkdir(parents=True,exist_ok=True)
                for variant,data,ext in [("hero",hero,hext),("thumb",thumb,text)]:
                    path=folder/(variant+"."+ext);path.write_bytes(data)
                    result[variant+"_path"]=str(path.relative_to(ROOT))
                return result
            except urllib.error.HTTPError as e:
                if e.code in (429,503): raise
                errors.append(str(e))
            except (ValueError,KeyError,IndexError) as e:
                errors.append(str(e))
    raise ValueError("No suitable licensed city or airport photo; "+("; ".join(dict.fromkeys(errors))[:180]))
def main():
    parser=argparse.ArgumentParser();parser.add_argument("--limit",type=int,default=30);parser.add_argument("--retry-review",action="store_true");args=parser.parse_args()
    OUT.mkdir(exist_ok=True)
    manifest=json.loads(MANIFEST.read_text()) if MANIFEST.exists() else {"version":1,"records":{}}
    rows=manifest["records"]; data=airports(); rank={code:i for i,code in enumerate(PRIORITY)}
    pending=[a for a in data if rows.get(a["code"],{}).get("status")!="ready" and (args.retry_review or rows.get(a["code"],{}).get("status")!="review" or rows.get(a["code"],{}).get("import_version",1)<IMPORT_VERSION)]
    pending.sort(key=lambda a:(rank.get(a["code"],999), rows.get(a["code"],{}).get("import_version",1)>=IMPORT_VERSION, rows.get(a["code"],{}).get("attempts",0),a["code"]))
    for a in pending[:max(0,min(args.limit,80))]:
        code=a["code"]; prior=rows.get(code,{})
        try:
            rows[code]=acquire(a)
        except Exception as e:
            attempts=(prior.get("attempts",0) if prior.get("import_version",1)==IMPORT_VERSION else 0)+1
            rows[code]={"airports":[code],"status":"review" if isinstance(e,(ValueError,KeyError,IndexError)) or attempts>=3 else "pending","attempts":attempts,"import_version":IMPORT_VERSION,"error":clean(str(e))}
            # A general network failure must not permanently reject the remaining catalog.
            if isinstance(e,urllib.error.HTTPError) and e.code in (429,503):
                print(code,e,flush=True);break
        print(code,rows[code]["status"],flush=True)
        MANIFEST.write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+"\n")
    MANIFEST.write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+"\n")
    print("Ready:",sum(r["status"]=="ready" for r in rows.values()),"/",len(data))
if __name__=="__main__":main()
