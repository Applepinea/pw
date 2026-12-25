import { config } from '../config.js';
import ipod from './ipod.js';
import ndsl from './ndsl.js';
import f1 from './f1.js';
import hasselblad from './hasselblad.js';

/**
 * @typedef {Object} DeviceInstance
 * @property {(p: number) => void} setEnter
 * @property {(e: PointerEvent) => void} [onPointer]
 * @property {(dt: number) => void} [update]
 * @property {() => void} dispose
 *
 * @typedef {Object} DeviceDef
 * @property {string} id
 * @property {string} model
 * @property {string} enterTarget
 * @property {[number, number]} cameraPhase
 * @property {(root: import('three').Group, ctx: any) => DeviceInstance} setup
 */

/** @type {Record<string, DeviceDef>} */
const MAP = { ipod, ndsl, f1, hasselblad };

/** @type {DeviceDef[]} */
export const devices = config.order
  .map((id) => MAP[id])
  .filter(Boolean);

/**
 * @param {string} id
 * @returns {DeviceDef | null}
 */
export function getDevice(id) {
  return MAP[id] || null;
}

/**
 * @param {string} id
 * @returns {number}
 */
export function getDeviceIndex(id) {
  return devices.findIndex((d) => d.id === id);
}
