// #408: every room is a network-kit room (Firebase was removed in G3).
import {lazy} from './stale-chunks.js';

export const clientOf=async()=>(await lazy(()=>import('./nk-client.js'))).getNkClient();
export const clientFor=clientOf;
