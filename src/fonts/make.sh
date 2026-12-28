#!/bin/sh
# Cuts the letters of this site out of the two whole fonts. card.css puts the small files into the page.
# --glyph-names: without the names of the letters a Mac draws them a little differently.
# --obfuscate-names: the licence of Reenie Beanie keeps that name for the whole font, so the cut one does not carry it.
# For new letters: pip install fonttools brotli, add the letters here, then sh src/fonts/make.sh
cd "$(dirname "$0")" || exit 1
pyftsubset ../../public/fonts/bricolage.woff2 --flavor=woff2 --output-file=bricolage-part.woff2 --glyph-names --layout-features=kern,ccmp,locl \
  --text=" ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!&'(),-./:;?@{}%+·–−•’“”…"
pyftsubset ../../public/fonts/reenie-beanie.woff2 --flavor=woff2 --output-file=reenie-beanie-part.woff2 --glyph-names --obfuscate-names \
  --text=" !().?@GHILabcdeghiklmnoprstuvwy"
