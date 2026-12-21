// Every gameplay number lives here so it can be tweaked from a phone (GitHub's web editor works fine on this one file).
// Distances are metres, speeds m/s, times seconds. Damage numbers are at hero level 1; levels and skills scale them up.
export const T = {
  player: { landSpeed: 13, // superhero landing: falling faster than this (m/s, about a 9 m drop) when you hit the ground
    gravity: 15, maxHp: 100, maxEnergy: 100, walk: 4.2, sprint: 1.7, jump: 6.5, airControl: 5, regenDelay: 6, regenPct: 0.03, radius: 0.3, terminalSpeed: 70 },
  // Hand movement (Gorilla style). pushMul: launch strength when you let go. maxLaunch: m/s cap. glueSpeed: above this your hands skim
  // surfaces instead of catching. maxShift: most the hands can move the body in one frame. Heroes override some of these.
  // Hand movement = Gorilla Tag's (GorillaLocomotion Player.cs, MIT, Another Axiom). radius = minimumRaycastDistance, slide = defaultSlideFactor,
  // slideOne = the single-hand slide, maxArm = maxArmLength, unstick = unStickDistance, hist = velocityHistorySize, velLimit = velocityLimit,
  // jumpMul / maxJump = jumpMultiplier / maxJumpSpeed as Gorilla Tag ships them (1.1 and 6.5; a tagger gets 1.3 and 8.5). Heroes override
  // jumpMul, maxJump and cling (grip to hang on walls) in their own data. skim: hands don't catch while a power carries you fast.
  loco: { boost: 1.08, // 0.24: every form moves 8% faster on its hands and on the stick (applied once, in player.setLoco; flight, swinging and dashes are their own speeds and are not touched)
    hands: true, radius: 0.05, precision: 0.995, slide: 0.03, slideOne: 0.001, maxArm: 1.5, unstick: 1, hist: 8, velLimit: 0.3, jumpMul: 1.1, maxJump: 6.5, gravity: 9.81, friction: 0.6, bounce: 0, cling: false, skim: true,
    // bars (not in Gorilla Tag): grab reach from the bar, shortest arm, extra speed when you let go mid-swing, rowing strength, swing damping
    hookR: 0.15, hookMin: 0.22, barFling: 1.1, sweep: 5, hangDrag: 0.06 },
  melee: { minSpeed: 2.0, base: 9, perSpeed: 3.2, cooldown: 0.28, radius: 0.13, maxDamage: 70, hardSpeed: 4.5 }, // hardSpeed: a full-arm punch (m/s), which lands with a jolt and a split-second freeze
  xp: { base: 60, exp: 1.5, levelCap: 30, hpPerLevel: 0.08, dmgPerLevel: 0.07 },
  threadrunner: {
    range: 95, assistCone: 16, reelSpeed: 13, minLen: 4, pump: 7, maxSpeed: 50, releaseBoost: 1.07,
    rapidRate: 3, rapidDamage: 9, rapidCost: 1.2, rapidCone: 9, rapidRange: 48, rapidSpeed: 70,
    snareCost: 28, snareCooldown: 7, snareRadius: 4.8, snareStun: 3.5, snareSpeed: 46,
    yankCost: 16, yankCooldown: 5, yankRange: 55, yankDamage: 30, yankStun: 1.8,
    kickCost: 20, kickCooldown: 3.5, kickRange: 55, kickSpeed: 42, kickDamage: 55,
    pullSpeed: 26, throwDamage: 40, ultRadius: 36, ultDamage: 70, ultTime: 4.5, ultWebs: 10,
    // Webrunner kit: web marks, the combo charge and zip, Web Slam
    markMax: 3, markTime: 8, chargeHit: 12, chargeSwing: 5, zipRange: 40, zipSpeed: 34, zipBase: 30, markDmg: 28, chainR: 6, comboWindow: 2.5,
    slamDmg: 70, slamR: 4, slamMax: 5, slamBoss: 3, slamRange: 45, slamTime: 9, liftH: 4.5, slamSwing: 2.3,
    yank: 9, senseRange: 16, senseTime: 0.75,
    // 0.20 (the player's master update): each web mark slows a little more; zips in a row hit harder; Spider's Domain
    slowBase: 0.05, slowPer: 0.15, chainMax: 4, chainK: 0.25, domainR: 16, domainTime: 8, domainStun: 4, domainDmg: 25, domainZip: 2, domainWebs: 16,
  },
  aetherion: {
    // Dual Energy Cannons: each trigger fires its own hand (hold to keep firing)
    // 0.27: both grips while hovering = fly where you look. 0.27.3: twice as fast (34 m/s), quicker to answer, a smooth glide down to a hover when you
    // let go (flyBrake), the thumbsticks steer as well (left: forward, back and sideways; right, up and down: climb and descend), and flying has its own fuel rate
    flySpeed: 34, flyAccel: 3.2, flyBrake: 2.2, flyCost: 13, stickDead: 0.15, flyTurn: 9,
    airRate: 1.3, airDamage: 1.15, dashFwd: 17, dashUp: 3, landR: 4, landDmg: 28, landMin: 2.5, // 0.20: in the air the cannons fire 30% faster and each bolt hits 15% harder; a boost in the air goes forward; landing after a flight makes a small shockwave
    boltSpeed: 78, boltDamage: 13, fireRate: 5.5, boltRange: 90, aimSnap: 3.5, // aimSnap: degrees off the crosshair a shot still bends onto an enemy (aim assist)
    sightDist: 2.6, sightSize: 0.52, // each hand's crosshair floats this far in front of its palm, this wide (metres)
    // Aerial Boost: hold Grip + Trigger on a hand; launches when the charge fills
    boostCharge: 0.4, boostUp: 12.5, boostFwd: 4.5, boostCost: 22, boostCooldown: 0.8, thrustTime: 0.28,
    // Hover: hold Grip in the air after a boost; drains energy; refills on the ground, or after a pause in the air
    hoverCost: 9, hoverDrag: 0.7, regenDelay: 1.2, groundRegen: 90, airRegen: 24, hoverRestart: 25,
    // Cosmic Missile Barrage: hands together (within ultTogether metres), hold both grips + both triggers until the big crosshair turns red, then push both hands forward
    ultTogether: 0.42, ultCharge: 1.1, pushDist: 0.18, ultTime: 3.2, ultRate: 0.075, missileDamage: 30, missileRadius: 4, missileSpeed: 40, lockCone: 32, lockRange: 110, maxLocks: 6,
  },
  redline: {
    // where a hand counts as "beside the ear" (metres from the middle of the head: near, out to the side, not out in front, not far above or below)
    earDist: 0.46, earSide: 0.1, earFront: 0.2, earUp: 0.3,
    // where a hand counts as "at the plate on your face" for the ultimate: near, out in front, not far to the side
    faceDist: 0.4, faceFront: 0.1, faceSide: 0.17, faceUp: 0.24,
    // What each part of his display stands for (0.16.1, the player's rule). Half-angles in degrees from the middle of your view; the display is drawn from these same numbers.
    //   the small ring and the dash either side of it: where an Energy Burst will find a target
    //   the six-sided box: everything inside it is burned by the Continuous Beam
    //   the frame round the whole view: everything inside it (so everything you can see) is burned by Unleashed
    ringDeg: 2.3, dashAz: 10.9, dashEl: 1.3, boxAz: 14.8, boxEl: 5.9, fovAz: 44, fovEl: 38,
    frameEl: 31, // how tall the frame is drawn (0.16.2: a little shorter than the view, so the compass and the health bar are easy to see). Unleashed still burns the whole view (fovEl)
    // Energy Burst: one per trigger pull
    burstDamage: 24, burstGap: 0.16, burstSpeed: 150, burstRange: 110, assistDeg: 1.5, // 0.19: faster (was 130), and it flies where you look: a near miss is bent by at most assistDeg, never locked on
    // Continuous Beam: trigger + grip with a hand at the ear. Uses the heat meter (the hero's energy)
    beamDps: 64, beamTick: 0.1, beamRange: 85, beamWidth: 0.17, beamCost: 25, beamMin: 14, regenGround: 30, regenAir: 16, regenDelay: 0.6,
    // in the air the beam pushes you the other way
    jetAccel: 34, jetGravity: 0.45, jetMax: 26,
    // Unleashed: pull the plate off (the hand must travel pullDist away from where it took hold)
    pullDist: 0.16, groundPush: 11, groundPushMax: 3.4, ultFrom: 0.7, ultRamp: 0.33, ultRampMax: 2, ultKnock: 7, ultTime: 6, ultDps: 210, ultWidth: 2.6, ultNear: 1.8, ultRange: 150, ultGravity: 0.3,
  },
  enemy: {
    hpMul: 1.65, bossHpMul: 1.3, // 0.19: enemies last longer (asked for: 'more durable, not damage sponges'). Players' damage is unchanged
    drone: { hp: 38, speed: 9, fire: 2.1, boltSpeed: 26, damage: 9, xp: 14, credits: 10, radius: 0.55 },
    thug: { hp: 70, speed: 3.6, fire: 1.7, boltSpeed: 38, damage: 7, xp: 20, credits: 14, radius: 0.5 },
    brute: { hp: 260, speed: 6.2, slam: 3.2, damage: 22, xp: 55, credits: 40, radius: 0.9 },
    // 0.27: two new demons. Ramhorn: a heavy that lowers its head, charges in a straight line and throws you back. Hexer: a caster that keeps its distance,
    // blinks away when you get close and sends one slow hex orb that follows you and bursts.
    ram: { hp: 340, speed: 3.6, charge: 17, chargeRange: 18, windup: 0.85, chargeTime: 1.5, damage: 24, knock: 2.3, xp: 60, credits: 44, radius: 0.95 },
    hexer: { hp: 52, speed: 5.4, near: 17, far: 30, blinkAt: 8, blinkCd: 5, cast: 1.1, fire: 3.4, boltSpeed: 14, damage: 15, xp: 26, credits: 18, radius: 0.5 },
    // 0.27.4: the Shuffler, an easy first demon: slow, on foot, little health, one slow head-butt it warns you about. Nothing else
    grub: { hp: 30, speed: 2.2, damage: 6, windup: 0.8, reach: 2.3, xp: 8, credits: 6, radius: 0.42 },
    // 0.27.4: every demon has more than one attack now (which one it picks depends on how far you are, and it does not repeat itself):
    //   Gloomwing: a bolt (middle range), a fan of three (far), a dive at you (near). Imp: its burst, a clawing swipe (close), a lobbed fire bomb (far or out of sight).
    //   Brute: slam, rock, and a three-rock barrage once it is hurt. Ramhorn: its charge and a stomp when you stand beside it. Hexer: its orb and a rune that erupts under you.
    moves: { diveRange: 16, diveSpeed: 26, diveTime: 0.9, diveWarn: 0.7, diveDmg: 13, fanRange: 30, swipeRange: 2.8, swipeWarn: 0.4, swipeDmg: 9, swipeCd: 2.6, lobRange: 26, lobCd: 5, lobDmg: 12, lobR: 2.8,
      barrageCd: 7, stompRange: 4.6, stompWarn: 0.65, stompDmg: 15, stompR: 5.2, stompCd: 4, runeWarn: 1.2, runeR: 3.2, runeDmg: 16 },
    titan: { hp: 5000, xp: 1400, credits: 1500 },
    wreck: { hp: 1, xp: 0, credits: 0, radius: 0.6 },
    civ: { hp: 100, xp: 0, credits: 0, radius: 0.42 },
    // 0.27.3: the two quest bosses (enemies/bosses.js). boss: true gives them the boss health multiplier instead of the ordinary one
    // (0.27.4: both bosses have a quarter more health, a new attack each, something extra below half health, and call help when they get angry)
    warlord: { boss: true, hp: 3800, rainN: 5, rainR: 4.5, rainDmg: 24, rainWarn: 1.3, afterR: 16, afterDmg: 22, speed: 4.2, windup: 0.9, slamNear: 9, slamR: 11, slamDmg: 30, quakeGap: 7, quakeR: 5.5, quakeStep: 0.3, quakeDmg: 22, charge: 19, chargeTime: 1.6, chargeDmg: 34, xp: 900, credits: 700, radius: 2.2 },
    matron: { boss: true, hp: 2800, runeR: 3.6, runeDmg: 18, runeWarn: 1.2, speed: 6, near: 22, far: 40, blinkAt: 11, blinkCd: 4, cast: 1.0, fire: 2.6, fanSpeed: 26, fanStep: 0.2, fanDmg: 12, ringN: 14, ringSpeed: 13, ringDmg: 14, seekSpeed: 12, seekDmg: 16, xp: 900, credits: 700, radius: 1.5 },
    dummy: { hp: 320, xp: 0, credits: 0, radius: 0.5 },
    rival: { hp: 100, xp: 0, credits: 0, radius: 0.42 }, // the stand-in for another player in a Battle Hub battle
    chest: { hp: 1, xp: 40, credits: 0, radius: 0.5 }, // treasure chests (world/chests.js)
    crystal: { hp: 150, xp: 6, credits: 0, chips: 32, perHit: 2, radius: 0.8, respawn: 75 }, // chip crystals to mine (chips: burst when it breaks, perHit: each hit)
    levelScale: 0.12, dmgScale: 0.06, sightRange: 42, hearRange: 14,
  },
  // 0.27: what can be wrecked. Cars: 240 health, blow up (hurting demons within 5 m), a burnt shell for 14 s, a new car drives in after 45 s.
  // Buildings: 1,400 health plus 20 a metre of height, come down in 1.8 s to rubble you can walk over. Nothing within safeR metres of the
  // headquarters (where you start) can be damaged. punchSpeed: how fast a hand must be going INTO a wall or a car door for it to count as a punch.
  destruct: { carHp: 240, carRespawn: 45, husk: 14, carBlast: 70, carBlastR: 5, bldHp: 1400, bldHpPerM: 20, fallTime: 1.8, rubble: 0.45, safeR: 80, punchSpeed: 4, reach: 0.3, minR: 1.5,
    // 0.27.4, Gamma Breaker picks things up: a thrown car does carThrow damage within carThrowR metres of where it lands, a piece of rubble rockThrow within rockThrowR
    carThrow: 240, carThrowR: 6.5, rockThrow: 130, rockThrowR: 4, tossG: 22 },
  // 0.27.4: civilians. count of them near you, spawned between near and far metres away and removed beyond far; run = how fast a frightened one runs
  civ: { count: 12, near: 40, far: 105, run: 4.6 },
  mission: { eventEvery: 55, eventRadius: 160 },
  comfort: { vignetteStart: 9, vignetteFull: 38 },
};

/**
 * The map is just the city (0.17, at the player's request: "way smaller, just the city area, like HERO x HERO"). The eight regions that
 * used to lie round it, their roads, beacons, missions and treasure are not built; the city is ringed by water and a boundary you cannot
 * pass. The wider world is still in the code: open the game with ?world=full in its address to get it back (the old tests do).
 */
export const CITY_ONLY = !(typeof location !== 'undefined' && /[?&]world=full\b/.test(location.search));
