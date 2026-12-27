"""Fabrique essai.xlsx et essai.pptx : python3 test/fichiers/office.py (openpyxl et python-pptx)."""
import datetime, pathlib
from openpyxl import Workbook
from openpyxl.styles import Font
from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
D = pathlib.Path(__file__).parent
w = Workbook(); s = w.active; s.title = 'Ventes'
s.append(['Produit', 'Date', 'Quantité', 'Prix', 'Part']); [setattr(c, 'font', Font(bold=True)) for c in s[1]]
for i, p in enumerate(['Café Lune', 'Thé vert', 'Чай']):
    s.append([p, datetime.date(2026, 12, 20 + i), 1200 + i, 12.5 + i, .25]); r = i + 2
    s.cell(r, 2).number_format = 'dd/mm/yyyy'; s.cell(r, 4).number_format = '#,##0.00 "€"'; s.cell(r, 5).number_format = '0.0%'
b = w.create_sheet('Large'); b.append([f'Colonne {i}' for i in range(20)]); b.append(list(range(20)))
c = w.create_sheet('Secret'); c.append(['caché']); c.sheet_state = 'hidden'
w.save(D / 'essai.xlsx')
p = Presentation(); p.slide_width, p.slide_height = Inches(13.333), Inches(7.5)
a = p.slides.add_slide(p.slide_layouts[0]); a.shapes.title.text = 'Bilan de saison'; a.placeholders[1].text = 'Atelier Lune, décembre 2026'
a = p.slides.add_slide(p.slide_layouts[1]); a.shapes.title.text = 'Trois idées'; t = a.placeholders[1].text_frame; t.text = 'Ouvrir le samedi'
for q in ['Former deux personnes', 'Publier chaque semaine']: t.add_paragraph().text = q
a = p.slides.add_slide(p.slide_layouts[6]); f = a.background.fill; f.solid(); f.fore_color.rgb = RGBColor(0x1b, 0x2a, 0x6b)
a.shapes.add_picture(str(D / '../../static/samples/1.jpg'), Inches(7), Inches(1), width=Inches(5.3))
e = a.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(.8), Inches(1), Inches(5), Inches(2)); e.fill.solid(); e.fill.fore_color.rgb = RGBColor(0xff, 0xd2, 0x3f)
r = e.text_frame.paragraphs[0].add_run(); r.text = 'Forme et photo'; r.font.size = Pt(32); r.font.color.rgb = RGBColor(0x11, 0x12, 0x14)
g = a.shapes.add_table(3, 2, Inches(.8), Inches(3.6), Inches(5), Inches(1.8)).table
for i in range(3):
    for j in range(2): g.cell(i, j).text = f'L{i + 1} C{j + 1}'
p.save(D / 'essai.pptx')
