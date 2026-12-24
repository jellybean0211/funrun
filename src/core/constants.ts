/** Gameplay constants. 1 unit = 1 m. x = along the track, y = up, z = toward the camera. */
export const TICK = 1 / 60;
export const RACERS = 4;

export const RUN_SPEED = 11;          // auto-run cruise speed
export const GROUND_ACCEL = 34;       // toward cruise speed when below it
export const AIR_ACCEL = 24;
export const OVERSPEED_DECAY = 9;     // units/s^2 lost when above target speed
export const GRAVITY = 48;
export const FALL_GRAVITY = 62;       // while vy < 0: snappier landings
export const LOW_JUMP_GRAVITY = 96;   // rising with the jump button released (variable height)
export const MAX_FALL = 26;
export const JUMP_VY = 17.5;          // full jump ≈ 3.2 high, ≈ 7.5 long at cruise
export const COYOTE = 0.09;           // s
export const JUMP_BUFFER = 0.13;      // s
export const WALL_SLIDE_FALL = 5;     // max fall speed while pressed on a wall
export const WALL_JUMP_VX = -7;       // kicks back, then auto-run steers forward again
export const WALL_JUMP_VY = 17;       // repeated wall jumps on ONE wall always climb it (never a softlock)
export const DIVE_VY = -24;           // Down in the air: fast-fall
export const SLIDE_MIN_TIME = 0.35;
export const SLIDE_BOOST = 1.12;      // speed factor at slide start, decays to 0.9 after ~0.7 s on flat ground
export const DOWNHILL_BONUS = 0.45;   // extra speed fraction × |slope| downhill (doubled when sliding)
export const UPHILL_DRAG = 0.22;
export const MAX_SLOPE = 1.0;         // dy/dx walkable (45°)

/** Racer hitbox: x is the centre, y is the feet. */
export const BOX_W = 0.9;
export const BOX_H = 1.45;
export const SLIDE_H = 0.72;

export const BOOST_SPEED = 19;        // boost pad and zoomies target speed
export const PAD_TIME = 0.75;
export const ZOOMIES_TIME = 1.6;
export const COIN_SPEED = 0.012;      // +1.2 % cruise speed per fish, max 10 fish
export const MAX_COINS = 10;
export const HIT_TIME = 1.0;          // tumble
export const DEAD_TIME = 0.9;         // poof → respawn at the last safe ground
export const INVULN_TIME = 1.6;
export const SHRINK_TIME = 3.5;       // storm cloud: small and 75 % speed
export const STAR_TIME = 5.5;
export const BUBBLE_TIME = 9;
export const ROULETTE_TIME = 1.1;     // box → item usable
export const BOX_RESPAWN = 2.2;
export const COIN_RESPAWN = 6;
export const COUNTDOWN = 3;           // s, "3 2 1 GO"

/** Purely visual depth lanes so that 4 cats never intersect; index = racer slot. */
export const LANE_Z = [0.95, 0.25, -0.45, -1.15];
/** The playable strip is this deep. Terrain meshes span at least z ∈ [TRACK_BACK, TRACK_FRONT]. */
export const TRACK_FRONT = 2.2;
export const TRACK_BACK = -2.6;
