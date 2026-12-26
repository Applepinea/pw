/**
 * What is inside the boxes (formats.js), in millimetres. size: width and height. shape: outline in the same units, round: a disc. label: where the picture
 * is printed (left, top, width, height, corner). lift: small cards come out of the case this much larger. over: drawn on
 * top, like the shape. turned: lies on its side in the box, as it is wider than that. middle: lies in the middle
 * of its case, not in the upper half.
 */
const lines = (d, more = '') => `<path fill="none" stroke="#000" stroke-opacity=".34" stroke-width="1.1" d="${d}"${more}/>`;
export const MEDIA = {
  disc: { size: [120, 120], round: true },
  mini: { size: [80, 80], round: true },
  record: { size: [300, 300], round: true },
  umd: { size: [64, 65], color: '#d5d6da', shape: 'M3 0H61Q64 0 64 3V34A32 31 0 0 1 0 34V3Q0 0 3 0Z', label: [9, 9, 46, 46, 23], lift: 1.25 },
  switch: { size: [21, 31], color: '#3b3a40', shape: 'M2 0H19Q21 0 21 2V29Q21 31 19 31H2Q0 31 0 29V2Q0 0 2 0Z', label: [2, 5, 17, 21, 1], lift: 2.3 },
  switch2: { size: [21, 31], color: '#c9101f', shape: 'M2 0H19Q21 0 21 2V29Q21 31 19 31H2Q0 31 0 29V2Q0 0 2 0Z', label: [2, 5, 17, 21, 1], lift: 2.3 },
  vita: { size: [22, 30], color: '#232228', shape: 'M2 0H17L22 5V28Q22 30 20 30H2Q0 30 0 28V2Q0 0 2 0Z', label: [2, 6, 18, 18, 1], lift: 2.2 },
  '3ds': { size: [33, 35], color: '#d7d8dc', shape: 'M2 0H31V5H33V33Q33 35 31 35H2Q0 35 0 33V2Q0 0 2 0Z', label: [3, 7, 27, 22, 1], lift: 1.8 },
  ds: { size: [33, 35], color: '#2a292e', shape: 'M2 0H31Q33 0 33 2V33Q33 35 31 35H4L0 31V2Q0 0 2 0Z', label: [3, 5, 27, 23, 1], lift: 1.8 },
  fc: { size: [108, 69], color: '#efb13c', shape: 'M3 0H105Q108 0 108 3V60H99V67Q99 69 97 69H11Q9 69 9 67V60H0V3Q0 0 3 0Z', label: [9, 7, 90, 43, 1], over: lines('M9 60H99') },
  nes: { size: [120, 134], color: '#a3a1a7', shape: 'M2 0H118Q120 0 120 2V112H113V134H7V112H0V2Q0 0 2 0Z', label: [47, 0, 57, 88, 1], over: lines('M42 0V112M109 0V112M7 112H113') + lines(Array.from({ length: 12 }, (_, i) => `M20 ${6 + i * 8.6}H42`).join('')) },
  sfc: { size: [128, 87], color: '#cbcad1', shape: 'M5 0H123Q128 0 128 5V84Q128 87 125 87H3Q0 87 0 84V5Q0 0 5 0Z', label: [12, 6, 104, 36, 3], over: lines('M0 46H128M20 46V87M108 46V87M0 8H7M0 14H7M0 20H7M128 8H121M128 14H121M128 20H121') + '<rect x="29" y="55" width="70" height="7" rx="2" fill="#000" opacity=".22"/>', turned: true },
  snes: { size: [136, 88], color: '#b8b6bd', shape: 'M22 0H114Q117 0 117 3V8H134Q136 8 136 10V86Q136 88 134 88H2Q0 88 0 86V10Q0 8 2 8H19V3Q19 0 22 0Z', label: [24, 4, 88, 46, 2], over: lines('M19 8V88M117 8V88M2 26H15M2 32H15M2 38H15M134 26H121M134 32H121M134 38H121') + '<rect x="36" y="62" width="64" height="8" rx="2" fill="#000" opacity=".2"/>' },
  n64: { size: [116, 77], color: '#8e8d92', shape: 'M0 13Q1 9 6 8Q58 -8 110 8Q115 9 116 13V71Q116 77 110 77H6Q0 77 0 71Z', label: [31, 8, 54, 61, 4], over: lines('M23 4V77M93 4V77M23 58H31M85 58H93') },
  md: { size: [108, 72], color: '#37363d', shape: 'M12 0H96Q108 0 108 14V68Q108 72 104 72H4Q0 72 0 68V14Q0 0 12 0Z', label: [17, 8, 74, 44, 3], over: `${lines('M9 5V68M99 5V68M9 58H99')}<path fill="none" stroke="#fff" stroke-opacity=".16" stroke-width="1.2" d="${Array.from({ length: 9 }, (_, i) => `M2 ${18 + i * 5}H7M101 ${18 + i * 5}H106`).join('')}M26 63V67M37 63V67M48 63V67M60 63V67M71 63V67M82 63V67"/>`, middle: true },
  vb: { size: [72, 64], color: '#77767d', shape: 'M4 0H68Q72 0 72 4V58Q72 64 66 64H6Q0 64 0 58V4Q0 0 4 0Z', label: [13, 6, 46, 38, 1], over: lines('M7 0V64M65 0V64') + '<path d="M31 52H41L36 58Z" fill="#000" opacity=".25"/>' },
  gw: { size: [112, 67], color: '#d3d5da', shape: 'M6 0H106Q112 0 112 6V61Q112 67 106 67H6Q0 67 0 61V6Q0 0 6 0Z', label: [29, 12, 54, 38, 1.5], over: '<path fill="none" stroke="#b08d3e" stroke-width="2.2" d="M6 4H106Q108 4 108 6V61Q108 63 106 63H6Q4 63 4 61V6Q4 4 6 4Z"/><g fill="#c8202f" stroke="#7d121c" stroke-width=".8"><circle cx="16" cy="49" r="5.4"/><circle cx="96" cy="49" r="5.4"/></g><g fill="#6f7178"><rect x="90" y="13" width="12" height="4" rx="2"/><rect x="90" y="21" width="12" height="4" rx="2"/><rect x="90" y="29" width="12" height="4" rx="2"/></g>' },
  gbc: { size: [57, 65], color: '#a9bccb', shape: 'M2 0H55Q57 0 57 2V63Q57 65 55 65H2Q0 65 0 63V2Q0 0 2 0Z', label: [7, 18, 43, 37, 2], over: lines('M10 4Q28.5 -1 47 4Q51 8 47 12Q28.5 17 10 12Q6 8 10 4Z') },
  gba: { size: [57, 35], color: '#45444c', shape: 'M3 0H54Q57 0 57 3V9H55V35H2V9H0V3Q0 0 3 0Z', label: [7, 9, 43, 20, 1.5], grip: [14, 2, 29, 4] },
  gb: { size: [57, 65], color: '#a9a8a3', shape: 'M2 0H48V4H57V63Q57 65 55 65H2Q0 65 0 63V2Q0 0 2 0Z', label: [7, 18, 43, 37, 2], grip: [8, 6, 34, 7] },
  tape: { size: [64, 100], color: '#e9e6dd', shape: 'M2 0H62Q64 0 64 2V98Q64 100 62 100H2Q0 100 0 98V2Q0 0 2 0Z', label: [6, 6, 40, 88, 2],
    over: '<path fill="#f7f5ef" d="M22 24H42V76H22Z"/><path fill="#2a272d" d="M25 40H39V60H25Z"/><g fill="#fff" stroke="#2a272d" stroke-width="2.4" stroke-dasharray="3 1.6"><circle cx="32" cy="31" r="5"/><circle cx="32" cy="69" r="5"/></g>' },
};
