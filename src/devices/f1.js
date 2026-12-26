import { createDeviceScreen } from './screen.js';
import { createMotion } from './motion.js';
import { DASH_H, DASH_W, PAGES, RADIO_RED, drawDash, voiceAt } from './f1-dash.js';
import { createLamps } from './f1-lamps.js';

/**
 * McLaren F1 steering wheel. Nothing moves by itself: the display (f1-dash.js) and the lamps (f1-lamps.js) answer
 * to the controls, which do what they do on McLaren's wheels as far as that is public.
 */

const LCD_SCALE = 3;
const PIT_SPEED = 80;
const POPUP_MS = 1800;
const MENU_MS = 4000; // the - and + buttons change the setting for as long as it is shown
const LET_GO_MS = 500;
const CHARGE_MS = 320; // one cell of the battery
const BRAKE = 56; // % at the front, before the offset of the blue wheel
const CELLS = 15;
/** Every rotary switch and thumbwheel at this number brings up a team radio message. */
const SECRET = 4;
const CLIP = 'team-radio';
const CLIP_MS = 3250;
const RADIO_FRAME_MS = 60;

const DIAL_STEP = Math.PI / 8; // the printed scale, 1 to 14; it ends there, the rest of the circle holds the label
const ROLLER_STEP = (Math.PI * 2) / 9; // numbered 1 to 9
/** Paddles, from the top: hybrid motor, gears, clutch. All are pulled towards the driver and spring back. */
const PADDLE = { kind: 'hold', reach: 0.07 };
const CLUTCH = { kind: 'hold', reach: 0.2, modulate: true, max: 1.6 };
const TOGGLE = { kind: 'spring', reach: 0.42, travel: 14 };

const YELLOW = '#f0dc6a';
const WHITE = '#e9ecee';
const GREEN = '#54cf5b';
const RED = '#f0606a';
const BLUE = '#8fb4ff';
const PURPLE = '#b997e0';
/** Rotary switches and thumbwheels: name on the display, colour of the part, where it points in the model
 * (a rotary switch with its narrow end). */
const DIALS = {
  knob_1: ['MENU', PURPLE, 9],
  knob_2: ['STRAT', WHITE, 9],
  knob_3: ['ENGINE BRAKE', WHITE, 9],
  roller_l1: ['RECHARGE', YELLOW, 2],
  roller_l2: ['HYDRAULICS', RED, 2],
  roller_l3: ['DIFF ENTRY', WHITE, 2],
  roller_r1: ['BRAKE BALANCE', BLUE, 2],
  roller_r2: ['ENGINE MAP', GREEN, 2],
  roller_r3: ['DIFF EXIT', '#f29a55', 2],
};
/** What the purple switch selects. */
const MENU = [
  'DIFF MID', 'DIFF HI SPEED', 'BRAKE MIGR', 'BRAKE SHAPE', 'TORQUE MAP', 'PEDAL MAP', 'FUEL MIX',
  'TYRE COMP', 'SHIFT LIGHTS', 'RADIO VOLUME', 'DRINK', 'DASH LIGHT', 'CLUTCH BITE', 'TYRE TEMPS',
];
const DELTAS = [['BEST LAP', '-0.05'], ['LAST LAP', '-0.23'], ['TARGET', '-0.11']];

/** @type {import('./registry.js').DeviceDef} */
export default {
  id: 'f1',
  model: 'models/f1.glb',
  enterTarget: 'screen',
  cameraPhase: [0, 1],
  setup(root, ctx) {
    const { bus, requestRender } = ctx;
    const glass = root.getObjectByName('screen_glass');
    let glassMat = null;
    if (glass?.isMesh && glass.material) {
      // Clone shared glass material so led_glass stays unaffected
      glassMat = glass.material.clone();
      glass.material = glassMat;
      glassMat.opacity *= 0.3; // the display is black when dark, not grey
    }
    const baseOpacity = glassMat?.opacity ?? 0.04;

    const state = {
      page: 0, gear: 4, rpm: 0.72, charge: 8, motor: 0.5,
      drs: false, overtake: false, limiter: false, acs: false,
      launch: 3, deltaRef: 0, marks: 0, blink: false, popup: null, radio: null, // radio: 0 to 1 while it is heard
      menu: MENU.map(() => 6),
      dials: Object.fromEntries(Object.entries(DIALS).map(([name, d]) => [name, d[2]])),
    };
    const timers = {};
    const after = (key, ms, fn) => {
      window.clearTimeout(timers[key]);
      timers[key] = window.setTimeout(fn, ms);
    };

    /** Everything the drawing needs, worked out from the state. */
    function view() {
      const { gear, rpm, dials } = state;
      let speed = gear < 1 ? 0 : Math.round(gear * 38 + rpm * 34) + (state.drs ? 12 : 0) + (state.overtake ? 8 : 0);
      if (state.limiter) speed = Math.min(PIT_SPEED, speed);
      return {
        ...state,
        speed,
        brake: BRAKE,
        brakeOffset: dials.roller_r1 * 0.5,
        delta: DELTAS[state.deltaRef][1],
        light: Math.min(1, 0.4 + state.menu[11] * 0.1),
        setup: [
          ...['knob_2', 'knob_3', 'roller_l1', 'roller_r2', 'roller_l3', 'roller_r3', 'roller_l2'].map((n) => [DIALS[n][0], dials[n], DIALS[n][1]]),
          ['BRAKE BAL', (BRAKE + dials.roller_r1 * 0.5).toFixed(1), BLUE],
          ['LAUNCH MAP', state.launch, PURPLE],
          ['CLUTCH BITE', state.menu[12], PURPLE],
        ],
      };
    }

    const screen = createDeviceScreen(root.getObjectByName('screen'), {
      w: DASH_W, h: DASH_H, bg: '#0c0f14', scale: LCD_SCALE, draw: (g) => drawDash(g, view()),
    });
    const lamps = createLamps(root);

    /** Shift lights from left to right: green, red, blue. In the pit lane every other one, taking turns. */
    function lampColors() {
      const lit = Math.round(state.rpm * 15);
      const top = Array.from({ length: 15 }, (_, i) => {
        if (state.limiter) return (i % 2 === 0) === state.blink ? '#4d8dff' : null;
        if (i >= lit) return null;
        return i < 5 ? '#2fe05a' : i < 10 ? '#ff3b3b' : '#4d7dff';
      });
      const side = (color) => [color, color, color];
      if (state.radio !== null) { // a level meter in Ferrari red, from the middle outwards
        const level = voiceAt(state.radio);
        return [...top.map((_, i) => (Math.abs(i - 7) < level * 8 ? RADIO_RED : null)), ...side(level > 0.4 ? RADIO_RED : null), ...side(level > 0.4 ? RADIO_RED : null)];
      }
      if (state.limiter) return [...top, ...side(state.blink ? '#ffffff' : null), ...side(state.blink ? null : '#ffffff')];
      return [...top, ...side(state.drs ? '#2fe05a' : null), ...side(state.overtake ? '#ffc62e' : null)];
    }

    function redraw() {
      screen.redraw();
      lamps.show(lampColors());
      requestRender();
    }

    redraw();

    /** @param {number} [ms] 0: stays until it is replaced */
    function say(title, value, { color, note, bar, ms = POPUP_MS, menu = false } = {}) {
      state.popup = { title, value: String(value), color, note, bar, menu };
      window.clearTimeout(timers.popup);
      if (ms) letGo(ms);
      redraw();
    }

    function letGo(ms = LET_GO_MS) {
      after('popup', ms, () => {
        state.popup = null;
        redraw();
      });
    }

    function shift(to) {
      if (to < -1 || to > 8 || to === state.gear) return;
      const up = to > state.gear;
      state.gear = to;
      state.popup = null;
      // All lights at the moment of the upshift, then the revs drop; they jump when shifting down.
      state.rpm = to < 1 ? 0 : up ? 1 : 0.93;
      if (to > 0) {
        after('rpm', up ? 130 : 400, () => {
          state.rpm = up ? 0.55 : 0.72;
          redraw();
        });
      } else window.clearTimeout(timers.rpm);
      redraw();
    }

    /** The hybrid motor pushes (1) or charges (-1) until the battery is empty or full. */
    function runMotor(way) {
      state.motor = way;
      after('charge', CHARGE_MS, () => {
        state.charge = Math.min(CELLS, Math.max(1, state.charge - way));
        if (state.charge > 1 && state.charge < CELLS) runMotor(way);
        else restMotor();
        redraw();
      });
    }

    function restMotor() {
      window.clearTimeout(timers.charge);
      state.motor = state.gear > 0 ? 0.5 : 0;
      state.overtake = false;
    }

    function blink(times) {
      after('blink', 220, () => {
        if (!state.limiter) return;
        state.blink = !state.blink;
        redraw();
        if (times > 0) blink(times - 1);
      });
    }

    const menuItem = () => state.dials.knob_1 - 1;
    const sayMenu = () => say(`${menuItem() + 1}  ${MENU[menuItem()]}`, state.menu[menuItem()], { color: PURPLE, note: '-   CHANGE   +', ms: MENU_MS, menu: true });

    /** The - and + buttons: change the setting on show, otherwise turn the page. */
    function plusMinus(by) {
      if (state.popup?.menu) {
        const i = menuItem();
        state.menu[i] = Math.min(12, Math.max(1, state.menu[i] + by));
        sayMenu();
        return;
      }
      state.page = (state.page + by + PAGES.length) % PAGES.length;
      say(`PAGE ${state.page + 1}/${PAGES.length}`, PAGES[state.page], { ms: 700 });
    }

    const onOff = (key, title, color) => {
      state[key] = !state[key];
      say(title, state[key] ? 'ON' : 'OFF', { color: state[key] ? color : undefined, ms: 1200 });
    };

    const press = {
      paddle_r: () => shift(state.gear + 1),
      paddle_l: () => shift(state.gear - 1 < 0 ? state.gear : state.gear - 1),
      paddle_top_l() { state.overtake = false; runMotor(-1); say('HARVEST', 'CHARGE', { color: GREEN, ms: 0 }); },
      paddle_top_r() { runMotor(1); say('BOOST', 'DEPLOY', { color: YELLOW, ms: 0 }); },
      btn_l1: () => plusMinus(-1),
      btn_r1: () => plusMinus(1),
      btn_l2() {
        state.overtake = !state.overtake && state.charge > 1;
        const on = state.overtake;
        if (on) runMotor(1);
        else restMotor();
        say('OVERTAKE', on ? 'ON' : state.charge > 1 ? 'OFF' : 'NO CHARGE', { color: on ? YELLOW : undefined, ms: 1200 });
      },
      btn_l3() { state.marks += 1; say('CONFIRMED', `MARK ${state.marks}`, { note: 'SENT TO PIT WALL' }); },
      btn_l4() { // neutral; once more for reverse
        shift(state.gear === 0 ? -1 : 0);
        restMotor();
        say('GEARBOX', state.gear < 0 ? 'REVERSE' : 'NEUTRAL', { color: GREEN, ms: 1200 });
      },
      btn_l5: () => say('RADIO', 'TALK', { note: 'CHANNEL OPEN', ms: 0 }),
      btn_r2() {
        onOff('limiter', 'PIT LIMITER', WHITE);
        if (!state.limiter) return;
        say('PIT LIMITER', PIT_SPEED, { note: 'KPH' });
        blink(12);
      },
      btn_r3: () => onOff('drs', 'DRS', RED),
      btn_r4: () => say('DRINK', 'PUMP', { color: '#9fd3ea', ms: 0 }),
      btn_r5: () => onOff('acs', 'ACS', WHITE),
    };
    const HELD = ['btn_l5', 'btn_r4', 'paddle_top_l', 'paddle_top_r'];

    const offBtn = bus.on('button:down', (detail) => {
      if (detail?.device === 'f1') press[detail.name]?.();
    });
    const offUp = bus.on('button:up', (detail) => {
      if (detail?.device !== 'f1' || !HELD.includes(detail.name)) return;
      if (detail.name.startsWith('paddle')) restMotor();
      letGo();
      redraw();
    });

    function playRadio() {
      const from = performance.now();
      bus.emit('clip:play', { name: CLIP });
      const frame = () => {
        const t = (performance.now() - from) / CLIP_MS;
        state.radio = t < 1.3 ? Math.min(1, t) : null; // stays a moment longer
        redraw();
        if (state.radio !== null) after('radio', t < 1 ? RADIO_FRAME_MS : CLIP_MS * 0.3, frame);
      };
      frame();
    }

    /** Waits a moment: a switch may only be passing the number. */
    function lookForSecret() {
      const hits = Object.values(state.dials).filter((n) => n === SECRET).length;
      const all = Object.keys(DIALS).length;
      window.clearTimeout(timers.secret);
      if (hits > all / 2) bus.emit('clip:load', { name: CLIP });
      if (hits === all && state.radio === null) after('secret', 450, playRadio);
    }

    function turned(name, n) {
      const [title, color] = DIALS[name];
      state.dials[name] = n;
      lookForSecret();
      if (name === 'knob_1') sayMenu();
      else if (name === 'roller_r1') say(title, (BRAKE + n * 0.5).toFixed(1), { color, note: `OFFSET +${(n * 0.5).toFixed(1)}` });
      else say(title, n, { color });
    }
    /** 1 to 14 with a stop at either end */
    const knob = (name) => {
      const stops = Array.from({ length: 14 }, (_, i) => (i + 1 - DIALS[name][2]) * DIAL_STEP);
      return { kind: 'turn', stops, limits: () => [stops[0], stops[13]], onStep: (i) => turned(name, i + 1) };
    };
    /** 1 to 9, round and round */
    const roller = (name) => ({
      kind: 'turn',
      step: ROLLER_STEP,
      onStep: (k) => turned(name, ((((k + DIALS[name][2] - 1) % 9) + 9) % 9) + 1),
    });
    const clutch = {
      ...CLUTCH,
      onHold: (share) => {
        say('CLUTCH', `${Math.round(share * 100)}%`, { bar: share, ms: share > 0 ? 0 : LET_GO_MS });
      },
    };
    const parts = {
      paddle_l: PADDLE, paddle_r: PADDLE, paddle_top_l: PADDLE, paddle_top_r: PADDLE,
      clutch_l: clutch, clutch_r: clutch,
      toggle_l: {
        ...TOGGLE,
        onStep(k, dir) {
          state.launch = Math.min(5, Math.max(1, state.launch - dir));
          say('LAUNCH MAP', state.launch, { color: PURPLE });
        },
      },
      toggle_r: {
        ...TOGGLE,
        onStep(k, dir) {
          state.deltaRef = (state.deltaRef - dir + DELTAS.length) % DELTAS.length;
          say('DELTA TO', DELTAS[state.deltaRef][0], { color: PURPLE });
        },
      },
    };
    for (const name of Object.keys(DIALS)) parts[name] = name.startsWith('knob') ? knob(name) : roller(name);
    const motion = createMotion({ root, device: 'f1', bus, requestRender, parts });

    return {
      screen,
      motion,
      /** What the display shows, for the page it turns into (content/f1/). Read only. */
      get dash() { return state; },
      /** The same picture as on the display, without its background */
      paintDash: (g) => drawDash(g, view()),
      setEnter(p) {
        if (glassMat) {
          const fade = Math.max(0, Math.min(1, (p - 0.6) / 0.3));
          glassMat.opacity = baseOpacity * (1 - fade);
          glass.visible = glassMat.opacity > 0.005;
        }
        requestRender();
      },
      dispose() {
        offBtn();
        offUp();
        Object.values(timers).forEach((t) => window.clearTimeout(t));
        if (state.radio !== null) bus.emit('clip:stop');
        motion.dispose();
        lamps.dispose();
        screen.dispose();
        glassMat?.dispose();
      },
    };
  },
};
