/** Line icons on a 48 grid. Small filled squares and dots are drawn as short thick lines. */
const SHAPES = {
  chat: '<path d="M5 9h38v25H22l-9 8v-8H5z"/><path d="M14.5 21.5h3M22.5 21.5h3M30.5 21.5h3" stroke-width="3"/>',
  clamshell: '<path d="M4 4h40v18H4zM13 8.5h22v9H13zM4 26h40v18H4zM15 30h18v10H15z"/><circle cx="9.5" cy="33" r="2.2"/><path d="M37.5 33h3" stroke-width="2.6"/><path d="M8 22v4M40 22v4"/>',
  handheld: '<path d="M12 12h24a9 12 0 0 1 0 24H12a9 12 0 0 1 0-24zM14 16.5h20v13H14z"/><path d="M8.8 20.5v5M6.3 23h5M20 33h8"/><path d="M37.7 23h3" stroke-width="3"/>',
  trophy: '<path d="M14 6h20v13a10 10 0 0 1-20 0zM14 10H6v3a8 8 0 0 0 8 8M34 10h8v3a8 8 0 0 1-8 8M24 29v7M15 36h18v6H15z"/>',
  player: '<path d="M11 3h26v42H11zM15.5 8h17v12h-17z"/><circle cx="24" cy="32.5" r="7.5"/><circle cx="24" cy="32.5" r="2.5"/>',
  camera: '<path d="M16.5 21.5H11V45h26V21.5h-5.5M16 31h16v9H16z"/><circle cx="24" cy="14" r="10.5"/><circle cx="24" cy="14" r="4"/>',
  back: '<circle cx="24" cy="24" r="22"/><path d="M36 24H13M23 13.5 12.5 24 23 34.5"/>',
  down: '<circle cx="24" cy="24" r="22"/><path d="M24 12v23M13.5 25 24 35.5 34.5 25"/>',
};

export const icon = (name) => `<svg class="f1-icon" viewBox="0 0 48 48" aria-hidden="true">${SHAPES[name] || SHAPES.trophy}</svg>`;
