/** Ball and paddle against a wall of bricks. All sizes in LCD pixels. */
const [LEFT, RIGHT, TOP, BOTTOM] = [5, 155, 20, 127]; // inside of the field
const PADDLE = { w: 26, h: 4, y: 116 };
const BALL = 3;
const GRID = { cols: 10, rows: 5, x: 6, y: 27, w: 13, h: 5, dx: 15, dy: 7 };
const SPEED = { start: 72, level: 10, hit: 0.5, max: 150 }; // pixels per second
const WAIT = 2; // seconds until the ball leaves by itself, so a game nobody plays comes to an end
/** One wall after another */
const WALLS = [() => true, (c, r) => (c + r) % 2 === 0, (c, r) => (c + (r > 1)) % 3 > 0, (c, r) => c >= r && c < 10 - r];

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export function createBrick() {
  let [x, hold, level, lives, speed, wait] = [80, 0, 0, 3, 0, 0];
  const ball = { x: 0, y: 0, dx: 0, dy: 0 };
  /** @type {boolean[]} */
  let bricks = [];
  let shown = '';

  const place = (v) => { x = clamp(v, LEFT + PADDLE.w / 2, RIGHT - PADDLE.w / 2); };

  function build() {
    const wall = WALLS[level % WALLS.length];
    bricks = Array.from({ length: GRID.cols * GRID.rows }, (_, i) => wall(i % GRID.cols, Math.floor(i / GRID.cols)));
    speed = Math.min(SPEED.max, SPEED.start + level * SPEED.level);
    wait = WAIT;
  }

  function aim(angle) {
    ball.dx = Math.sin(angle);
    ball.dy = -Math.cos(angle);
  }

  function serve() {
    if (!wait) return;
    wait = 0;
    aim((Math.random() < 0.5 ? -1 : 1) * (0.35 + Math.random() * 0.3));
  }

  /** Takes a brick out if the ball is in one. */
  function hit() {
    for (const [px, py] of [[0, 0], [BALL - 0.01, 0], [0, BALL - 0.01], [BALL - 0.01, BALL - 0.01]]) {
      const [bx, by] = [ball.x + px - GRID.x, ball.y + py - GRID.y];
      const [c, r] = [Math.floor(bx / GRID.dx), Math.floor(by / GRID.dy)];
      const i = r * GRID.cols + c;
      if (c < 0 || r < 0 || c >= GRID.cols || r >= GRID.rows || !bricks[i]) continue;
      if (bx - c * GRID.dx >= GRID.w || by - r * GRID.dy >= GRID.h) continue;
      bricks[i] = false;
      game.score += 10;
      speed = Math.min(SPEED.max, speed + SPEED.hit);
      return true;
    }
    return false;
  }

  /** At most one pixel further, so nothing is jumped over. */
  function advance(d) {
    ball.x += ball.dx * d;
    if (ball.x < LEFT || ball.x > RIGHT - BALL) {
      ball.dx = ball.x < LEFT ? Math.abs(ball.dx) : -Math.abs(ball.dx);
      ball.x = clamp(ball.x, LEFT, RIGHT - BALL);
    } else if (hit()) ball.dx = -ball.dx;

    ball.y += ball.dy * d;
    if (ball.y < TOP) {
      ball.y = TOP;
      ball.dy = Math.abs(ball.dy);
    } else if (hit()) ball.dy = -ball.dy;

    const deep = ball.y + BALL - PADDLE.y;
    const off = (ball.x + BALL / 2 - x) / (PADDLE.w / 2 + BALL / 2); // -1 to 1 along the paddle
    if (ball.dy > 0 && deep >= 0 && deep < PADDLE.h && Math.abs(off) <= 1) {
      ball.y = PADDLE.y - BALL;
      aim(off * 1.05);
    }
    if (ball.y > BOTTOM) {
      lives -= 1;
      wait = WAIT;
      game.over = lives === 0;
    } else if (!bricks.includes(true)) {
      level += 1;
      build();
    }
  }

  const game = {
    loops: true,
    score: 0,
    over: false,
    ball,
    get x() { return x; },
    reset() {
      [x, hold, level, lives] = [80, 0, 0, 3];
      game.score = 0;
      game.over = false;
      build();
    },
    /** @returns {boolean} whether the picture has changed */
    step(dt) {
      if (hold) place(x + hold * 150 * dt);
      if (wait) {
        wait -= dt;
        if (wait <= 0) {
          wait = 1;
          serve();
        }
      } else for (let left = speed * dt; left > 0 && !wait; left -= 1) advance(Math.min(1, left));
      if (wait) {
        ball.x = x - BALL / 2;
        ball.y = PADDLE.y - BALL - 1;
      }
      const now = [x - PADDLE.w / 2, ball.x, ball.y, game.score, lives].map(Math.round).join();
      const changed = now !== shown;
      shown = now;
      return changed;
    },
    release() { hold = 0; },
    spin(rad) { place(x + rad * 25); }, // the whole way in about three quarters of a turn
    press(name, down) {
      if (name === 'select') down && serve();
      else hold = down ? (name === 'next' ? 1 : -1) : 0;
    },
    key(code, down) {
      if (code === 'Space' || code === 'ArrowUp') down && serve();
      else if (code === 'ArrowLeft' || code === 'ArrowRight') {
        const way = code === 'ArrowLeft' ? -1 : 1;
        if (down) hold = way;
        else if (hold === way) hold = 0;
      }
    },
    point(type, px, py, tap) {
      if (type !== 'cancel') place(px);
      if (tap) serve();
    },
    draw(pen, playing) {
      pen.bar(String(game.score), playing, true);
      for (let i = 1; i < lives; i += 1) pen.fill(129 - i * 5, 8, BALL, BALL); // balls left
      pen.fill(LEFT - 1, TOP - 1, 1, BOTTOM - TOP + 1);
      pen.fill(RIGHT, TOP - 1, 1, BOTTOM - TOP + 1);
      bricks.forEach((there, i) => {
        if (there) pen.fill(GRID.x + (i % GRID.cols) * GRID.dx, GRID.y + Math.floor(i / GRID.cols) * GRID.dy, GRID.w, GRID.h);
      });
      const px = Math.round(x - PADDLE.w / 2);
      pen.fill(px + 1, PADDLE.y, PADDLE.w - 2, PADDLE.h);
      pen.fill(px, PADDLE.y + 1, PADDLE.w, PADDLE.h - 2);
      if (!game.over) pen.fill(Math.round(ball.x), Math.min(BOTTOM - BALL, Math.round(ball.y)), BALL, BALL);
    },
  };
  return game;
}
