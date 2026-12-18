"""Regenerate the downloadable resume from the website with ReportLab."""
from pathlib import Path
from xml.etree import ElementTree as ET
from reportlab.pdfgen.canvas import Canvas
from reportlab.lib.pagesizes import A4
from reportlab.lib.utils import simpleSplit
from reportlab.lib.colors import HexColor
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont

root = Path(__file__).resolve().parents[1] / "live-site"
source = (root / "resume.html").read_text(encoding="utf8")
doc = ET.fromstring("<main>" + source[source.index('<header class="cv-head">'):source.index('<footer>')] + "</main>")
for name, filename in [('Body','arial.ttf'),('Bold','arialbd.ttf')]:
    pdfmetrics.registerFont(TTFont(name, str(Path('C:/Windows/Fonts') / filename)))
width, height = A4
margin = 43
right = width - margin
ink, muted, accent = "#171a1e", "#515962", "#285647"
pdf = Canvas(str(root / "resume.pdf"), pagesize=A4)
name = doc.find('.//h1').text
pdf.setTitle(name + ' | Creative Developer')
pdf.setAuthor(name)
y = height - 50

def write(text, x=margin, font="Body", size=10, color=ink):
    pdf.setFillColor(HexColor(color))
    pdf.setFont(font, size)
    pdf.drawString(x,y,text)
    return pdfmetrics.stringWidth(text,font,size)

def paragraph(text, x=margin):
    global y
    for line in simpleSplit(text,"Body",10.5,right-x):
        write(line,x,size=10.5)
        y -= 14

write(name,font="Bold",size=23)
y -= 19
write(doc.find('.//p[@class="cv-sub"]').text,size=11,color=muted)
y -= 18
x = margin
for link in doc.findall('./p/a'):
    label = 'github.com/avid-exe' if link.text=='GitHub' else link.text
    length = write(label,x,color=accent)
    pdf.linkURL(link.get('href'),(x,y-3,x+length,y+11),relative=0)
    x += length + 19
y -= 12
for section in doc.findall('section'):
    y -= 15
    write(section.find('h2').text.upper(),font='Bold',size=9,color=accent)
    pdf.setStrokeColor(HexColor('#d6dedb'))
    pdf.line(margin,y-5,right,y-5)
    y -= 20
    for entry in section.find('div'):
        if entry.tag == 'p':
            if entry.find('span') is None:
                paragraph(entry.text)
            else:
                skill = entry.find('span')
                write(skill.text,font='Bold',size=9.5)
                paragraph(skill.tail.strip(),margin+61)
            continue
        title,meta = entry.find('./*/span').findall('span')
        write(title.text,font='Bold',size=10.5)
        write(meta.text,right-pdfmetrics.stringWidth(meta.text,'Body',9.5),size=9.5,color=muted)
        y -= 16
        for detail in entry.findall('ul/li'):
            paragraph(detail.text)
        y -= 6
print('Bottom clearance:',round(y))
assert y > 20, 'Resume content needs to be shortened before export'
pdf.save()
