import './style.css';
import { LCD } from '../../devices/ipod-lcd.js';
import TEXT from './text.js';
import { creditsHtml } from './credits.js';
import { createTouch } from './touch.js';

/**
 * The iPod's page. The first screen is the enlarged LCD itself, painted by ui/screenlayer.js and operated through
 * touch.js. Below it what the site is for, and apart from that, on a screen of its own, who made the models.
 * @param {import('../../ui/page.js').PageContext} ctx
 */
export function mount(ctx) {
  const text = TEXT[ctx.lang];
  const about = document.createElement('section');
  about.className = 'ipod-about';
  about.innerHTML = `<div class="ipod-site"><h2>${text.title}</h2>${[...text.personal, ...text.about].map((p) => `<p>${p}</p>`).join('')}</div>
    <div class="ipod-credits"><h2>${text.credits}</h2><p>${text.creditsNote}</p><ul>${creditsHtml(text)}</ul></div>`;
  ctx.page.append(about);

  // The 12 px font is only sharp when one of its pixels is a whole number of the screen's.
  function sharpen() {
    const dpr = window.devicePixelRatio || 1;
    const wish = window.innerWidth >= 900 ? 2 : 1.4;
    about.style.setProperty('--px', `${Math.max(1, Math.round(wish * dpr)) / dpr}px`);
  }
  const paint = () => about.style.setProperty('--ink', (ctx.settings.get('backlight') ? LCD.on : LCD.off).ink);
  sharpen();
  paint();
  const off = ctx.bus.on('settings:change', paint);
  window.addEventListener('resize', sharpen);

  const touch = createTouch(ctx, text, (id) => ctx.toPage(id === 'site' ? about : about.querySelector('.ipod-credits')));
  return {
    dispose() {
      off();
      window.removeEventListener('resize', sharpen);
      touch.dispose();
    },
  };
}
