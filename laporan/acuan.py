"""Membuat acuan.docx (A4, huruf, tabel) dari acuan bawaan pandoc."""
import subprocess
from docx import Document
from docx.shared import Cm, Pt, RGBColor
from docx.oxml.ns import qn
from docx.oxml import OxmlElement
with open('acuan.docx', 'wb') as f:
    f.write(subprocess.run(['pandoc', '--print-default-data-file', 'reference.docx'], capture_output=True, check=True).stdout)
d = Document('acuan.docx')
s = d.sections[0]
s.page_width, s.page_height = Cm(21), Cm(29.7)
s.left_margin, s.right_margin, s.top_margin, s.bottom_margin = Cm(3), Cm(2.5), Cm(2.5), Cm(2.5)
def huruf(st, nama, ukuran=None, warna=None, tebal=None):
    st.font.name = nama
    f = st.element.get_or_add_rPr().get_or_add_rFonts()
    for a in ('w:ascii', 'w:hAnsi', 'w:cs', 'w:eastAsia'): f.set(qn(a), nama)
    for a in ('w:asciiTheme', 'w:hAnsiTheme', 'w:cstheme', 'w:eastAsiaTheme'):
        if f.get(qn(a)) is not None: del f.attrib[qn(a)]
    if ukuran: st.font.size = Pt(ukuran)
    if warna: st.font.color.rgb = RGBColor.from_string(warna)
    if tebal is not None: st.font.bold = tebal
ada = {x.name: x for x in d.styles}
for n in ('Normal', 'Body Text', 'First Paragraph', 'Compact', 'Bibliography', 'Block Text', 'Table Caption', 'Image Caption', 'Author', 'Date'):
    if n in ada: huruf(ada[n], 'Times New Roman', 11)
for n in ('Body Text', 'First Paragraph'):
    ada[n].paragraph_format.line_spacing = 1.15
    ada[n].paragraph_format.space_after = Pt(6)
for n in ('Table Caption', 'Image Caption'):
    ada[n].font.size = Pt(10); ada[n].font.italic = False; ada[n].paragraph_format.keep_with_next = n == 'Table Caption'
ada['Compact'].font.size = Pt(10)
for n, u in (('Title', 24), ('Subtitle', 14), ('TOC Heading', 16), ('Heading 1', 18), ('Heading 2', 14), ('Heading 3', 12), ('Heading 4', 11)):
    if n in ada: huruf(ada[n], 'Arial', u, '14506B', n != 'Subtitle')
ada['Heading 1'].paragraph_format.page_break_before = True
t = ada['Table'].element
pr = t.find(qn('w:tblPr'))
if pr is None: pr = OxmlElement('w:tblPr'); t.append(pr)
b = OxmlElement('w:tblBorders')
for sisi in ('top', 'bottom', 'insideH'):
    e = OxmlElement('w:' + sisi)
    for k, v in (('val', 'single'), ('sz', '4' if sisi == 'insideH' else '8'), ('space', '0'), ('color', 'B8C5CC' if sisi == 'insideH' else '14506B')): e.set(qn('w:' + k), v)
    b.append(e)
pr.append(b)
d.save('acuan.docx')
