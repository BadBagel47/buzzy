import {buzzyRooms} from './rooms.js';

const rooms = buzzyRooms({allowedOrigins: ['https://buzzy.trythis.one', 'https://buzzy-rooms.trythis.one']});
export const Room = rooms.RoomObject;
export default {fetch: rooms.fetch};
