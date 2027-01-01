"""Merapikan laporan.docx: gambar tanpa garis tabel, algoritma berkotak, kode berhuruf kecil,
lebar kolom menurut isi, nomor halaman, dan daftar isi yang sudah terisi."""
import re, subprocess, tempfile
from pathlib import Path
from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
d = Document('laporan.docx')
LEBAR = 8787  # lebar teks A4 dalam twip
def el(nama, **a):
    e = OxmlElement('w:' + nama)
    for k, v in a.items(): e.set(qn('w:' + k), str(v))
    return e
# Urutan anak menurut skema OOXML; Word menolak file yang urutannya keliru.
URUT = {'pPr': ['pStyle', 'keepNext', 'keepLines', 'pageBreakBefore', 'widowControl', 'numPr', 'pBdr', 'shd', 'tabs', 'spacing', 'ind', 'contextualSpacing', 'jc', 'outlineLvl', 'rPr'],
        'tblPr': ['tblStyle', 'tblW', 'jc', 'tblInd', 'tblBorders', 'shd', 'tblLayout', 'tblCellMar', 'tblLook', 'tblCaption', 'tblDescription']}
def tertib():
    for p in d.element.body.iter(qn('w:p')):  # Quarto kadang menulis dua pPr
        semua = p.findall(qn('w:pPr'))
        for lain in semua[1:]:
            for anak in list(lain):
                for lama in semua[0].findall(anak.tag): semua[0].remove(lama)
                semua[0].append(anak)
            p.remove(lain)
        if semua and p[0] is not semua[0]: p.insert(0, semua[0])
    for nama, urut in URUT.items():
        for e in d.element.body.iter(qn('w:' + nama)):
            nilai = lambda x: urut.index(x.tag.split('}')[1]) if x.tag.split('}')[1] in urut else len(urut) - 2
            for x in sorted(list(e), key=nilai): e.append(x)
            ada = set()
            for x in list(e):  # satu sifat hanya boleh muncul sekali
                if x.tag in ada: e.remove(x)
                ada.add(x.tag)
    for j in d.element.body.iter(qn('w:jc')):
        if j.get(qn('w:val')) == 'start': j.set(qn('w:val'), 'left')
tertib()
def garis(t, kotak):
    pr = t._tbl.tblPr
    for lama in pr.findall(qn('w:tblBorders')): pr.remove(lama)
    b = el('tblBorders')
    for sisi in ('top', 'left', 'bottom', 'right', 'insideH', 'insideV'):
        b.append(el(sisi, val='single', sz=6, space=0, color='14506B') if kotak else el(sisi, val='nil'))
    pr.append(b)
def lebar(t):
    n = len(t.columns)
    isi = [[' '.join(p.text for p in r.cells[j].paragraphs) for r in t.rows] for j in range(n)]
    kecil = [max(max((len(w) for w in re.split(r'[\s]|(?<=[-/,])(?=[A-Za-z])', x)), default=1) for x in k) for k in isi]
    minimum = [min(3300, 130 * k + 300) for k in kecil]
    ingin = [max(m, min(5200, 115 * max(len(x) for x in k) + 300)) for m, k in zip(minimum, isi)]
    if sum(ingin) <= LEBAR: w = ingin
    else:
        sisa = max(0, LEBAR - sum(minimum)); lebih = [a - b for a, b in zip(ingin, minimum)]
        w = [m + sisa * l / max(1, sum(lebih)) for m, l in zip(minimum, lebih)]
        if sum(w) > LEBAR: w = [x * LEBAR / sum(w) for x in w]
    w = [int(x) for x in w]
    pr = t._tbl.tblPr
    for nama in ('tblW', 'tblLayout'):
        for lama in pr.findall(qn('w:' + nama)): pr.remove(lama)
    pr.append(el('tblW', type='dxa', w=sum(w))); pr.append(el('tblLayout', type='fixed'))
    for g, x in zip(t._tbl.tblGrid.findall(qn('w:gridCol')), w): g.set(qn('w:w'), str(x))
    angka = [sum(bool(re.match(r'^[−\-–<\[]?[\d.,–]+%?$', x.strip())) for x in k[1:]) > len(k[1:]) / 2 for k in isi]
    for r in t.rows:
        for j, c in enumerate(r.cells):
            for p in c.paragraphs: p.alignment = WD_ALIGN_PARAGRAPH.RIGHT if angka[j] else WD_ALIGN_PARAGRAPH.LEFT
    for r in t.rows:
        rp = r._tr.get_or_add_trPr(); rp.append(el('cantSplit'))
        for c, x in zip(r._tr.findall(qn('w:tc')), w):
            p = c.get_or_add_tcPr()
            for lama in p.findall(qn('w:tcW')): p.remove(lama)
            p.insert(0, el('tcW', type='dxa', w=x))
def periksa(tabel):
    for t in tabel:
        teks = ''.join(x.text or '' for x in t._tbl.iter(qn('w:t'))).strip()
        if teks.startswith('Algoritma ') and len(t.rows) <= 2: garis(t, True)
        elif t._tbl.findall('.//' + qn('w:drawing')) or t._tbl.findall('.//' + qn('w:tbl')): garis(t, False)
        else: lebar(t)
        if len(t.columns) == 1 and teks and not teks.startswith('Algoritma '):  # pembungkus gambar dan tabel
            for g in t._tbl.tblGrid.findall(qn('w:gridCol')): g.set(qn('w:w'), str(LEBAR))
            for w in t._tbl.tblPr.findall(qn('w:tblW')): w.set(qn('w:type'), 'dxa'); w.set(qn('w:w'), str(LEBAR))
        for r in t.rows:
            for c in r.cells: periksa(c.tables)
periksa(d.tables)
MAKS = (LEBAR - 240) * 635  # lebar gambar terbesar dalam EMU
for gbr in d.element.body.iter(qn('w:drawing')):
    ukuran = [e for e in gbr.iter() if e.tag.endswith(('}extent', '}ext')) and e.get('cx')]
    for e in ukuran:
        cx, cy = int(e.get('cx')), int(e.get('cy'))
        if cx > MAKS: e.set('cx', str(MAKS)); e.set('cy', str(cy * MAKS // cx))
for s in d.styles:
    if s.name in ('Source Code', 'Verbatim Char') or s.name.endswith('Tok'):
        u = s.element.get_or_add_rPr()
        for lama in u.findall(qn('w:sz')): u.remove(lama)
        u.append(el('sz', val=16))
    if s.name in ('Table Caption',): s.paragraph_format.keep_with_next = True
def medan(p, perintah, isi):  # field Word dengan isi sementara
    for jenis in ('begin', None, 'separate'):
        r = el('r')
        if jenis: r.append(el('fldChar', fldCharType=jenis))
        else:
            i = el('instrText'); i.set(qn('xml:space'), 'preserve'); i.text = f' {perintah} '; r.append(i)
        p.append(r)
    for x in isi: p.append(x)
    r = el('r'); r.append(el('fldChar', fldCharType='end')); p.append(r)
def teks(x):
    r = el('r'); t = el('t'); t.text = x; t.set(qn('xml:space'), 'preserve'); r.append(t); return r
kaki = d.sections[0].footer.paragraphs[0]
kaki.alignment = 1
medan(kaki._p, 'PAGE', [teks('1')])
# Nomor halaman sementara dari hasil LibreOffice; Word menghitung ulang saat "Update Field".
def halaman():
    with tempfile.TemporaryDirectory() as tmp:
        d.save(Path(tmp) / 'x.docx')
        subprocess.run(['soffice', '--headless', '--convert-to', 'pdf', '--outdir', tmp, f'{tmp}/x.docx'], capture_output=True, check=True)
        o = subprocess.run(['pdftotext', '-layout', f'{tmp}/x.pdf', '-'], capture_output=True, text=True).stdout.split('\f')
    return [re.sub(r'\s+', '', x) for x in o]
badan = d.element.body
judul = [(int(p.style.name[-1]), p.text) for p in d.paragraphs if p.style.name in ('Heading 1', 'Heading 2')]
def takarir(awal):
    k = []
    for p in badan.iter(qn('w:p')):
        t = ''.join(x.text or '' for x in p.iter(qn('w:t')))
        if re.match(awal + r'\s\d+', t) and p.find(qn('w:pPr')) is not None and 'aption' in str(p.find(qn('w:pPr')).xpath('string(./w:pStyle/@w:val)')): k.append((1, t))
    return k
def daftar(sdt_sesudah, nama, perintah, butir, hal):
    ps, posisi = [], 0
    kepala = el('p'); pr = el('pPr'); pr.append(el('pStyle', val='TOCHeading')); kepala.append(pr); kepala.append(teks(nama)); ps.append(kepala)
    for i, (tingkat, isi) in enumerate(butir):
        cari = re.sub(r'\s+', '', isi)[:60]
        for h in range(posisi, len(hal)):
            if cari in hal[h]: posisi = h; break
        p = el('p'); pr = el('pPr'); tab = el('tabs'); tab.append(el('tab', val='right', leader='dot', pos=LEBAR)); pr.append(tab)
        pr.append(el('spacing', before=0, after=20)); pr.append(el('ind', left=(tingkat - 1) * 300, right=500)); p.append(pr)
        r = el('r'); r.append(el('tab'))
        baris = [teks(isi if len(isi) < 110 else isi[:105].rsplit(' ', 1)[0] + ' …'), r, teks(str(posisi + 1))]
        if i == 0:
            for jenis in ('begin', None, 'separate'):
                q = el('r')
                if jenis: q.append(el('fldChar', fldCharType=jenis))
                else:
                    t = el('instrText'); t.set(qn('xml:space'), 'preserve'); t.text = f' {perintah} '; q.append(t)
                p.append(q)
        for x in baris: p.append(x)
        if i == len(butir) - 1:
            q = el('r'); q.append(el('fldChar', fldCharType='end')); p.append(q)
        ps.append(p)
    for p in ps: sdt_sesudah.addnext(p); sdt_sesudah = p
    return sdt_sesudah
sdt = next(x for x in badan.iter(qn('w:sdt')) if 'TOC' in ''.join(t.text or '' for t in x.iter(qn('w:instrText'))))
gambar, tabel_ = takarir('Gambar'), takarir('Tabel')
def pasang(hal, induk):
    a = daftar(induk, 'Daftar Isi', 'TOC \\o "1-2" \\h \\z \\u', judul, hal)
    a = daftar(a, 'Daftar Gambar', 'TOC \\h \\z \\t "Image Caption,1"', gambar, hal)
    daftar(a, 'Daftar Tabel', 'TOC \\h \\z \\t "Table Caption,1"', tabel_, hal)
jangkar = el('p'); sdt.addprevious(jangkar); sdt.getparent().remove(sdt)
pasang([''], jangkar)
def buang():
    x = jangkar.getnext()
    n = len(judul) + len(gambar) + len(tabel_) + 3
    for _ in range(n): y = x.getnext(); x.getparent().remove(x); x = y
hal = halaman()
mulai = next(i for i, h in enumerate(hal) if 'Pendahuluan' in h and 'Latarbelakang' in h and not re.search(r'\.{6}', h))
hal = [''] * mulai + hal[mulai:]
buang(); pasang(hal, jangkar)
tertib()
d.save('laporan.docx')
print('Word:', len(judul), 'judul,', len(gambar), 'gambar,', len(tabel_), 'tabel')
