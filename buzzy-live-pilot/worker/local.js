// Local tests only (wrangler dev with wrangler.local.jsonc): any page on this machine may connect.
import {buzzyRooms} from './rooms.js';

// The test suite makes many rooms a minute from one address; the per-visitor limit stays on in the deployed Worker.
const rooms = buzzyRooms({allowedOrigins: '*', limits: null});
export const Room = rooms.RoomObject;
export default {fetch: rooms.fetch};
