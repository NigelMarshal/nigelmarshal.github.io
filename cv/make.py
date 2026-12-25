"""Makes the four files in public/cv/ from the cv.tex in https://github.com/NigelMarshal/NigelMarshal-CV:

cv.tex      the LaTeX source, as it is online
cv.pdf      the page it makes
cv.svg      the same page as a picture
cv-data.js  for showing how the source becomes the page: the source, how far down the page each of its lines reaches
            (0 to 1), and the CV as HTML

Run it with: python3 cv/make.py
It needs pdflatex and poppler. When something is wrong it stops and leaves public/cv/ as it was.
"""
import gzip
import html
import json
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path
from urllib.request import urlopen

ONLINE = 'https://raw.githubusercontent.com/NigelMarshal/NigelMarshal-CV/main/cv.tex'
SITE = Path(__file__).resolve().parent.parent / 'public' / 'cv'

# No date and no id in the PDF, so the same source makes the same file with the same LaTeX.
LATEX = r'\pdfinfoomitdate=1 \pdftrailerid{}\input{cv}'


def stop(problem):
    sys.exit(f'Stopped, public/cv/ is as it was. {problem}')


def run(folder, *command):
    done = subprocess.run(command, cwd=folder, capture_output=True, encoding='utf-8', errors='replace')
    if done.returncode:
        stop(f'{command[0]} failed:\n{done.stdout[-300:]}{done.stderr}')
    return done.stdout


# --- How far down the page each line reaches ---


def line_depths(synctex, count):
    lowest = {}
    # "1," is the first file LaTeX opened: cv.tex. The place is in 1/65536 of a TeX point.
    for line, y in re.findall(r'^[xkg$]1,(\d+):-?\d+,(\d+)', synctex, re.M):
        lowest[int(line)] = max(lowest.get(int(line), 0), int(y) / 65536 / 72.27 * 72)
    depths, depth = [], 0
    for line in range(1, count + 1):
        if line in lowest:
            # 4 points more for what hangs below the line of text. An A4 page is 842 points high.
            depth = max(depth, (lowest[line] + 4) / 842)
        depths.append(round(min(depth, 1), 4))
    return depths


# --- The CV as HTML ---
# This knows only the commands my CV uses and stops at any other. The ones I define in cv.tex itself (\role) are read
# from there.

NO_TEXT = {'noindent', 'selectfont', 'small'}
NO_TEXT_WITH_VALUES = {'vspace': 1, 'color': 1, 'fontsize': 2}  # how many {values} follow
NEW_PARAGRAPH = {'par', 'smallskip'}
SYMBOLS = {'textperiodcentered': '·', 'textendash': '–'}
STYLES = {'bfseries': 'b', 'itshape': 'i'}  # these hold until the end of the group
CHARACTERS = {'\n': ' ', '~': ' ', "'": '’', '--': '–', '---': '—'}

TOKEN = re.compile(r'\\(?P<command>[A-Za-z]+\*?) *|\\(?P<escaped>.)|(?P<gap>\n\s*\n)|---?|.', re.S)
PARAGRAPH = '\0'


def group(tex, start, left='{', right='}'):
    """What is between the brackets that open at start, and the place after them."""
    while tex[start].isspace():
        start += 1
    depth = 0
    for i in range(start, len(tex)):
        if tex[i] in left + right and tex[i - 1] != '\\':
            depth += 1 if tex[i] == left else -1
        if depth == 0:
            break
    if tex[start] != left or depth:
        stop(f'cv/make.py expected {left}...{right} here: {tex[start:start + 60]!r}')
    return tex[start + 1:i], i + 1


def to_html(tex, macros):
    out, close, i = '', '', 0

    def value():
        nonlocal i
        inside, i = group(tex, i)
        return inside

    def read(part):
        return to_html(part, macros)

    def read_item(part):
        return read(part).replace(PARAGRAPH, ' ').strip()

    while i < len(tex):
        if tex[i] == '{':
            out += read(value())
            continue
        token = TOKEN.match(tex, i)
        i = token.end()
        command = token['command']
        if token['gap'] or command in NEW_PARAGRAPH:
            out += PARAGRAPH
        elif token['escaped']:
            if token['escaped'] not in ' &%$#_':
                stop(f'Teach cv/make.py the command {token[0]}')
            out += html.escape(token['escaped'])
        elif not command:
            out += CHARACTERS.get(token[0]) or html.escape(token[0], quote=False)
        elif command in macros:
            count, text = macros[command]
            for number in range(1, count + 1):
                text = text.replace(f'#{number}', value())
            out += read(text)
        elif command in NO_TEXT:
            pass
        elif command in NO_TEXT_WITH_VALUES:
            for _ in range(NO_TEXT_WITH_VALUES[command]):
                value()
        elif command in SYMBOLS:
            out += SYMBOLS[command]
        elif command == 'hfill':
            out += '<br>'
        elif command in STYLES:
            out += f'<{STYLES[command]}>'
            close = f'</{STYLES[command]}>' + close
        elif command == 'textbf':
            out += f'<b>{read(value())}</b>'
        elif command == 'href':
            address = re.sub(r'\\([&%#_])', r'\1', value())
            if '\\' in address:
                stop(f'cv/make.py cannot read this address: {address}')
            address = html.escape(address)
            out += f'<a href="{address}">{read(value())}</a>'
        elif command == 'section*':
            out += f'{PARAGRAPH}<h3>{read(value())}</h3>{PARAGRAPH}'
        elif command == 'begin':
            name = value()
            end = f'\\end{{{name}}}'
            inside, _, rest = tex[i:].partition(end)
            i = len(tex) - len(rest)
            if inside.startswith('['):
                inside = inside[group(inside, 0, '[', ']')[1]:]
            items = re.split(r'\\item\b', inside)[1:]
            if name == 'center':
                out += PARAGRAPH + read(inside) + PARAGRAPH
            elif name == 'itemize':
                listed = ''.join(f'<li>{read_item(item)}</li>' for item in items)
                out += f'{PARAGRAPH}<ul>{listed}</ul>{PARAGRAPH}'
            elif name == 'description':
                for item in items:
                    label, after = group(item, 0, '[', ']')
                    out += f'{PARAGRAPH}<b>{read(label)}</b> {read_item(item[after:])}{PARAGRAPH}'
            else:
                stop(f'Teach cv/make.py the environment {name}')
        else:
            stop(f'Teach cv/make.py the command \\{command}')
    return out + close


def cv_as_html(source):
    # Comments. One at the end of a paragraph leaves the empty line after it.
    source = re.sub(r'(?<!\\)%.*(?=\n[ \t]*\n)', '', source)
    source = re.sub(r'(?<!\\)%.*\n[ \t]*', '', source)
    before, body = source.split(r'\begin{document}')
    macros = {}
    for found in re.finditer(r'\\newcommand\{\\(\w+)\}(?:\[(\d)\])?', before):
        macros[found[1]] = int(found[2] or 0), group(before, found.end())[0]
    blocks = []
    for block in to_html(body.split(r'\end{document}')[0], macros).split(PARAGRAPH):
        block = re.sub(r'\s*<br>\s*', '<br>', re.sub(r'\s+', ' ', block)).strip()
        if block:
            blocks.append(block if block.startswith(('<h3>', '<ul>')) else f'<p>{block}</p>')
    return '\n'.join(blocks)


def check_same_words(text, pdf_text):
    ours = html.unescape(re.sub(r'</?(b|i|a)\b[^>]*>', '', text))
    ours = re.sub(r'<[^>]+>', ' ', ours).split()
    theirs = pdf_text.replace('•', ' ').split()
    if ours != theirs:
        first = next((i for i, (a, b) in enumerate(zip(ours, theirs)) if a != b), min(len(ours), len(theirs)))
        place = slice(max(first - 3, 0), first + 4)
        stop('The HTML and the PDF do not have the same words.\n'
             f'HTML: {" ".join(ours[place])}\nPDF:  {" ".join(theirs[place])}')


def main():
    with urlopen(ONLINE, timeout=30) as answer:
        online = answer.read()
    source = online.decode('utf-8')

    with tempfile.TemporaryDirectory() as name:
        folder = Path(name)
        (folder / 'cv.tex').write_bytes(online)
        run(folder, 'pdflatex', '-interaction=nonstopmode', '-halt-on-error', '-synctex=1', LATEX)
        pages = re.search(r'^Pages:\s+(\d+)$', run(folder, 'pdfinfo', 'cv.pdf'), re.M)[1]
        if pages != '1':
            stop(f'The PDF has {pages} pages and must have 1. Take some space out of cv.tex.')
        run(folder, 'pdftocairo', '-svg', 'cv.pdf', 'cv.svg')

        text = cv_as_html(source)
        check_same_words(text, run(folder, 'pdftotext', '-layout', 'cv.pdf', '-'))
        synctex = gzip.decompress((folder / 'cv.synctex.gz').read_bytes()).decode('utf-8', 'replace')
        data = {'source': source, 'map': line_depths(synctex, len(source.split('\n'))), 'text': text}
        (folder / 'cv-data.js').write_text(
            '// Made by cv/make.py from cv.tex.\n'
            f'window.cvData = {json.dumps(data, ensure_ascii=False, separators=(",", ":"))};\n', encoding='utf-8')

        SITE.mkdir(exist_ok=True)
        # cv.tex last: the check on GitHub looks only at that one, so it stays red when the copying breaks off.
        for file in ('cv.pdf', 'cv.svg', 'cv-data.js', 'cv.tex'):
            shutil.copyfile(folder / file, SITE / file)
    print('public/cv/ is made from the cv.tex that GitHub hands out now: 1 page, and the HTML has the same words as the PDF.')


main()
