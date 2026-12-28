// Made up for the tests, in the shape of the real file.
window.cvData = {
  source: [
    '%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%',
    '% A made-up CV',
    '%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%',
    '',
    '\\documentclass{article}',
    '\\usepackage{charter}',
    '\\newcommand{\\job}[2]{\\textbf{#1}, \\textit{#2}}',
    '',
    '\\begin{document}',
    '',
    '\\section*{Jane Doe}',
    'Paints fences.',
    '',
    '\\section*{Skills}',
    '\\begin{itemize}',
    '  \\item Brushes, ladders and paint',
    '  \\item Fences of every height',
    '\\end{itemize}',
    '',
    '\\section*{Experience}',
    '\\job{Painter}{Fence Company}',
    '',
    '\\end{document}',
  ].join('\n'),
  // For each line of the source: how far down the page it ends, 0 to 1.
  map: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0.07, 0.14, 0.21, 0.29, 0.36, 0.43, 0.5, 0.57, 0.64, 0.71, 0.79, 0.86, 0.93, 1],
  text: `
    <h3>Jane Doe</h3>
    <p>Paints fences.</p>
    <h3>Skills</h3>
    <ul><li>Brushes, ladders and paint</li><li>Fences of every height</li><li>Paint · 2 + 1 coats – 100% dry</li></ul>
    <h3>Experience</h3>
    <p><b>Painter, </b><a href="https://example.com/">Fence Company</a><br><i>Somewhere, 2020</i></p>`,
};
