// Coin Matsuri — shared dimensions (world units: a coin has radius 1).
export const R = 1, T = 0.3;
export const G = {
  W: 8,            // half width of the field (side walls at ±W)
  EDGE: 7,         // front edge of the lower field
  LIP: -8,         // front lip of the upper stage (its face scrapes the lower pusher's top)
  PT: 1.4,         // lower pusher top height
  P_MIN: -8, P_MAX: -4.2, P_PERIOD: 4.4,
  UY: 4.2,         // upper stage floor height
  BACK: -16.4,     // back wall: scrapes coins off the upper slate as it retracts
  UP_MIN: -15.6, UP_MAX: -10.6, UP_PERIOD: 5.2, UP_H: 2.2, // upper slate (the moving table coins drop onto)
  DROP_Z: -14.2, DROP_Y: 9.4,
  CAP: 430,
};
