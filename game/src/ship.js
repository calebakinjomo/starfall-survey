// The survey ship: thrust, drift and fuel.
//
// The ship steers like a small craft in vacuum — rotate, then burn. A burn
// costs fuel, coasting costs nothing, and there is no brake except a gentle
// drag and a counter-burn. Running dry does not end the flight at once: the
// ship drifts on, and only a dead stop with empty tanks strands it.

export const SHIP = {
  thrustAccel: 320,
  turnRate: 3.4,
  drag: 0.12,
  maxSpeed: 470,
  burnPerSecond: 7,
  startFuel: 100,
};

/** A fresh ship beside the waystation, nose pointed at the open system. */
export function createShip(x, y) {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    angle: -0.6,
    fuel: SHIP.startFuel,
    thrusting: false,
    distance: 0,
  };
}

/**
 * Step the ship one frame.
 * keys: { left, right, thrust } — booleans from the keyboard.
 * Returns nothing; mutates the ship in place.
 */
export function stepShip(ship, keys, dt) {
  if (keys.left) ship.angle -= SHIP.turnRate * dt;
  if (keys.right) ship.angle += SHIP.turnRate * dt;

  ship.thrusting = false;
  if (keys.thrust && ship.fuel > 0) {
    ship.thrusting = true;
    ship.vx += Math.cos(ship.angle) * SHIP.thrustAccel * dt;
    ship.vy += Math.sin(ship.angle) * SHIP.thrustAccel * dt;
    ship.fuel = Math.max(0, ship.fuel - SHIP.burnPerSecond * dt);
  }

  // Gentle drag keeps the top speed honest without killing the drift feel.
  const dragFactor = Math.max(0, 1 - SHIP.drag * dt);
  ship.vx *= dragFactor;
  ship.vy *= dragFactor;

  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }

  const nx = ship.x + ship.vx * dt;
  const ny = ship.y + ship.vy * dt;
  ship.distance += Math.hypot(nx - ship.x, ny - ship.y);

  // Soft world edge: bounce back in, don't trap the ship on a wall.
  ship.x = nx;
  ship.y = ny;
  const { halfWidth, halfHeight } = { halfWidth: 2100, halfHeight: 1500 };
  if (ship.x < -halfWidth) { ship.x = -halfWidth; ship.vx = Math.abs(ship.vx) * 0.6; }
  if (ship.x > halfWidth) { ship.x = halfWidth; ship.vx = -Math.abs(ship.vx) * 0.6; }
  if (ship.y < -halfHeight) { ship.y = -halfHeight; ship.vy = Math.abs(ship.vy) * 0.6; }
  if (ship.y > halfHeight) { ship.y = halfHeight; ship.vy = -Math.abs(ship.vy) * 0.6; }
}

/** Current speed in world units per second. */
export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}
