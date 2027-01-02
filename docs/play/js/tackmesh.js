// Hästens utrustning som siffror, och mått att falla tillbaka på om en modell inte går att mäta. Formerna byggs i utrustning.js.
import { clamp, lerp } from './util.js?v=1798900176';

// Hästens mått runt bålen: avståndet från bålens mitt (y = 1,3) ut till pälsen. En rad per decimeter från z = −0,8 till 0,6, och ett tal var 15:e grad från ryggen till magen.
const RZ0 = -0.8, RAD = [[250, 246, 253, 262, 262, 248, 238, 242, 262, 296, 310, 300, 300], [305, 303, 305, 311, 299, 276, 266, 278, 322, 400, 420, 420, 400], [354, 351, 351, 352, 322, 299, 302, 325, 380, 440, 450, 440, 400], [375, 368, 371, 368, 331, 309, 308, 325, 381, 430, 440, 370, 316],
  [375, 365, 362, 347, 312, 287, 277, 287, 326, 380, 390, 330, 320], [370, 358, 343, 320, 290, 264, 252, 254, 276, 300, 290, 290, 309], [366, 355, 334, 313, 291, 269, 254, 252, 266, 280, 270, 270, 280], [362, 351, 329, 311, 296, 283, 276, 275, 286, 296, 299, 298, 300], [358, 347, 324, 306, 296, 288, 285, 292, 314, 338, 349, 354, 352],
  [362, 347, 320, 297, 283, 276, 277, 288, 321, 370, 390, 392, 388], [388, 361, 325, 293, 274, 262, 259, 272, 310, 372, 404, 410, 408], [433, 399, 351, 301, 271, 257, 251, 257, 290, 353, 401, 412, 417], [462, 429, 381, 322, 280, 262, 255, 267, 307, 371, 430, 401, 398], [517, 440, 377, 327, 287, 263, 261, 280, 330, 400, 440, 393, 373], [640, 463, 351, 309, 280, 257, 248, 262, 318, 400, 430, 389, 340]];
export function bodyR(z, th) { const a = Math.min(12, (Math.abs(th) * 12) / Math.PI), f = clamp((z - RZ0) / 0.1, 0, 13.999), i = Math.floor(f), j = Math.min(11, Math.floor(a)), u = f - i, v = a - j; return lerp(lerp(RAD[i][j], RAD[i + 1][j], u), lerp(RAD[i][j + 1], RAD[i + 1][j + 1], u), v) / 1000; }
// Vad hästen har på sig, som en siffra: varje del är en bit, så att det är litet att spara och skicka.
export const TK = { pad: 1, saddle: 2, bridle: 4, rug: 8, wraps: 16, girth: 32, ALL: 55 };
