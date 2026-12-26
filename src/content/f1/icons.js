/** Thin line icons on a 48 grid. Small squares and dots are drawn as short thick lines. */
const SHAPES = {
  chat: '<path d="M5 9h38v25H22l-9 8v-8H5z"/><path d="M15 21.5h2M23 21.5h2M31 21.5h2" stroke-width="2"/>',
  clamshell: '<path d="M4 4h40v18H4zM13 8.5h22v9H13zM4 26h40v18H4zM15 30h18v10H15z"/><circle cx="9.5" cy="33" r="2.2"/><path d="M38 33h2" stroke-width="2"/><path d="M8 22v4M40 22v4"/>',
  handheld: '<path d="M12 12h24a9 12 0 0 1 0 24H12a9 12 0 0 1 0-24zM14 16.5h20v13H14z"/><path d="M8.8 20.5v5M6.3 23h5M20 33h8"/><path d="M38 23h2" stroke-width="2"/>',
  trophy: '<path d="M14 6h20v13a10 10 0 0 1-20 0zM14 10H6v3a8 8 0 0 0 8 8M34 10h8v3a8 8 0 0 1-8 8M24 29v7M15 36h18v6H15z"/>',
  player: '<path d="M11 3h26v42H11zM15.5 8h17v12h-17z"/><circle cx="24" cy="32.5" r="7.5"/><circle cx="24" cy="32.5" r="2.5"/>',
  camera: '<path d="M16.5 21.5H11V45h26V21.5h-5.5M16 31h16v9H16z"/><circle cx="24" cy="14" r="10.5"/><circle cx="24" cy="14" r="4"/>',
  back: '<path d="M44 24H5M18 10 4 24l14 14"/>',
  down: '<path d="M24 4v39M10 30l14 14 14-14"/>',
  out: '<path d="M10 38 38 10M16 10h22v22"/>',
};

export const icon = (name) => `<svg class="f1-icon" viewBox="0 0 48 48" aria-hidden="true">${SHAPES[name] || SHAPES.trophy}</svg>`;
