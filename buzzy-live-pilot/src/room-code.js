// Room code and session constants shared by the start page, the bridge, the viewer and the room client (#442, #408).
export const ROOM_CODE_LENGTH=6;
export const ROOM_CODE_PATTERN=/^[A-HJ-NP-Z2-9]{6}$/;
export const isRoomCode=code=>ROOM_CODE_PATTERN.test(String(code||''));
// sessionStorage key for "the room this tab is in" ({code, role, name}); read after a reload.
export const SESSION_KEY='buzzy-spark-ui-session';
// The trial's saved choice of room server (#408). No longer used: the start page removes it (#461).
export const BACKEND_KEY='buzzy-room-server';
