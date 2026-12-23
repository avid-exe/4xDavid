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
margin = 34
right = width - margin
ink, muted = "#171717", "#626262"
pdf = Canvas(str(root / "resume.pdf"), pagesize=A4, invariant=True)
name = doc.find('.//h1').text
pdf.setTitle(name + ' | Creative Developer')
pdf.setAuthor(name)
y = height - 46

def write(text, x=margin, font="Body", size=10, color=ink):
    pdf.setFillColor(HexColor(color))
    pdf.setFont(font, size)
    pdf.drawString(x,y,text)
    return pdfmetrics.stringWidth(text,font,size)

def paragraph(text, x=margin):
    global y
    for line in simpleSplit(text,"Body",10,right-x):
        write(line,x,color="#383838")
        y -= 14

write(name,font="Bold",size=21)
y -= 17
write(doc.find('.//p[@class="cv-sub"]').text,color=muted)
y -= 15
x = margin
for link in doc.findall('./p/a'):
    label = 'github.com/avid-exe' if link.text=='GitHub' else link.text
    if x > margin:
        x += 7 + write("·",x+7,color=muted) + 7
    length = write(label,x)
    pdf.linkURL(link.get('href'),(x,y-3,x+length,y+11),relative=0)
    x += length
assert x <= right
y -= 10
for section in doc.findall('section'):
    y -= 10
    write(section.find('h2').text,size=11.5,color=muted)
    y -= 17
    for entry in section.find('div'):
        if entry.tag == 'p':
            if entry.find('span') is None:
                paragraph(entry.text)
            else:
                skill = entry.find('span')
                write(skill.text,color=muted)
                paragraph(skill.tail.strip(),margin+55)
            continue
        title,meta = entry.find('./*/span').findall('span')
        length = write(title.text,font='Bold')
        if entry[0].get('href'):
            pdf.linkURL('https://www.4xdavid.me'+entry[0].get('href'),
                        (margin,y-3,margin+length,y+10),relative=0)
        write(meta.text,right-pdfmetrics.stringWidth(meta.text,'Body',10),color=muted)
        y -= 15
        for detail in entry.findall('ul/li'):
            write("•",margin+2)
            paragraph(detail.text,margin+14)
        y -= 5
print('Bottom clearance:',round(y))
assert y > 20, 'Resume content needs to be shortened before export'
pdf.save()
