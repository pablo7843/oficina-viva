// Por dónde anda el personaje. Solo cuentas, sin dibujar: se comprueba con tests/actor.check.mjs.

/** Hueco que ocupa cada mueble en el suelo: [x, y, ancho, fondo]. */
export const FOOT = {
  plant: [5, 5, 9, 9], desk: [38, 2, 42, 15], books: [88, 1, 20, 8],
  bed: [2, 20, 20, 37], lamp: [5, 59, 5, 5], coffee: [2, 67, 13, 26], cat: [90, 68, 14, 14], prop: [18, 4, 17, 16], calendar: [0, 73, 1, 13], board: [93, 44, 17, 3],
  arcade: [98, 22, 11, 10], beanbag: [58, 84, 11, 10], aquarium: [32, 86, 16, 8], // se desbloquean con puntos
};
/** `at`: dónde se planta. `seat`: dónde se sienta o se tumba. `look`: hacia dónde mira al llegar. */
export const SPOTS = {
  desk: { at: [57, 41], seat: [59, 24], look: [0, -1] },
  bed: { at: [28, 40], seat: [12, 40], look: [1, 0] },
  coffee: { at: [23, 80], look: [-1, 0] },
  books: { at: [97, 17], look: [0, -1] },
  cat: { at: [82, 75], look: [1, 0] },
  board: { at: [89, 52], look: [0, -1] },
};
const WANDER = ['coffee', 'books', 'cat', 'board'];

export class Actor {
  constructor(random = Math.random) {
    this.random = random; this.spot = 'desk'; this.path = []; [this.x, this.y] = SPOTS.desk.seat;
    this.seated = this.seat = true; this.dock = 'desk'; this.look = SPOTS.desk.look; this.wait = 6; this.mug = false;
  }
  get moving() { return this.path.length > 0; }
  /** Está en `spot`, ya colocado. */
  is(spot) { return !this.moving && this.spot === spot; }

  /** Ir a un sitio; con `sit`, a sentarse si allí se puede. */
  go(spot, sit = true) {
    const to = SPOTS[spot], seat = sit && !!to.seat;
    if (this.spot === spot && this.seat === seat) return;
    // `dock` es el asiento que ocupa, o en el que se está sentando: se sale por delante, no a través de él.
    const path = this.dock ? [SPOTS[this.dock].at] : [];
    if (this.dock !== spot) path.push(to.at);
    if (seat) path.push(to.seat);
    Object.assign(this, { path, spot, seat });
  }

  update(dt, mood) {
    if (mood === 'working' || mood === 'commit') this.go('desk');
    else if (mood === 'asleep') this.go('bed');
    else if (mood === 'passed' || mood === 'failed') { if (this.seated && !this.moving) this.go(this.spot, false); }
    else if (!this.moving && (this.wait -= dt) <= 0) {
      // Descansar es estar en la cama; de vez en cuando se da una vuelta y vuelve.
      this.visit(this.spot === 'bed' ? WANDER[Math.floor(this.random() * WANDER.length)] : 'bed');
    }
    let left = dt * (mood === 'working' || mood === 'commit' ? 75 : 32);
    while (this.path.length && left > 0) {
      const [tx, ty] = this.path[0], dx = tx - this.x, dy = ty - this.y, far = Math.hypot(dx, dy);
      if (far > left) { this.x += dx / far * left; this.y += dy / far * left; this.look = [dx, dy]; this.seated = false; break; }
      [this.x, this.y] = this.path.shift(); left -= far; this.seated = false;
      this.dock = this.seat && this.path.length < 2 ? this.spot : undefined;
      if (!this.path.length) { this.seated = this.seat; this.look = SPOTS[this.spot].look; if (this.spot === 'coffee') this.mug = true; }
    }
  }
  /** Paseo de descanso: se queda un rato al llegar. */
  visit(spot) { this.go(spot); this.wait = (spot === 'bed' ? 25 : 5) + this.random() * 10; if (spot === 'bed') this.mug = false; }
}
