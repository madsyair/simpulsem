"""Gerbang mutu laporan. Jalankan: python3 laporan/periksa.py [--render]. Kode keluar 1 bila ada yang gagal."""
import os, re, shutil, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
akar = Path(__file__).resolve().parent
# Skill eyd dicari di ~/.claude/skills; lokasi lain lewat variabel EYD_PERIKSA.
EYD = Path(os.environ['EYD_PERIKSA']) if 'EYD_PERIKSA' in os.environ else next((Path.home() / '.claude/skills').glob('**/eyd/scripts/periksa.py'), None)
gagal = []
def cek(nama, temuan):
    print(('GAGAL ' if temuan else 'lolos ') + nama)
    for t in temuan[:15]: print('   ', t)
    if temuan: gagal.append(nama)
bab = sorted((akar / 'bab').glob('*.qmd'))
naskah = {f.name: f.read_text() for f in bab}
semua = '\n'.join(naskah.values())
kunci = set(re.findall(r'^@\w+\{([^,]+),', (akar / 'pustaka.bib').read_text(), re.M))
def prosa(s):
    s = re.sub(r'(?s)^(`{3,}).*?^\1', '', s, flags=re.M)
    return re.sub(r'`[^`]*`', '', s)
label = re.findall(r'\{#((?:sec|fig|tbl|eq|alg)-[\w-]+)', semua) + re.findall(r'\.algoritma #([\w-]+)', semua) + re.findall(r'#\| label: ((?:tbl|fig)-[\w-]+)', semua)
cek('label unik', sorted({x for x in label if label.count(x) > 1}))
rujuk, sitasi = [], []
for n, s in naskah.items():
    for r in re.findall(r'(?<![\w.])@([A-Za-z][\w-]*)', prosa(s)):
        (rujuk if re.match(r'(sec|fig|tbl|eq)-', r) else sitasi).append((n, r))
    rujuk += [(n, r) for r in re.findall(r'\]\(#([\w-]+)\)', s)]
cek('rujukan silang ada', [f'{n}: {r}' for n, r in rujuk if r not in label])
cek('sitasi ada di pustaka', sorted({f'{n}: {r}' for n, r in sitasi if r not in kunci}))
cek('gambar ada', [g for g in re.findall(r'!\[[^\]]*\]\(([^)]+)\)', semua) if not (akar / (g + '.png')).exists() and not (akar / g).exists()])
cek('gambar, tabel, dan algoritma dirujuk', [x for x in sorted(set(label)) if x[:3] in ('fig', 'tbl', 'alg') and x not in {r for _, r in rujuk}])
cek('tanpa HTML atau LaTeX blok', [f'{n}: {m}' for n, s in naskah.items() for m in re.findall(r'\\begin\{(?:table|figure|tikz)[^}]*\}|</?(?:div|table|br)[^>]*>', prosa(s))])
# XeLaTeX membuang huruf yang tidak dimiliki font tanpa menggagalkan render; jejaknya hanya di log.
def huruf_hilang():
    log = akar / 'laporan.log'
    return sorted(set(re.findall(r'Missing character: .*', log.read_text(errors='replace')))) if log.exists() else []
cek('tanpa penanda sisa', [f'{n}: {m}' for n, s in naskah.items() for m in re.findall(r'TODO|TBD|\[cek|XXX|\b[A-Z]{4,}_(?:TEKS|\d+)\b', s)])
# Angka desimal yang diketik langsung: harus berasal dari hasil.rds atau berupa ambang/tetapan yang dikenal.
TETAP = {'0,05', '0,7', '0,70', '0,5', '0,50', '0,4', '0,40', '0,9', '0,90', '0,85', '0,95', '0,8', '0,80', '0,02', '0,15', '0,35', '0,005', '0,01', '0,025', '0,25', '0,75', '0,08', '0,10', '0,1', '0,001', '0,708', '0,3', '0,975', '0,0'}
ketik = [f'{n}: {m}' for n, s in naskah.items() for m in re.findall(r'(?<![\d.,])\d+,\d+(?![\d,])', re.sub(r'\$[^$]*\$', '', prosa(s))) if m not in TETAP]
print(f'info  angka desimal yang diketik: {len(ketik)}', ketik[:30])
def potong(teks, besar=6000):
    """Memecah naskah di batas paragraf; pemeriksa EYD melambat tajam pada file panjang."""
    hasil, kini = [], ''
    for p in re.split(r'(?<=\n)\n+', teks):
        if kini and len(kini) + len(p) > besar: hasil.append(kini); kini = ''
        kini += p + '\n'
    return hasil + [kini]
def eyd(tugas):
    polos, isi = tugas
    polos.write_text(isi)
    o = subprocess.run([sys.executable, EYD, polos], capture_output=True, text=True)
    if not o.stdout.strip(): return [f'pemeriksa tidak memberi keluaran untuk {polos.name}: {o.stderr.strip()[-200:]}']
    return [f'{polos.stem}: {b}' for b in o.stdout.splitlines() if '[ERROR' in b and not re.search(r"roxygen|'\( '|variansnya x dan x", b)]
# Render berjalan selagi ejaan diperiksa. Quarto mendahulukan TinyTeX; bila TeX di PATH punya paketnya, pakai yang itu.
lengkap = shutil.which('kpsewhich') and subprocess.run(['kpsewhich', 'microtype.sty', 'fvextra.sty', 'tcolorbox.sty'], capture_output=True, text=True).stdout.count('.sty') == 3
render = subprocess.Popen(['quarto', 'render', 'laporan.qmd', '-M', 'latex-clean:false'] + (['-M', 'latex-tinytex:false'] if lengkap else []), cwd=akar, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True) if '--render' in sys.argv else None
if EYD:
    with tempfile.TemporaryDirectory() as folder, ThreadPoolExecutor(4) as regu:
        antre = {}
        for f in bab:
            t = re.sub(r'(?s)\$\$.*?\$\$', '', re.sub(r'(?s)^(`{3,}).*?^\1', '', f.read_text(), flags=re.M))
            t = re.sub(r'`[^`]*`', 'kode', t)
            t = re.sub(r'\$[^$\n]+\$', 'x', re.sub(r'\*[^*\n]+\*', 'istilah', t))
            t = re.sub(r'\{[#.][^}]*\}|@[\w-]+|\]\([^)]*\)', '', t)
            antre[f.name] = [regu.submit(eyd, (Path(folder) / f'{f.stem}-{k}.md', isi)) for k, isi in enumerate(potong(t), 1)]
        for nama, tugas in antre.items(): cek(f'EYD {nama}', [x for g in tugas for x in g.result()])
if render:
    teks = render.communicate()[0]
    cek('render', teks.splitlines()[-15:] if render.returncode else [])
    if render.returncode: sys.exit(1)
    subprocess.run([sys.executable, 'rapikan_docx.py'], cwd=akar, check=True)
    cek('tidak ada rujukan putus', [b for b in teks.splitlines() if 'Unable to resolve' in b or 'not found' in b])
    cek('semua huruf ada di font', huruf_hilang())
    for akhiran in ('log', 'aux', 'toc', 'out', 'lof', 'lot'): (akar / f'laporan.{akhiran}').unlink(missing_ok=True)
    # Tinta di bawah nomor halaman berarti isi keluar dari halaman.
    subprocess.run('rm -f /tmp/lap-hal-*; pdftoppm -r 40 -gray laporan.pdf /tmp/lap-hal', shell=True, cwd=akar, check=True)
    from PIL import Image
    luber = []
    for g in sorted(Path('/tmp').glob('lap-hal-*.pgm')):
        im = Image.open(g); lebar, tinggi = im.size
        sisi = [(0, int(lebar * .44)), (int(lebar * .58), lebar)]  # kiri dan kanan nomor halaman
        if any(im.crop((a, int(tinggi * .93), b, tinggi)).getextrema()[0] < 200 for a, b in sisi): luber.append(g.stem)
    cek('isi tidak keluar halaman', luber)
    pdf = subprocess.run(['pdftotext', '-layout', 'laporan.pdf', '-'], cwd=akar, capture_output=True, text=True).stdout
    # Quarto pernah mengambil alih blok algoritma sehingga semuanya bernomor sama.
    nomor = [int(x) for x in re.findall(r'^\s*Algoritma (\d+)\. [A-Z]', pdf, re.M)]
    cek('algoritma bernomor urut', [] if sorted(set(nomor)) == list(range(1, semua.count('{.algoritma #') + 1)) else [nomor])
    cek('PDF tanpa ?? atau NA', [b.strip()[:120] for b in pdf.splitlines() if re.search(r'(?<!\w)\?\?(?!=)(?! *$)|@(fig|tbl|eq|sec)-', b)])
print('\n' + ('BELUM LOLOS: ' + '; '.join(gagal) if gagal else 'SEMUA LOLOS'))
sys.exit(bool(gagal))
