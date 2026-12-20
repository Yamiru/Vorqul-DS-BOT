Fonts bundled with Vorqul DS BOT
================================

NotoSans.ttf     Noto Sans            Copyright 2022 The Noto Project Authors
                 licence text: OFL-NotoSans.txt
NotoSansJP.ttf   Noto Sans JP         Copyright 2014-2021 Adobe (Reserved Font Name 'Source')
                 licence text: OFL-NotoSansJP.txt

Both are Font Software under the SIL Open Font License 1.1 (https://openfontlicense.org).
They are NOT covered by the Vorqul DS BOT licence. Keep the OFL-*.txt files next to the fonts.

Terms that matter when you pass this project on:
- The font files may not be sold on their own. They may be bundled with the software.
- Keep the copyright notice and the licence text (the OFL-*.txt files) with the fonts.
- If you modify a font, you may not use its Reserved Font Name for the modified version.
  The files here are the unmodified originals from github.com/google/fonts.

The bot loads them for the welcome, rank and profile cards (src/utils/welcomeCard.ts).
The dashboard gets the same families, plus JetBrains Mono, from the @fontsource npm packages
in node_modules, which ship their own LICENSE files.
