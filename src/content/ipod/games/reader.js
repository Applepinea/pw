import { creditsLines } from '../credits.js';
import TEXT from '../text.js';

/** A text on the LCD: about the site, or who made the models. The wheel scrolls it. */
const LINES = 7;
const [X, Y, PITCH, WIDTH] = [9, 32, 15, 138];

/** Break into lines. Chinese breaks anywhere, but no line begins with a comma. */
function wrap(str, width) {
  const lines = [''];
  for (const part of str.match(/（?(?:[\w.,'’()/-]+|.)[，。、：；！？）]*\s*/gu)) {
    if (width((lines.at(-1) + part).trimEnd()) > WIDTH) lines.push('');
    lines[lines.length - 1] += part;
  }
  return lines.map((line) => line.trimEnd());
}

/** @param {'site' | 'credits'} id @param {{ changed: () => void, lang: () => 'zh' | 'en', title: () => string }} ctx */
export function createReader(id, { changed, lang, title }) {
  /** Paragraphs; a model's three lines belong together */
  const parts = (text) => (id === 'site' ? [...text.personal, ...text.about] : creditsLines(text));
  const apart = (i) => i > 0 && (id === 'site' || i % 3 === 1);
  let at = 0;
  let end = 0;
  let lines = [];
  let written = '';

  function turn(dir) {
    const to = Math.min(end, Math.max(0, at + dir));
    if (to === at) return false;
    at = to;
    changed();
    return true;
  }

  return {
    get lines() { return lines; },
    /** For screen readers */
    words: (text) => parts(text).join(' '),
    get at() { return at; },
    turn,
    press(name, down) {
      if (down && name !== 'play') turn(name === 'prev' ? 1 - LINES : LINES - 1);
    },
    key(code, down) {
      return down && (code === 'ArrowDown' || code === 'ArrowUp') && turn(code === 'ArrowDown' ? 1 : -1);
    },
    draw(pen) {
      if (written !== lang()) {
        lines = parts(TEXT[lang()]).flatMap((p, i) => (apart(i) ? ['', ...wrap(p, pen.width)] : wrap(p, pen.width)));
        end = Math.max(0, lines.length - LINES);
        [written, at] = [lang(), 0];
      }
      pen.bar(title(), false, true);
      lines.slice(at, at + LINES).forEach((line, i) => pen.text(line, X, Y + i * PITCH));
      if (!end) return;
      const h = Math.round((104 * LINES) / lines.length);
      pen.frame(151, 22, 5, 104);
      pen.fill(152, 22 + Math.round(((104 - h) * at) / end), 3, h);
    },
    close() {},
  };
}
