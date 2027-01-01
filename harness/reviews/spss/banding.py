# Membandingkan pembaca SPSS dengan pyreadstat pada 20 file uji haven, pyreadstat, dan ReadStat.
# Klon ketiga repo GitHub itu ke satu folder, lalu dari folder itu: python3 <repo>/harness/reviews/spss/banding.py
import subprocess,json,pyreadstat,math,glob,re
fs=sorted(glob.glob('**/*.*sav',recursive=True))
o=json.loads(subprocess.run(['node',__file__.replace('banding.py','baca.mjs'),*fs],capture_output=True,text=True).stdout)
for f in fs:
    head=open(f,'rb').read(64)[4:64].decode('latin1').strip()
    j=o[f]
    try: d,m=pyreadstat.read_sav(f,user_missing=True)
    except Exception as e: print(f,'PY',str(e)[:60],'| JS',j.get('ERR','ok'));continue
    if 'ERR' in j: print(f,head[:45],'JSERR',j['ERR'][:60],len(d));continue
    pg=j.pop('__'); bad=[]
    if list(d.columns)!=list(j): bad.append(('kolom',list(d.columns)[:4],list(j)[:4]))
    n=0
    for c in d.columns:
        if c not in j: continue
        for a,b in zip(d[c],j[c]['v']):
            if a is None or (isinstance(a,float) and math.isnan(a)) or a=='' or str(a)=='NaT': a=None
            ok=(a is None and b is None) or (isinstance(a,(int,float)) and isinstance(b,(int,float)) and abs(a-b)<=1e-12*max(1,abs(a))) or (a is not None and b is not None and str(a)[:19].strip()==str(b).strip()[:19])
            n+=1
            if not ok: bad.append((c,str(a)[:30],b)); 
    print(f,'|',head[:48],'| baris',len(d),'sel',n,'beda',len(bad),bad[:3],pg or '')
