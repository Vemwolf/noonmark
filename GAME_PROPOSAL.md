# NOONMARK: The Sundial Courtyard
## Complete Game Design Proposal & Technical Specification

> *"Turn the brass sky to carve paths of cool shade — and wake stone bells with stolen noon."*

| Field | Specification |
|---|---|
| **Title** | **NOONMARK: The Sundial Courtyard** |
| **Genre** | Real-Time Kinetic Sun-and-Shadow Puzzle-Escort |
| **Perspective** | Top-down 2D with subtle 2.5D architectural extrusion |
| **Platform** | Offline, self-contained HTML5 web game (`index.html`, `file://` & HTTP compatible) |
| **Technology** | Pure HTML5, Vanilla CSS, Vanilla JS (Canvas 2D + Web Audio API), zero external dependencies |
| **Campaign Scope** | 8 handcrafted chapters spanning Dawn → High Noon → Golden Hour → Copper Eclipse Finale |
| **Target Session** | 15–30 minutes full story clear; 2–4 minutes per chapter; high replayability via 3 Mastery Marks |
| **Status** | M1 Authoritative Design & Achievability Specification |

---

## 1. Introduction & High Concept

### 1.1 Elevator Pitch
**NOONMARK: The Sundial Courtyard** is a sunlit, tactile 2D puzzle-escort game set inside *Caldera Vesper*, a cliffside Mediterranean monastery above a pale Aegean sea. Players rotate a coastal observatory's brushed-brass **Horizon Ring** to swing crisp, real-time architectural shadows across travertine courtyards — sheltering fragile paper-winged **Noctiluca Ink-Moths** in cool engraved shade while exposing tarnished **Vesper Bells**, **Bronze Mirrors**, **Wax Seals**, and tinted conservatory glass to golden sunlight. Across eight handcrafted chapters progressing from hushed *Apricot Dawn* to the pulsing *Copper Eclipse* finale, the apprentice Noon-Keeper **Inez** reawakens the monastery's harmonic bells and re-forges the shattered bronze gnomon before dusk falls.

### 1.2 Core Design Pillars
1. **Light as Dual Force (Danger & Key):** Sunlight is never purely benevolent or purely hostile. The same golden noon beam that scorches a paper-winged moth after `2.4s` of exposure is the *exact* energy required to charge Vesper Bells, melt Wax Seals, and feed Bronze Mirror relays. Every turn of the Horizon Ring is a dramatic trade-off between safety and progress.
2. **Instant 5-Second Tactility:** On the very first frame, the player sees a sunlit limestone obelisk casting a cool slate-blue shadow over shivering ivory moths. Turning the brass Horizon Ring pivots every shadow across the courtyard like clock hands at 60 FPS — immediate cause, immediate wonder, zero text tutorial required.
3. **Architectural Craft Over Digital Cliché:** Rather than dark sci-fi voids or neon arcade arenas, *NOONMARK* embraces sunlit Mediterranean travertine, aged brushed brass, sun-baked terracotta, swaying olive canopies, and woodcut-engraved cast shadows. Every pixel is procedurally synthesized in Canvas 2D and paired with zero-asset Web Audio foley.
4. **Deterministic Precision & Fair Guardrails:** A single unified shadow-geometry pipeline guarantees 100% parity between rendered shadows and moth safety hitboxes. Analytical mirror ray-casting (hard-capped at 3 bounces), generous capture tolerances, and a **shade-rim moth guardrail** reward clever choreography rather than punishing accidental input slips.

### 1.3 Hook & Unique Selling Proposition (USP)
Most stealth or shadow games freeze the sun and move the avatar. *NOONMARK* hands you **the sky itself** as a physical brass dial around the arena. In the same breath you herd living lantern-moths through swaying olive shade, ride the moving shadow bridges of walking clockwork automatons, slide sandstone shutters along bronze tracks, and sweep reflected sunbeams across reflective cistern pools to ring distant stone bells.

### 1.4 Target Audience & Session Length
- **Audience:** Players who enjoy meditative-yet-clever indie puzzle games (*Monument Valley*, *The Witness*, *A Short Hike*, *Lara Croft GO*, *Mark of the Ninja*'s crisp light/shadow readability). Accessible to casual mouse/touch players while rewarding optimization-minded keyboard speedrunners.
- **Session Length:** 15–30 minutes for a first complete playthrough of Chapters 1–8; 1–3 minutes per replay when chasing *Unbroken Flock* and *Swift Solstice* Mastery Marks. Instant restart (`R`, `<50ms`) supports snackable play.

---

## 2. Game Type & Scope

### 2.1 Classification
- **Primary Genre:** Real-time kinetic puzzle-escort
- **Secondary Tags:** Light-and-shadow choreography, optical ray-bounce puzzle, environmental storytelling, cozy-tense precision
- **Perspective:** Pure top-down 2D orthographic playfield with **subtle 2.5D architectural extrusion** (vertical limestone pillars, stepped terracotta wall caps, pedestal heights, and domed brass automatons) so structures read with sculptural weight without obscuring shadow footprints.
- **Player Mode:** Single-player, offline, zero-account, zero-telemetry.

### 2.2 Explicit Scope Boundaries
| In Scope (Committed) | Out of Scope (Deliberately Excluded) |
|---|---|
| 8 handcrafted data-driven chapters with escalating mechanics | Procedural endless level generator or user level editor |
| Unified real-time shadow projection + union offscreen mask | Free-form 3D camera rotation or WebGL shaders |
| Analytical 2D mirror ray-casting (`maxBounces = 3`) | Arbitrary fluid/rigid-body stacking physics |
| Dual Mouse/Touch + Keyboard controls with responsive touch bar | Online leaderboards, multiplayer, or external backend |
| 100% procedural Canvas 2D textures & Web Audio synthesis | External sprite sheets, fonts, CDNs, or audio files |
| Offline single-file `/home/antigravity/index.html` bundle | Framework bloat, TailwindCSS, or npm runtime deps |

---

## 3. Story Background, World & Synopsis

### 3.1 The World: *Caldera Vesper*
High above a pale Aegean sea sits **Caldera Vesper**, a terraced coastal monastery carved into white volcanic travertine. For three centuries, archivist-monks kept nocturnal **Noctiluca Ink-Moths** — delicate, ivory-winged creatures carrying tiny lanterns of warm tallow gold in their thoraces. By night, the flock drifts across open astronomical tables, leaving faint luminous dust that charts the stars and tide-almanacs for the fishing harbors far below.

By day, the monastery relies on two sacred instruments:
- **The Great Gnomon**, a monumental cast-bronze sundial arm poised at the center of the high observatory, calibrated to cast a steady corridor of cool shade across the cloisters at every hour.
- **The Vesper Bells**, clay-and-brass chimes perched inside the cloister alcoves. When touched by measured shafts of daylight, their pure Lydian resonance steadies the salt-winds sweeping up the caldera and keeps the moths calm through the blazing Mediterranean noon.

### 3.2 The Inciting Incident: *The Shattered Gnomon*
At first light on the summer solstice, a violent off-sea salt-gale snapped the Great Gnomon at its bronze socket. Without its sweeping spire, raw unmeasured sunlight floods the open courtyards unpredictably, drowning the cloisters in glare. The clay Vesper Bells fell silent. Inside the lower vault, only the last small **archive flock of three Ink-Moths** survived — shivering in the shrinking slip of shade beneath a courtyard obelisk.

### 3.3 Protagonist: **Inez**, Apprentice Noon-Keeper
**Inez** is a young apprentice *Noon-Keeper* entrusted with a cracked heirloom: the **Portable Horizon Ring** — a handheld brushed-brass compass ring linked through the observatory's old mirror-shafts to the apparent tilt of the sun across the dial. Rather than appearing as a walking cartoon figure, Inez's presence in the courtyard is represented diegetically by her softly chiming brass **Keeper's Chime** — a delicate hand-bell beacon whose harmonic pulse calms and beckons the flock.

### 3.4 Thematic Resonance
*NOONMARK* meditates on **stewardship and balance**: light is neither enemy nor savior, only power that must be angled with patience. Preserving fragile beauty (the Ink-Moths) does not mean sealing it away in perpetual darkness; it means learning to work *with* the turning day — carving brief pockets of shelter while borrowing the sun's brilliance where stone bells wait to sing.

### 3.5 Full Story Synopsis & Emotional Arc (One Day, Eight Chapters)
The entire game unfolds across **a single turning solstice day**:

| Act | Chapters | Time of Day | Emotional Beat & Narrative Progression |
|---|---|---|---|
| **Act I — Awakening** | Ch. 1 *Dawn Cloister*, Ch. 2 *Olive Arcade* | Apricot Dawn → Morning Ivory | **Hushed Curiosity.** Inez lifts the Horizon Ring in the quiet east cloister, learns to swing an obelisk's shadow off the first silent Vesper Bell, and guides the shivering flock beneath wind-swayed olive boughs while distant sea-mists burn away. |
| **Act II — Reflection** | Ch. 3 *Bronze Cistern*, Ch. 4 *Wax Seal Court*, Ch. 5 *Glass Conservatory* | Late Morning → High Noon → Early Afternoon | **Craft & Ingenuity.** Reaching the monastery's inner basin, Inez realizes the moths cannot cross deep reflective water — so she angles a salvaged Bronze Mirror to throw sunlight across the cistern. As High Noon shrinks every shadow to a sliver, she melts sealed monastic wax latches and discovers the ancient Conservatory's Veridian (cooling) and Amber (focusing) panes. |
| **Act III — Motion** | Ch. 6 *Walking Pillars*, Ch. 7 *Vesper Belfry* | Warm Afternoon → Golden Hour | **Urgency & Mastery.** The blazing central terrace lacks fixed cover; Inez reawakens clockwork **Brass Automatons** whose domed spires drag moving bridges of shade across the flagstones. Ascending to the Vesper Belfry as the sun tilts amber, she slides heavy sandstone shutters along inlaid bronze tracks to harmonize three bells at once. |
| **Finale — Restoration** | Ch. 8 *The Shattered Gnomon* | Copper Eclipse | **Triumph & Peace.** At the summit observatory, an unearthly Copper Eclipse pulses periodic **Solar Flares** across the circular court. Taking refuge inside orbiting automaton shadows and a Veridian sanctuary pane, Inez swings the Horizon Ring to sweep **three converging Mirror-Arms** onto the Great Bell's bronze receivers. As the third harmonic rings out, molten golden light bridges the broken socket — **the Great Gnomon re-forges itself**, olive petals drift across cooling stone, and the surviving Ink-Moths rise safely into the twilight to write the solstice star-chart. |

### 3.6 Diegetic Environmental Storytelling
No walls of exposition interrupt gameplay. Story texture is delivered through:
- Subtle carved Roman numerals and faint incised solstice arcs on the travertine dial floor.
- The **shattered bronze stub** visibly cracked inside Chapter 8's central pedestal — visibly glowing and reuniting as each receiver bell locks in.
- A single poetic 1-line epigraph displayed gently under each chapter's Roman numeral on the parchment transition overlay (e.g., *"I · Dawn Cloister — Shelter what trembles; reveal what sleeps."*).
- Falling olive blossoms when each bell awakens, transitioning into an epilogue star-chart constellation drawn by surviving moths on the Victory screen.

---

## 4. Core Mechanics & Signature Systems

All simulation math operates in a deterministic logical courtyard space (`WORLD_W = 1000`, `WORLD_H = 1000`, center `(500, 500)`, playable radius `COURTYARD_R = 370`, brushed-brass Horizon Ring `RING_INNER_R = 392`, `RING_OUTER_R = 448`), stepped at a fixed `FIXED_DT = 1 / 60s` (`0.016667s`) with zero DOM/Canvas/Audio dependencies.

### 4.1 Horizon Ring — Sun Azimuth & Elevation
- **Sun Angle (`sunAngle`):** Continuous angle in radians `[0, 2π)` (`0` = East `+x`, `π/2` = South `+y`, `π` = West `-x`, `3π/2` = North `-y`, matching Canvas screen coordinates where `+y` points downward).
- **Sun Direction Unit Vector:** `L = (cos(sunAngle), sin(sunAngle))` pointing *toward* the sun. Shadow projection travels along **`-L`**.
- **Chapter Sun Elevation (`elevationDeg`):** Fixed per chapter to create dramatic time-of-day pacing:
  - Shadow scale factor: `sScale = 1 / Math.tan(elevationDeg * π / 180)`.
  - Horizontal shadow cast offset for any obstacle of vertical height `h`: `S = -L * (h * sScale)`.
  - Range across campaign: `24°` (`sScale = 2.25`, dramatic Eclipse shadows) to `48°` (`sScale = 0.90`, tight High Noon islands).
- **Accumulated Rotation Metric (`sunRotations`):** Integrates `|ΔsunAngle| / (2π)` during active play to score the *Swift Solstice* Mastery Mark (rewards deliberate, economical sky-turning!).
- **Angular Responsiveness:**
  - Dragging the brass Horizon Ring sets `sunTargetRad` directly (smoothly wrapped shortest-arc lerp at max angular velocity `6.0 rad/s` so shadows never teleport across moths unfairly).
  - Keyboard rotation (`Q`/`E`, `[`/`]`, `Z`/`X`) rotates continuously at `SUN_KEY_SPEED = 1.65 rad/s` (`~94.5°/s`).
  - Scroll wheel steps `±6°` (`±0.1047 rad`) per detent with crisp brass ratchet audio tick every `10°` crossed.

### 4.2 Unified Shadow Geometry (`getShadowPrimitives` & `isPointInShade`)
A single pure function inside `src/sim/geometry.js` drives **both** visual rendering and collision queries — making visual-to-hitbox desync mathematically impossible:

```js
getShadowPrimitives(level, dynamicState, sunAngle)
  → {
      polygons: Array<Array<{ x, y }>>,       // Pillars, walls, sandstone shutters
      circles:  Array<{ x, y, r }>,           // Projected olive canopy & automaton domes
      capsules: Array<{ ax, ay, bx, by, r }>  // Swept shadow trunks connecting base → cap
    }
```

- **Extruded Rectangles / Polygons (Pillars, Terracotta Walls, Shutters):**
  - Vertices ordered clockwise in screen space (`TL → TR → BR → BL`).
  - Outward edge normal for edge `a → b`: `n = (b.y - a.y, -(b.x - a.x))`.
  - Always emit the solid obstacle footprint polygon (blocking both moths and rays).
  - For every edge where `dot(n, L) <= 0` (facing away from sun), emit the projected shadow quad `[a, b, b + S, a + S]`.
- **Circular Obstacles (Olive Canopies & Brass Automatons):**
  - Compute translated cap center `C' = C + S`.
  - Emit circle `{ x: C'.x, y: C'.y, r }` plus capsule `{ ax: C.x, ay: C.y, bx: C'.x, by: C'.y, r }`, creating a smooth rounded stadium shadow bridge with zero gaps.
- **Exact Shade Query:** `isPointInShade(px, py, primitives)` returns `true` if `(px, py)` lies inside any polygon (even-odd ray crossing), circle (`dist <= r`), or capsule (`distToSegment <= r`).
- **Tinted Glass Exception:** Veridian Conservatory Glass **never** emits dark shadows into `primitives`; instead it projects a separate **Veridian Sanctuary trapezoid** that sets `inShade = true` and `cooling = true` for any moth inside it (see §4.6).
- **Overlap-Free Visual Rendering:** All primitives in `getShadowPrimitives` are drawn at `100%` opaque dark onto an offscreen `shadowCanvas` (`source-over`) and then composited onto the main courtyard **once** at `globalAlpha = 0.58` with the chapter's cool slate-blue hue and a 7% diagonal woodcut stipple mask — completely eliminating ugly double-darkening artifacts where shadows overlap!

### 4.3 Keeper's Chime & Ink-Moth Flocking
- **Keeper's Chime (Player Beacon):** Radius `CHIME_R = 14`, movement speed `CHIME_SPEED = 230 px/s`, gently clamped inside `COURTYARD_R - 22 = 348px`. Soft spring collision pushes Chime around solid pillars/walls (never stuck). Visually may hover over Cistern pools so mouse players can inspect or click across water, while moths remain bound to dry stone.
- **Moth-Lantern Flock (3 Moths per Chapter):**
  - Physical radius: `MOTH_R = 9` (visual wingspan `~28px`, subtle sinusoidal wing-flap animation).
  - Cruise speed: `155 px/s`; agile Chime-Call burst speed: `215 px/s` (lasts `0.85s` after pressing `Space`).
  - Flocking forces (deterministic, zero `Math.random()`):
    - **Attraction to Keeper's Chime:** Smooth spring pull when distance `> 28px`, capped within `FOLLOW_TETHER_R = 320px`.
    - **Soft Flock Separation:** Repulsive force below `26px` moth-to-moth spacing so the three paper-lantern silhouettes always read individually and cleanly.
    - **Solid Obstacle Sliding:** Normal push-out + tangential slide against pillars, walls, shutters, automaton bases, and cistern stone copings (zero snagging).
- **Shade-Rim Guardrail (Anti-Frustration Signature):**
  - Players should never lose a moth merely because the Chime brushed `5px` over a shadow edge.
  - When a moth is **currently inside shade** (`inShade === true`) and the next steering step toward the Chime would push it into **direct sunlight**, the moth **pauses and shivers on the cool shadow rim** for `0.35s` (`guardrailTimer`) — displaying a soft amber wing-flutter telegraph.
  - **Intentional Sunny Sprint:** Either (a) holding the Chime in sunlight beyond `0.35s` (player clearly wants the moth to cross), OR (b) pressing `Space` (*Chime Call*) instantly overrides the guardrail and launches the flock across the sunlit gap at `215 px/s`!
- **Heat Accumulation & Cooling:**
  - `heat ∈ [0.0, 1.0]` (`0` = cool ivory wings, `1.0` = scorched amber embers → moth lost).
  - **Direct Sunlight Gain:** `HEAT_GAIN_RATE = 1 / 2.4 ≈ 0.4167 /s` (`2.40s` continuous exposure from `0` → `1`).
  - **Amber Glass Concentrated Gain:** `1.35 × HEAT_GAIN_RATE ≈ 0.5625 /s` (`1.78s` continuous exposure — crisp risk/reward!).
  - **Solar Flare Exposure (Ch. 8):** `FLARE_HEAT_RATE = 0.90 /s` (`1.11s` continuous exposure if caught outside refuge!).
  - **Standard Shade Cooling:** `HEAT_COOL_RATE = 0.55 /s` (`~1.82s` full cool-down).
  - **Veridian Glass Cooling:** `VERIDIAN_COOL_RATE = 1.15 /s` (`~0.87s` rapid restorative cool-down!).
  - **Loss & Rescue States:**
    - When `heat >= 1.0`, `alive = false`, triggering a brief `65ms` hit-stop, warm ash-ember burst, subtle camera trauma, and sorrowful descending flute cue.
    - When ALL moths have `alive === false`, phase transitions to `'game_over'` (*Dusk Curtain*).
    - When `archwayOpen === true` and a living moth enters `dist(moth, archway) <= ARCH_R + 10` (`46px`), `rescued = true` with a golden sparkle pop.

### 4.4 Bronze Mirrors & Analytical Ray-Casting
- **Mirror Physical Spec:** Polished bronze frame `52px` wide (`MIRROR_HALF_LEN = 26`), capture radius `MIRROR_HIT_R = 28`, darkened rear backing bar + specular front chevron so players always distinguish reflective front from matte back.
- **Snap Rotation:** `snapStep = Math.PI / 8` (**`22.5°` increments**, 16 crisp detents around `360°`). Because reflection angle shifts by `2 × ΔmirrorAngle`, each single click/tap swings the outgoing beam by exactly **`45°`** (`π/4`) — making cardinal and diagonal alignments effortless and snappy.
- **Direct Solar Capture Rule:** A mirror acts as a solar emitter whenever:
  1. Its center `(mx, my)` is **NOT** in shade (`!isPointInShade(mx, my, primitives)`), AND
  2. Sunlight strikes its silvered front face (`dot(normal, L) > 0.12`, within `±83°` of the mirror normal).
  - Emits a collimated beam of visual width `28px` (`BEAM_HALF_W = 14`; exact entity capture radii: **`BELL_R + 7 = 33px`** for Vesper Bells and **`SEAL_R + 7 = 27px`** for Wax Seals) along the exact **Law of Reflection**:
    $$\mathbf{R} = \mathbf{d} - 2(\mathbf{d} \cdot \mathbf{n})\mathbf{n}, \quad \text{where } \mathbf{d} = -\mathbf{L}$$
- **Analytical Bounce Termination (`maxBounces = 3`):**
  - Exact 2D ray-segment / ray-circle intersection sorted by nearest hit distance `t > 1.0px` (self-intersection epsilon).
  - **Hard Cap:** `bounceIndex ∈ {0, 1, 2, 3}`. At `bounceIndex === 3`, the ray terminates unconditionally — mathematically impossible to infinite-loop even when two mirrors face one another directly!
  - Reflected mirror-to-mirror hits require `dot(incomingRay, -nextNormal) > 0.08` (front face).
- **Beam Interaction Table:**
  | Obstacle Hit | Optical Behavior | Visual / Audio Feedback |
  |---|---|---|
  | Pillar / Wall / Closed Shutter | **Stops beam** (`hitType: 'wall' \| 'pillar' \| 'shutter'`) | Subtle warm scatter speck on stone |
  | Olive Canopy | **Stops / dapples beam** (`hitType: 'canopy'`) | Soft golden leaf-glint shimmer |
  | Cistern Water Pool | **Passes through cleanly** (`power` unchanged) | Animated cyan-gold caustic sparkles across water |
  | Veridian Glass Pane | **Passes through**, sets `tint = 'veridian'`, cools moths in path | Emerald light shaft (`hsl(156, 48%, 54%)`) |
  | Amber Glass Pane | **Passes through**, sets `tint = 'amber'`, **`power = 2.0`** | Warm honey-amber shaft (`hsl(34, 88%, 62%)`) |
  | Wax Seal (unmelted) | **Warms & melts** (`0.55 × power /s`), stops beam until melted | Dripping crimson-gold wax beads + soft crackle |
  | Vesper Bell (unsealed) | **Charges** (`0.55 × power /s`), stops beam | Rising radial ring + harmonic hum |
  | Courtyard Outer Wall | **Terminates** cleanly at `COURTYARD_R` | Soft stone glint |

### 4.5 Cistern Water Pools
- Shallow rectangular or octagonal stone-coped basins (`hsl(192, 34%, 52%)`) recessed into the travertine floor with gently drifting specular sky glints and caustic ripples.
- **Actor Rule:** Ink-Moths **cannot cross deep water** (treated as a hard solid boundary with gentle bounce cushion + startled droplet ripple + papery flutter warning if the player's Chime beckons across the pool). Keeper's Chime *can* glide over the pool surface so players can visually inspect/aim without snagging, while moths anxiously hug the dry stone coping looking for the walkway around.
- **Optical Rule:** **100% transparent to direct sunlight and reflected mirror beams.** A beam soaring over a cistern projects subtle shimmering reflections across the water surface without losing intensity.
- *Design Rationale:* Preserves pure interface parity with `PROJECT.md`'s snapshot (`moths[].heat` tracks thermal danger cleanly without mixing wetness semantics), prevents frustrating accidental drownings, and creates unmistakable optical-vs-traversal asymmetry.

### 4.6 Tinted Conservatory Glass
Architectural framed glass panels defined by endpoints `(x1, y1) → (x2, y2)`, brass mullions, and `tint ∈ {'veridian', 'amber'}`. Glass panes never cast dark shadows; instead, direct sun shining across a glass pane casts a **translucent tinted light trapezoid** behind the glass along `-L` (`length = 120 × sScale`):
- **Veridian Glass (`hsl(156, 38%, 46%)`, leaf-diamond mullion motif):**
  - **Always emits cool sanctuary shade inside its pane footprint** (even if the pane itself falls behind a pillar shadow, e.g., Ch. 8 `g1` at `startSun = 270°`), and **additionally extends its projected cooling trapezoid** along `-L` (`length = 120 × sScale`) whenever struck by direct sunlight.
  - Any moth inside the Veridian pane footprint, its projected trapezoid, **OR** crossing a Veridian reflected beam receives zero sun damage (`inShade = true`, `cooling = true`) and cools rapidly at **`1.15 /s`**.
  - Serves as a bright, joyful mid-courtyard oasis between long shadow runs and during Ch. 8 Solar Flares.
- **Amber Glass (`hsl(34, 82%, 58%)`, sun-ray arc mullion motif):**
  - Any reflected beam passing through Amber glass transforms to `tint = 'amber'` with **`power = 2.0`**, charging Vesper Bells (`1.10 /s`, `~0.91s`!) and melting Wax Seals (`1.10 /s`, `~0.91s`!) at **double speed**.
  - Direct sun passing through Amber glass also creates a concentrated Amber beam zone on the floor (double bell charge for any bell inside it, **1.35× faster moth heat** — clear risk/reward!).
- **Sequential Glass Rule:** If a beam passes through multiple panes, the **most recently crossed** glass pane determines its active `tint` and `power`.

### 4.7 Wax Seals
- Embossed crimson-terracotta wax rosettes (`SEAL_R = 20`, beam capture radius `SEAL_R + 7 = 27px`) wired via an inlaid brass conduit groove directly to their target (`unlocksId`: a sealed Vesper Bell, gate shutter, or latch).
- **Melting:** Exposed to direct sun (`!inShade`) OR hit by any mirror beam → melts at `MELT_RATE = 0.55 * beamPower /s` (`~1.82s` normal gold, `~0.91s` Amber `2×`). Partial melt holds steady with zero cool-down decay (players never feel punished while pivoting the sky).
- **Terracotta Sun-Hood (`beamOnly: true`):** Seals marked `beamOnly: true` sit beneath a diegetic carved terracotta **sun-hood canopy** that blocks unbounced overhead sunlight completely — they melt **only** when struck by a reflected mirror beam or tinted conservatory glass ray (zero direct-sun bypass).
- **Unlock:** At `meltProgress >= 1.0`, `melted = true`, wax droplets splatter outward, the brass conduit flashes gold toward the linked entity, and the lock permanently opens.

### 4.8 Pushable Sandstone Shutters
- Heavy carved limestone panels (`height = 85..86`, blocks light beams & casts full shadows identically to walls) mounted on inlaid bronze floor rails between two endpoints: Position A (`pos = 0.0`) and Position B (`pos = 1.0`).
- **Dual Operation:**
  - **Keyboard:** Move Keeper's Chime within `90px` of the shutter and press **`Space`** to toggle `targetPos` (`0 ↔ 1`).
  - **Pointer / Touch:** Click/tap the shutter panel directly anywhere in the courtyard to toggle `targetPos` (`0 ↔ 1`).
- **Motion:** Smooth ease-out glide at `SLIDE_SPEED = 1.8 /s` (`~0.56s` travel) accompanied by a stone-on-stone scrape sound and tiny limestone dust puffs. If a moth is directly in the shutter's path, the panel gently pushes the moth outward along its normal — **clamping against adjacent solid obstacles so moths never clip into nearby pillars (e.g., Ch. 7 `p3`) or across mirror hitboxes** (never crushes or teleports).

### 4.9 Patrolling Brass Automatons
- Clockwork domed bronze constructs (`radius = 22..24`, tall spire height `h = 110..120`) patrolling smoothly along inlaid bronze courtyard rails (`track: [{x, y}, ...]`, `speed: px/s`, `loop: boolean`).
- **Living Shadow Bridges:** Their height (`110–120`) projects a wide, sweeping stadium shadow via `getShadowPrimitives` that travels synchronously with the construct — allowing players to pace their flock inside a **walking tunnel of cool shade** across blazing noon terraces!
- **Collision:** Non-lethal solid base push-out keeps moths curving gracefully behind the brass dome right inside its shadow wake.

### 4.10 Vesper Bells & Cloister Archway
- **Bell Physical Spec:** `BELL_R = 26` (beam capture radius `BELL_R + 7 = 33px`), concentric etched bronze rim, inlaid harmonic ring gauge visible right around its stone plinth.
- **Terracotta Sun-Hood (`beamOnly: true`):** Bells marked `beamOnly: true` are crowned with a diegetic carved terracotta **sun-hood canopy** that blocks unbounced overhead sunlight completely. They charge **only** via a reflected mirror beam or a tinted conservatory glass ray (direct-sun `+0.48 /s` does **not** apply) — eliminating direct-sun puzzle bypass across mirror chapters while reading clearly on-screen.
- **Charging Rules:**
  - Direct sunlight (`!inShade`, unsealed, `!beamOnly`): `+0.48 /s` (`~2.08s` to ring).
  - Direct Amber sunlight zone (`!beamOnly` or explicitly Amber-lit glass ray): `+0.96 /s` (`~1.04s`).
  - Bounced Mirror beam (gold): `+0.55 /s` (`~1.82s`).
  - Bounced Mirror beam (Amber `2×`): `+1.10 /s` (`~0.91s`).
  - **Forgiving Decay:** When light leaves an unlit bell, charge decays gently at **`-0.06 /s`** (holding ~90% progress for 1.7 seconds so tweaking a dial never feels frustrating).
  - Once `charge >= 1.0`, **`lit = true` permanently** — triggering a resonant Lydian FM bell note (ascending pitch per bell in the chapter!), expanding golden ring wave, and drifting olive-petal shower.
- **Cloister Archway (`ARCH_R = 36`):**
  - Carved double-door limestone arch set along the courtyard perimeter.
  - Unlocks (`archwayOpen = true`) immediately when **all** Vesper Bells in the chapter have `lit === true` (doors swing smoothly apart with golden sunlight spilling outward).
  - **Rescue & Grace Window:** When the *first* living moth enters the open Archway (`dist <= 46px`), it marks `rescued = true` and starts a short **`0.9s` trailing grace window** if other living moths are still within `140px` approaching the doors — allowing players going for **Unbroken Flock** to naturally usher all 3 moths across cleanly before the Chapter Clear parchment rises!

### 4.11 Chapter 8 Finale — Solar Flares & *The Shattered Gnomon*
- **Solar Flare Cycle:** Every `9.5s` (`flareCooldown`), a **`2.2s` telegraphed warning phase** (`flareWarning = true`) draws a contracting copper-amber radial ring around the Horizon Ring and sounds a low rising brass swell. Next, the **`1.8s` Solar Flare** activates (`flareActive = true`): sunlit flagstones wash copper-gold and unshaded moth heat climbs at **`0.90 /s`** (`1.11s` to scorch). All static pillar shadows, orbiting Automaton shadow bridges, and the southern Veridian sanctuary pane offer **complete immunity**.
- **Three Converging Mirror-Arm Receivers (Re-Forging the Great Bell):**
  - Positioned around the central Great Bell pedestal `(500, 500)` at radius `78px`, `120°` apart: `b1 (500, 422)`, `b2 (432, 539)`, `b3 (568, 539)`.
  - Uses the **exact same `state.bells` array** as Chapters 1–7 (`3/3` HUD pips, zero special-case win code!).
  - All three receivers carry **`beamOnly: true`** (crowned by carved terracotta sun-hoods) so overhead sunlight can never bypass them — each receiver strictly requires its dedicated outer **Mirror-Arm** (`m1`, `m2`, `m3`) to lock in!
  - Once each receiver reaches `100%`, it locks permanently (`lit = true`) and projects a **standing golden resonance arc** straight into the shattered central gnomon socket! When all 3 lock on, the broken bronze gnomon visibly welds itself whole in a celebratory golden shockwave, **Solar Flares halt and `flareActive` / `flareWarning` reset cleanly to `false` (and remain paused through Chapter Clear / Victory so escaping moths can never be scorched post-reforge)**, the North Archway `(500, 160)` swings wide, and surviving moths escape to dusk.

---

## 5. Gameplay Method & Controls

### 5.1 Unambiguous Dual-Modality Controls
Every action works seamlessly via **pure keyboard** *or* **pure mouse/touch** — with zero key conflicts (`WASD` and Arrows move the Chime consistently, while `Q`/`E` and aliases control the Horizon Ring):

| Action | Keyboard | Mouse / Touch |
|---|---|---|
| **Move Keeper's Chime** | `W`/`A`/`S`/`D` **or** Arrow Keys (`↑`/`↓`/`←`/`→`) | Click/tap any flagstone (Chime glides smoothly to marker) or drag inside courtyard |
| **Rotate Horizon Ring (Sun)** | `Q` / `[` / `Z` (CCW) & `E` / `]` / `X` (CW) | Drag brushed-brass outer **Horizon Ring** directly; **or** Mouse Scroll Wheel (`±6°/tick`) |
| **Chime Call / Interact Nearest** | `Space` (rings Chime Call burst + overrides shade-rim guardrail + toggles nearest Mirror or Shutter within `90px`) | Click/tap a **Bronze Mirror** directly (snaps `+22.5°`, swinging beam `+45°`); click/tap a **Shutter** directly (slides A↔B) |
| **Confirm / Start** | `Enter` / `Space` on focused menu button | Click / Tap button |
| **Instant Restart Chapter** | `R` | `#btn-restart` (top-right corner) |
| **Pause / Close Overlay** | `P` or `Escape` | `#btn-pause` (top-right corner) |
| **Toggle Mute** | `M` | `#btn-mute` (top-right corner) |

- **Key Conflict Safety:** `e.preventDefault()` on Arrow keys and `Space` during active gameplay (never blocking `F5`, `F12`, or `Ctrl`/`Cmd` shortcuts).
- **Input Hygiene:** Edge-triggered `110ms` press buffer on `Space` so pressing slightly early feels crisp. All held inputs clear automatically on `window.blur`, `visibilitychange`, and every FSM transition.

### 5.2 Responsive Touch Fallback Bar (`#touch-controls`)
Visible only on coarse-pointer / narrow viewports (`@media (pointer: coarse), (max-width: 720px)`), anchored delicately at the bottom safe-area edge (`env(safe-area-inset-bottom)`):
- `#btn-touch-sun-ccw` (`↺ Sun`), `#btn-touch-action` (`Chime / Flip`), `#btn-touch-sun-cw` (`Sun ↻`).
- Touching the brass Horizon Ring directly still supports effortless 1-finger continuous sky rotation; tapping flagstones moves the Chime; tapping mirrors/shutters operates them directly.

### 5.3 Colorblind-Safe Redundant Visual Cues
Sunlight vs. shade and every optical effect are **never** signaled by hue alone:
1. **Sun vs. Shade:** High luminance contrast (`L=83%` sunlit travertine vs. darkened slate shadow) **+** diagonal halftone/woodcut stipple engraving rendered strictly inside shadows **+** drifting sunlit dust motes rendered strictly in sunlit zones.
2. **Moth Heat State:** Smooth color shift (`ivory → amber → ember`) **+** expanding radial danger arc right around the moth's thorax **+** visibly accelerating wing-shiver frequency when `inShade === false` or `heat > 0.35`.
3. **Veridian vs. Amber Glass:** Distinct geometric mullion etchings inside each pane (diamond-leaf lattice for Veridian cooling; concentric sun-arc ticks for Amber `2×` boost) **+** upward cool teal shimmer particles vs. rising golden sparks.
4. **Locked vs. Unlocked Archway & Sealed Bells:** Physical brass chain/wax rosette silhouette across locked elements; glowing chevron drift arrows into open Archway.
5. **Mirror Front vs. Back:** Thick matte dark-bronze rear bar + curved silvered specular highlight & subtle direction tick on the reflective face.

### 5.4 Zero-Text Diegetic Onboarding (Chapter 1)
Chapter 1 teaches the entire core loop silently in under 15 seconds:
- A subtle drifting golden glint traces the outer brass **Horizon Ring** sun medallion on frame 1 until the player rotates it `≥ 15°`.
- Once the shadow swings off `b1 (690, 500)`, sunlight warms the bell, its concentric bronze ring fills smoothly, and a soft Lydian chime blooms.
- As the Archway `(500, 165)` slides open, gentle drifting olive petals arc from the open doors toward the flock while a faint concentric brass pulse invites the Chime northward.

---

## 6. Detailed Level Design Specification — All 8 Handcrafted Chapters

Every coordinate below lives inside `WORLD_W = 1000, WORLD_H = 1000`, center `(500, 500)`, playable radius `COURTYARD_R = 370`. **All moth spawns, sun-shadow lengths, mirror sightlines, and `22.5°`-snap bounce angles were mathematically verified in headless Node geometry checks** before lock-in.

### 6.1 Summary Progression Matrix

| # | Chapter | Time Palette | Elev. | `sScale` | Start Sun | Bells | New Mechanic / Twist | Par Time | Par Rot. |
|---|---|---|---|---|---|---|---|---|---|
| 1 | *Dawn Cloister* | Apricot Dawn | `26°` | `2.05` | `180°` (W) | 1 | Horizon Ring rotation, shade escort, 1st Bell | `28s` | `1.5` |
| 2 | *Olive Arcade* | Morning Ivory | `30°` | `1.73` | `225°` (NW) | 2 | Swaying **Olive Canopies**, pillar overlaps | `42s` | `2.5` |
| 3 | *Bronze Cistern* | Late Morning | `35°` | `1.43` | `180°` (W) | 1 | **Cistern Pool** + 1st **Bronze Mirror** (`b1` `beamOnly`) | `48s` | `2.5` |
| 4 | *Wax Seal Court* | High Noon | `48°` | `0.90` | `225°` (NW) | 2 | Tight noon shadows, **2 Mirrors**, **Wax Seal** (`ws1` `beamOnly`) | `62s` | `3.5` |
| 5 | *Glass Conservatory* | Early Afternoon | `38°` | `1.28` | `180°` (W) | 2 | **Veridian** (cool) & **Amber** (`2×`) Glass (`b1, b2` `beamOnly`) | `68s` | `3.5` |
| 6 | *Walking Pillars* | Warm Afternoon | `42°` | `1.11` | `180°` (W) | 2 | **2 Patrolling Brass Automatons** (`b1, b2` `beamOnly`) | `74s` | `3.5` |
| 7 | *Vesper Belfry* | Golden Hour | `28°` | `1.88` | `210°` (WNW) | 3 | **2 Pushable Shutters** + Automaton + Seal (`b1, b2, ws1` `beamOnly`) | `92s` | `4.5` |
| 8 | *The Shattered Gnomon* | Copper Eclipse | `24°` | `2.25` | `270°` (N) | 3 | **Solar Flares**, 2 orbiting Automatons, **3 Mirror-Arms** (`b1–b3` `beamOnly`) | `110s` | `5.0` |

*(Par Time & Par Rot. = thresholds for the **Swift Solstice** Mastery Mark — clearing within **Par Time** AND `≤ Par Rot.` sun rotations.)*

---

### Chapter 1 — *Dawn Cloister*
- **Epigraph:** *"Shelter what trembles; reveal what sleeps."*
- **Palette (Apricot Dawn):** Sun wash `hsl(26, 72%, 82%)` · Floor `hsl(38, 46%, 82%)` · Shadow `hsl(206, 26%, 32%)` (`α=0.56`).
- **Elevation / Start Sun:** `26°` (`95h` shadow length = `194.8px`) · `startSunDeg = 180°` (West → shadows cast East).
- **Exact Layout:**
  - **Moth Spawn (all shaded inside obelisk tail `x: 534..729`):** `(590, 480)`, `(610, 500)`, `(590, 520)`
  - **Chime Spawn:** `(565, 500)`
  - **Archway:** `(500, 165)` (North cloister rim)
  - **Obstacles:** Central Limestone Obelisk `p1 (500, 500, w:68, h:68, height:95)`
  - **Vesper Bells:** `b1 (690, 500)` (begins *inside* the obelisk's east shadow tip, `39px` from tip!)
- **Intended Solution:** Rotate the Horizon Ring `~35–45°` (e.g., to `220°` or `140°`) so the obelisk's shadow sweeps away from `b1 (690, 500)` while keeping the flock tucked inside the pivoting shadow. Once `b1` rings (`~2.1s`), rotate the sun south-southwest (`~135°→90°` or `~200°`) so the obelisk throws a broad shadow lane northward, and guide the flock smoothly through Archway `(500, 165)`.
- **Mastery Targets:** *Archway Reached*, *Unbroken Flock* (3/3), *Swift Solstice* (`≤ 28s`, `≤ 1.5` rotations).

### Chapter 2 — *Olive Arcade*
- **Epigraph:** *"Beneath the silver leaves, even noon forgets its edge."*
- **Palette (Morning Ivory):** Sun wash `hsl(42, 62%, 86%)` · Floor `hsl(40, 44%, 84%)` · Shadow `hsl(208, 25%, 30%)` (`α=0.57`).
- **Elevation / Start Sun:** `30°` (`85h` shadow = `147.2px`) · `startSunDeg = 225°` (Northwest — shadows cast SE).
- **Exact Layout:**
  - **Moth Spawn (shaded behind `p1`, full `9px` rim contained):** `(275, 665)`, `(295, 685)`, `(260, 682)`
  - **Chime Spawn:** `(280, 655)`
  - **Archway:** `(740, 255)` (Northeast rim)
  - **Obstacles (Pillars/Walls):** `p1 (220, 640, w:56, h:56, h:85)`, `p2 (500, 380, w:150, h:34, h:82)`, `p3 (580, 620, w:52, h:52, h:85)`
  - **Olive Canopies (swaying rounded shadow cover):** `c1 (395, 575, r:50, h:88)`, `c2 (615, 465, r:48, h:88)`
  - **Vesper Bells:** `b1 (355, 310)` (NW arcade, begins sunlit), `b2 (710, 605)` (SE corner, begins **shaded** beneath `c2`'s canopy shadow — requires rotating the Horizon Ring!)
- **Intended Solution:** `b1 (355, 310)` awakens in morning sun while `b2 (710, 605)` rests shaded beneath `c2` — pivot the Horizon Ring away from `225°` (e.g., to `~255°–300°` or `~120°–150°`) to uncover `b2` while threading moths through the shadow stepping-stones (`p1 → c1 → c2 / p2`) to the NE Archway `(740, 255)`.
- **Mastery Targets:** *Swift Solstice* (`≤ 42s`, `≤ 2.5` rotations).

### Chapter 3 — *Bronze Cistern*
- **Epigraph:** *"Wings dread the mirror-water, yet light walks it unafraid."*
- **Palette (Late Morning):** Sun wash `hsl(44, 58%, 88%)` · Floor `hsl(40, 42%, 82%)` · Shadow `hsl(208, 26%, 29%)` (`α=0.58`).
- **Elevation / Start Sun:** `35°` (`88h` shadow = `125.7px`) · `startSunDeg = 180°` (West).
- **Exact Layout:**
  - **Moth Spawn (shaded behind `p1`, full `9px` rim contained):** `(365, 642)`, `(395, 652)`, `(365, 664)`
  - **Chime Spawn:** `(370, 640)`
  - **Archway:** `(790, 500)` (East rim)
  - **Obstacles:** `p1 (290, 650, w:56, h:56, h:88)`, `p2 (690, 300, w:140, h:34, h:95)` (north overhang shielding `b1`!), `p3 (690, 700, w:120, h:34, h:88)`
  - **Cistern Water Pool:** `w1 (center: 500, 500, w:210, h:150)` — splits the courtyard center; transparent to light, solid coping barrier to moths.
  - **Bronze Mirror:** `m1 (330, 355, startAngleDeg: 22.5)`
  - **Vesper Bells:** `b1 (660, 355, beamOnly: true)` (directly east of `m1` along the north edge of the cistern, beneath a terracotta sun-hood canopy — requires `m1`'s reflected beam!)
- **Intended Solution:** Verified bounce: leave moths tucked safely along the southern colonnade below the cistern (`p1 → p3` shade path), click/tap `m1` to normal `0°` (`E`) or `292.5°` (WNW), and swing the sun to **`0°`/`45°`/`90°`/`225°`** (verified `perp = 0.0px` bullseye! E.g. at `sunDeg = 225°`, `mirrorDeg = 292.5°` sends an unbroken beam straight across `(330, 355) → (660, 355)` into `b1`!). Then escort the flock along the dry stone path south around the cistern to the open East Archway `(790, 500)`.
- **Mastery Targets:** *Swift Solstice* (`≤ 48s`, `≤ 2.5` rotations).

### Chapter 4 — *Wax Seal Court*
- **Epigraph:** *"At high noon, even courage measures itself in hand-breadths."*
- **Palette (High Noon):** Sun wash `hsl(46, 52%, 90%)` · Floor `hsl(41, 44%, 85%)` · Shadow `hsl(210, 22%, 28%)` (`α=0.60`).
- **Elevation / Start Sun:** `48°` (short, crisp high-noon shadows — `96h` = `86.4px`) · `startSunDeg = 225°` (NW).
- **Exact Layout:**
  - **Moth Spawn (shaded behind `p1`):** `(315, 690)`, `(338, 675)`, `(342, 702)`
  - **Chime Spawn:** `(320, 670)`
  - **Archway:** `(500, 160)` (North rim)
  - **Obstacles:** `p1 (270, 630, w:60, h:60, h:96)`, `p2 (500, 500, w:56, h:56, h:105)`, `p3 (730, 630, w:56, h:56, h:96)`, north bell hoods `p4 (370, 215, w:96, h:28, h:90)` & `p5 (630, 215, w:96, h:28, h:90)`
  - **Bronze Mirrors:** `m1 (280, 410, startDeg: 0)`, `m2 (720, 410, startDeg: 180)`
  - **Wax Seal:** `ws1 (500, 320, unlocks: 'b2', beamOnly: true)` (mounted on central brass conduit beneath a terracotta sun-hood — requires a mirror beam!)
  - **Vesper Bells:** `b1 (370, 275)` (unsealed), `b2 (630, 275)` (wax-sealed until `ws1` melts)
- **Intended Solution (Verified Continuous Sun Sweeps):**
  1. Rotate `m1` to **`0°`** and sweep sun near **`20°–25°`** (or `m1 = 22.5°`, `sun = 65°`) — **14 verified continuous angle windows** bounce a golden shaft cleanly from `m1` into **`ws1 (500, 320)`**, melting the Wax Seal and unsealing `b2`! (Alternatively, `m2` at `135°`/`157.5°` hits `ws1` at `65°–70°`/`110°` — dual symmetrical solutions!)
  2. Aim `m1` (`337.5°`, `sun = 0°–15°`, or `0°`, `sun = 45°–60°`) straight into `b1 (370, 275)`, and `m2` (`157.5°`, `sun = 75°–90°`, or `180°`, `sun = 120°`) straight into `b2 (630, 275)`.
  3. Dash the flock between short noon shadow islands (`p1 → p2 → Archway`) using `Space` *Chime Call* sprints to reach `(500, 160)`.
- **Mastery Targets:** *Swift Solstice* (`≤ 62s`, `≤ 3.5` rotations).

### Chapter 5 — *Glass Conservatory*
- **Epigraph:** *"Green glass breathes coolness; amber glass doubles the sun's voice."*
- **Palette (Early Afternoon):** Sun wash `hsl(40, 60%, 84%)` · Floor `hsl(39, 42%, 82%)` · Shadow `hsl(204, 24%, 27%)` (`α=0.58`).
- **Elevation / Start Sun:** `38°` (`90h` shadow = `115.2px`) · `startSunDeg = 180°` (West).
- **Exact Layout:**
  - **Moth Spawn (shaded behind `p1`):** `(305, 490)`, `(325, 515)`, `(290, 520)`
  - **Chime Spawn:** `(310, 500)`
  - **Archway:** `(805, 500)` (East rim)
  - **Obstacles:** `p1 (235, 500, w:50, h:80, h:90)`, `p2 (500, 280, w:120, h:32, h:88)`, `p3 (500, 720, w:120, h:32, h:88)`
  - **Olive Canopy:** `c1 (645, 335, r:44, h:84)`
  - **Tinted Conservatory Glass:**
    - **Veridian Pane `g1`:** `(470, 465) → (470, 555)` (central cooling sanctuary — casts bright emerald healing zone across the open crossing!)
    - **Amber Pane `g2`:** `(560, 365) → (560, 445)` (sits squarely along the beam path `m1 → b1`, intersecting at `y ≈ 400.8` → **2× bell charge!**)
  - **Bronze Mirrors:** `m1 (370, 390, startDeg: 22.5)`, `m2 (655, 660, startDeg: 135)`
  - **Vesper Bells:** `b1 (720, 410, beamOnly: true)`, `b2 (380, 660, beamOnly: true)` (both crowned with terracotta sun-hoods — `b1` requires `m1` through Amber pane `g2`; `b2` requires `m2`!)
- **Intended Solution:** Verified rays: `m1` at `0°` (`sun = 0°`), `22.5°` (`sun = 45°`), or `292.5°` (`sun = 225°`) fires straight through **Amber Pane `g2`** into `b1 (720, 410)`, awakening it in under `1 second`! Meanwhile, `m2` at `180°` (`sun = 180°`) or `202.5°` (`sun = 225°`) fires cleanly westward (`perp = 0.0px`) into `b2 (380, 660)`. Escort the flock across the sunlit center using **Veridian Pane `g1`** as an emerald cooling mid-station before entering the East Archway `(805, 500)`.
- **Mastery Targets:** *Swift Solstice* (`≤ 68s`, `≤ 3.5` rotations).

### Chapter 6 — *Walking Pillars*
- **Epigraph:** *"Wait for the brass tide — the living shadow remembers the road."*
- **Palette (Warm Afternoon):** Sun wash `hsl(36, 68%, 79%)` · Floor `hsl(38, 40%, 81%)` · Shadow `hsl(202, 25%, 26%)` (`α=0.58`).
- **Elevation / Start Sun:** `42°` (`96h` = `106.6px`; Automaton `120h` = **`133.3px` moving shadow bridge!**) · `startSunDeg = 180°` (West).
- **Exact Layout:**
  - **Moth Spawn (shaded behind `p1`):** `(295, 485)`, `(315, 505)`, `(295, 525)`
  - **Chime Spawn:** `(305, 500)`
  - **Archway:** `(805, 500)` (East rim)
  - **Obstacles:** `p1 (225, 500, w:52, h:84, h:96)`, `p2 (745, 335, w:54, h:54, h:96)`, `p3 (745, 665, w:54, h:54, h:96)`
  - **Patrolling Brass Automatons (ping-pong tracks):**
    - `a1`: `[{x:430, y:310}, {x:430, y:690}]`, `r:24`, `height:120`, `speed: 68 px/s`, `loop: false`
    - `a2`: `[{x:585, y:690}, {x:585, y:310}]`, `r:24`, `height:120`, `speed: 68 px/s`, `loop: false`
  - **Bronze Mirror:** `m1 (505, 250, startDeg: 90)`
  - **Vesper Bells:** `b1 (505, 735, beamOnly: true)` (due south of `m1`), `b2 (730, 475, beamOnly: true)` (east archway approach — both crowned with terracotta sun-hoods!)
- **Intended Solution:** Verified bounce: `m1` at `135°` (`sun = 180°`) sends a straight south beam (`perp = 0.0px`) past the passing automatons into `b1 (505, 735)`! Rotate `m1` one snap to `112.5°` (`sun = 180°`) to sweep straight SE (`perp = 0.0px` dead-center bullseye!) into `b2 (730, 475)`. Meanwhile, steer the flock out of `p1`'s shadow right onto **`a1`'s moving shadow bridge**, transfer cleanly mid-square onto **`a2`'s counter-patrolling shadow bridge** when they pass near `y ≈ 500`, and slip into the safe East Archway `(805, 500)`!
- **Mastery Targets:** *Swift Solstice* (`≤ 74s`, `≤ 3.5` rotations).

### Chapter 7 — *Vesper Belfry*
- **Epigraph:** *"Slide the sandstone eaves and let three voices share one hour."*
- **Palette (Golden Hour):** Sun wash `hsl(34, 78%, 74%)` · Floor `hsl(37, 42%, 79%)` · Shadow `hsl(198, 26%, 24%)` (`α=0.60`).
- **Elevation / Start Sun:** `28°` (`90h` shadow = `169.3px`) · `startSunDeg = 210°` (WNW).
- **Exact Layout:**
  - **Moth Spawn (shaded behind `p1`):** `(290, 645)`, `(310, 665)`, `(275, 675)`
  - **Chime Spawn:** `(295, 650)`
  - **Archway:** `(500, 160)` (North rim)
  - **Obstacles:** `p1 (215, 615, w:54, h:54, h:90)`, `p2 (785, 615, w:54, h:54, h:90)`, `p3 (500, 500, w:62, h:62, h:92)`
  - **Pushable Sandstone Shutters (vertical inlaid rails):**
    - `s1`: `pos=0 (365, 455)` ↔ `pos=1 (365, 555)`, `w:92, h:24, height:86`
    - `s2`: `pos=0 (635, 455)` ↔ `pos=1 (635, 555)`, `w:92, h:24, height:86`
    - *(Moth push-out note: sliding `s1`/`s2` pushes moths along the panel normal without clipping them into central pillar `p3 (500, 500)` or across mirror hitboxes.)*
  - **Patrolling Brass Automaton:** `a1`: `[{x:305, y:345}, {x:695, y:345}]`, `r:23`, `height:110`, `speed: 74 px/s`, `loop: false`
  - **Tinted Glass:** Amber pane `g1: (460, 268) → (540, 268)` right before `b3` (optional `2×` harmonic flourish once unsealed!)
  - **Bronze Mirrors:** `m1 (285, 395, startDeg: 0)`, `m2 (715, 395, startDeg: 180)`
  - **Wax Seal:** `ws1 (500, 305, unlocks: 'b3', beamOnly: true)` (beneath a terracotta sun-hood — requires `m1` or `m2` reflected beam!)
  - **Vesper Bells:** `b1 (285, 255, beamOnly: true)`, `b2 (715, 255, beamOnly: true)`, `b3 (500, 230)` (sealed until `ws1` melts; once unsealed, accepts either a reflected mirror beam OR Amber direct-sun zone through `g1`!)
- **Intended Solution (Verified Synthesis):**
  1. Shelter near `s1` (`y = 455`), then **click or press `Space` on `s1` & `s2`** to slide them south (`y = 555`) — pulling their shadows away from `m1`/`m2` during southern sun angles while sculpting a continuous cool bridge across the central floor between `p1`, `p3`, and `p2`!
  2. Verified rays: `m1` at `0°` (`sun = 20°–25°`) or `22.5°` (`sun = 65°`) melts **`ws1 (500, 305)`** (14 valid continuous windows; symmetric mirror `m2` also hits `ws1`!), unsealing `b3`.
  3. Turn `m1` (`315°` at `sun=0°` or `337.5°` at `sun=45°`) into `b1`, and `m2` into `b2`; sweep sun south through Amber pane `g1` onto `b3` for instant `2×` ringing!
  4. Catch `a1`'s moving east-west shadow bridge across the northern plaza to slip into Archway `(500, 160)`.
- **Mastery Targets:** *Swift Solstice* (`≤ 92s`, `≤ 4.5` rotations).

### Chapter 8 — *The Shattered Gnomon* (Copper Eclipse Finale)
- **Epigraph:** *"Three stolen beams, one broken spire — hold fast until dusk brings peace."*
- **Palette (Copper Eclipse):** Sun wash `hsl(24, 64%, 64%)` · Floor `hsl(32, 34%, 74%)` · Shadow `hsl(208, 22%, 20%)` (`α=0.64`).
- **Elevation / Start Sun:** `24°` (`90h` shadow = `202.1px` — sweeping eclipse cover!) · `startSunDeg = 270°` (North → central pedestal casts long South refuge).
- **Exact Layout (Circular Observatory):**
  - **Moth Spawn (shaded behind central pedestal `p1` at `270°`):** `(482, 605)`, `(500, 620)`, `(518, 605)`
  - **Chime Spawn:** `(500, 610)`
  - **Archway:** `(500, 160)` (North Summit Gate)
  - **Obstacles:** Central Shattered Gnomon Pedestal `p1 (500, 500, w:64, h:64, h:90)`, flanking corner piers `p2 (310, 365, w:52, h:52, h:88)` & `p3 (690, 365, w:52, h:52, h:88)`, southern refuge wall `p4 (500, 735, w:76, h:34, h:88)`
  - **Veridian Sanctuary Pane:** `g1: (455, 655) → (545, 655)` (bright emerald emergency cooling bay during Solar Flares!)
  - **Orbiting Brass Automatons (counter-phased square loop around pedestal, `185px` offset, `>= 55px` clear of receivers):**
    - `a1`: `[(315,500), (500,315), (685,500), (500,685)]`, `r:22`, `h:110`, `speed: 62 px/s`, `loop: true`
    - `a2`: `[(685,500), (500,685), (315,500), (500,315)]`, `r:22`, `h:110`, `speed: 62 px/s`, `loop: true`
  - **Three Converging Mirror-Arms:** `m1 (500, 235, startDeg: 67.5)`, `m2 (270, 635, startDeg: 0)`, `m3 (730, 635, startDeg: 180)`
  - **Three Great Bell Armature Receivers (ringing the shattered gnomon):** `b1 (500, 422, beamOnly: true)`, `b2 (432, 539, beamOnly: true)`, `b3 (568, 539, beamOnly: true)` (all three crowned with terracotta sun-hoods — each requires its dedicated outer Mirror-Arm!)
  - **Solar Flare Schedule:** `flareCooldown = 9.5s`, telegraph ring = `2.2s` (`flareWarning`), active flare = `1.8s` (`FLARE_HEAT_RATE = 0.90/s`).
- **Intended Solution (Verified 74–77 Continuous Sun Windows per Arm):**
  - Tuck the flock beneath `p1`, `p2`, `p3`, `a1`/`a2`, or inside **Veridian Sanctuary `g1`** whenever the contracting copper flare ring warns of an incoming pulse!
  - Between flares, pivot the Horizon Ring and snap each Mirror-Arm onto its matching Gnomon Receiver:
    - `m1 → b1`: e.g. `mirrorDeg = 45°` (`sunDeg ≈ 0°`) or `135°` (`sunDeg ≈ 180°`) — **77 verified windows!**
    - `m2 → b2`: e.g. `mirrorDeg = 0°` (`sunDeg ≈ 22°`) or `270°` (`sunDeg ≈ 210°`) — **74 verified windows!**
    - `m3 → b3`: e.g. `mirrorDeg = 292.5°` (`sunDeg ≈ 6°`) or `202.5°` (`sunDeg ≈ 195°`) — **74 verified windows!**
  - As each receiver reaches `100%`, it **locks permanently** and projects a golden harmonic arc into the broken central bronze gnomon. When the 3rd arm locks, **the Great Gnomon re-forges whole**, Solar Flares extinguish permanently (**`flareActive` and `flareWarning` reset/pause cleanly to `false` on Chapter Clear / Victory so escaping moths cannot be scorched post-reforge**), cool twilight olive petals fall across the courtyard, and the surviving moths glide north into Archway `(500, 160)` for the **Victory Epilogue & Solstice Star-Chart**.
- **Mastery Targets:** *Swift Solstice* (`≤ 110s`, `≤ 5.0` rotations).

---

## 7. Visual Art Direction & Anti-Cliché Design System

### 7.1 Curated HSL Color Palette Table
All surfaces draw from warm coastal Mediterranean architecture and letterpress engraving (strictly **zero** neon glows, **zero** purple-on-dark):

| Token Name | HSL Value | Role |
|---|---|---|
| `--color-sea-outer` | `hsl(202, 26%, 64%)` | Outer coastal sea wash beyond the monastery rim |
| `--color-parchment` | `hsl(36, 36%, 88%)` | Translucent parchment UI overlay sheets & outer mat |
| `--color-travertine-lit` | `hsl(40, 44%, 83%)` | Sunlit courtyard flagstones (base luminance) |
| `--color-travertine-alt` | `hsl(37, 36%, 76%)` | Per-stone ashlar value variation |
| `--color-mortar` | `hsl(33, 22%, 62%)` | Hand-jittered mortar crevices & bevel lips |
| `--color-shadow-cool` | `hsl(208, 28%, 27%)` | Unified cast shadows (`~0.58` alpha + stipple engraving) |
| `--color-terracotta` | `hsl(18, 48%, 52%)` | Wall caps, roof copings, wax seal body |
| `--color-olive-lit` | `hsl(86, 22%, 38%)` | Swaying olive canopy sunlit leaf clusters |
| `--color-olive-shade` | `hsl(92, 24%, 24%)` | Olive canopy recessed leaf undersides |
| `--color-brass-lit` | `hsl(42, 62%, 52%)` | Horizon Ring, mirrors, bell rims, automaton domes |
| `--color-brass-aged` | `hsl(36, 48%, 34%)` | Aged brass bevels, detent notches, mirror backing |
| `--color-moth-wing` | `hsl(45, 78%, 94%)` | Papery Noctiluca Ink-Moth wings |
| `--color-moth-core` | `hsl(35, 88%, 62%)` | Warm tallow lantern core & sunlit dust motes |
| `--color-veridian` | `hsl(156, 38%, 46%)` | Veridian cooling conservatory glass & sanctuary zone |
| `--color-amber-glass` | `hsl(34, 82%, 58%)` | Amber focusing conservatory glass (`2×` charge) |
| `--color-cistern` | `hsl(192, 34%, 52%)` | Shallow reflective cistern water pools |
| `--color-ink` | `hsl(28, 24%, 18%)` | Espresso-walnut UI ink typography & crisp hairlines |
| `--color-flare-copper` | `hsl(18, 76%, 54%)` | Ch. 8 Solar Flare warning ring & copper glaze |

### 7.2 Procedural Offscreen Textures (`src/render/textures.js`)
Generated **once** at startup or chapter load using deterministic seeded noise — zero runtime lag, zero flat fills:
1. **Travertine Limestone Grain (`256×256` tileable pattern):** Layered value noise + warm mineral flecks + tiny fossil pores (`alpha 0.06–0.12`).
2. **Staggered Hand-Jittered Ashlar Flagstones (baked per chapter onto `floorCanvas`):** Concentric coursed limestone arcs with slight per-stone HSL shifts, rounded corner bevels, soft mortar crevices, and faint carved Roman solstice compass rings (**never** a uniform graph grid!).
3. **Brushed Brass Texture (radial hairline arc strokes):** Concentric micro-scratches around the Horizon Ring, bell housings, mirror frames, and automaton domes.
4. **Woodcut Shadow Stipple Mask (`128×128` pattern):** Fine diagonal engraving hatches & subtle dots composited strictly *inside* the union shadow mask at `7%` opacity so shadows read like handcrafted etching plates.
5. **Parchment Paper Grain (`128×128` overlay):** Delicate fibrous flecks layered over the entire frame at `4.5%` opacity for unified printmaking warmth.
6. **Pre-rendered Radial Soft Glow Stamps:** Replaces slow `ctx.shadowBlur` calls with cached `64×64` radial gradient stamps for moth tallow cores, bell rings, and dust motes (locked 60 FPS even under software Chromium!).
7. **Viewport Vignette Cache:** Soft warm-sepia coastal vignette rebuilt only on resize.

### 7.3 7-Layer Canvas 2D Compositing Stack
Every frame begins with `ctx.setTransform(dpr, 0, 0, dpr, 0, 0)` (`dpr = Math.min(window.devicePixelRatio || 1, 2)`):
- **Layer 0 — Coastal Horizon Backdrop:** Soft radial sea wash (`--color-sea-outer`) blending smoothly into warm parchment edge framing and chapter-specific sun-angle atmospheric warmth.
- **Layer 1 — Baked Courtyard Floor & Recessed Features:** Cached `floorCanvas` (ashlar stones, carved sundial arcs, brass rail tracks for automatons & shutters, bronze wax-seal conduits) + live animated Cistern water pools (ripples + specular sky glints).
- **Layer 2 — Unified Union Shadow Pass & Tinted Glass Zones:** Offscreen `shadowCanvas` containing ALL `getShadowPrimitives` rendered solid once and composited **once** at chapter shadow alpha + woodcut stipple mask — followed by translucent **Veridian / Amber** projected glass trapezoids.
- **Layer 3 — Optical Beams & Sunlit Dust:** Tapered reflected mirror shafts (`gold`, `veridian`, `amber`) with scrolling additive shimmer motes and cistern caustic sparkles where rays cross water.
- **Layer 4 — 2.5D Extruded Architecture & Ground Entities:** Sunlit walls, limestone obelisks, sliding sandstone shutters, brass mirrors (with specular chevrons & click detent handles), Vesper Bells (with harmonic progress rings), wax seals, and patrolling brass automatons — each drawn with subtle sunward bevel highlights and vertical height extrusion.
- **Layer 5 — Living Actors & Canopy Layer:** Contact shadows, Keeper's Chime beacon + delicate pulse ring, animated fluttering **Ink-Moths** (with diegetic radial heat arcs & wing-shiver), swaying scalloped **Olive Canopies** (gentle sinusoidal breeze displacement so canopies float overhead cleanly!).
- **Layer 6 — Horizon Ring, Particles & Post-Process:** Outer brushed-brass **Horizon Ring** with engraved cardinal glyphs (`N E S W`), draggable sun medallion handle, pooled particle buffer (`512` preallocated slots: sunlit dust motes, olive petals, wax drips, water splashes, ember sparks), Ch. 8 contracting flare warning ring, cached vignette, and ultra-light parchment grain.

### 7.4 Micro-Animations & Tactile Game Feel
- **Sun-Medallion Spring:** Dragging or tapping the brass ring imparts subtle glint sweep and crisp `10°` brass detent tick ticks.
- **Bell Awakening:** `65ms` micro-hit-stop on final bell completion, expanding brass shockwave, subtle camera trauma shake (`trauma²`), and 18–26 drifting olive petals.
- **Moth Breathing & Flutter:** Wing frequency scales smoothly from calm `4 Hz` (cool shade) → agitated `11 Hz` (high heat or Chime Call burst).
- **UI Transitions:** Smooth `180–240ms ease-out` `opacity` + `translateY(6px)` transitions on parchment overlays; strictly respects `@media (prefers-reduced-motion: reduce)`.

### 7.5 Offline-Safe Typography (ZERO External Font Requests)
Grounded directly in fonts verified installed on the Linux VM (`Bitstream Charter`, `Liberation Serif`, `Liberation Sans`, `Liberation Mono`) plus macOS/Windows system equivalents — zero Google Fonts `<link>` requests, zero FOIT, 100% `file://` offline fidelity:

```css
--font-display: "Iowan Old Style", "Palatino Linotype", "Bitstream Charter", "Liberation Serif", Georgia, serif;
--font-ui: "Avenir Next", "Segoe UI", "Liberation Sans", "DejaVu Sans", system-ui, sans-serif;
--font-mono: "Liberation Mono", "DejaVu Sans Mono", ui-monospace, monospace;
```
- **Title `<h1>`:** Letterpress uppercase display serif, `letter-spacing: 0.16em`, `font-size: clamp(2.2rem, 5.5vw, 4.2rem)`, flat espresso-walnut ink (`--color-ink`).
- **HUD Counters:** Crisp `tabular-nums` mono/sans numerals to eliminate layout jitter as timers count up.

### 7.6 Anti-Cliché Design Audit (Explicit Zero-Tolerance Verification)
| Forbidden Cliché | Audit Check for *NOONMARK* |
|---|---|
| Purple-on-dark color scheme | **PASS — ZERO.** Warm sunlit Mediterranean travertine, sea-blue, olive, terracotta, and brushed brass. Cool shadows are strictly coastal slate-blue (`hue 198–210°`, zero violet/purple). |
| Glowing colored border accents | **PASS — ZERO.** Clean single `1px` espresso-ink or aged-brass hairline borders; zero neon/outer colored box-shadow glows. |
| Grid-line backgrounds | **PASS — ZERO.** Organic staggered ashlar courtyard arcs and smooth coastal sea wash. |
| Headline biscuit pills / pulsing dots | **PASS — ZERO.** Pure carved-serif `<h1>NOONMARK</h1>` over live courtyard diorama with italic subtitle — no rounded pill badges above headlines. |
| Gradient keyword text fills | **PASS — ZERO.** Solid espresso-walnut letterpress ink on all headings and UI text. |
| Over-nested cards / dashboard bloat | **PASS — ZERO.** Minimal floating corner HUD pips (`chapter`, `moths`, `bells`, `time` + 4 icon buttons) and flat single-layer parchment sheets for overlays. |
| Textureless flat fills / placeholders | **PASS — ZERO.** Every surface pairs directional HSL shading with cached procedural grain, mortar bevels, stipple engraving, and contact shadows. |

---

## 8. Procedural Web Audio Design

Zero external audio files; synthesized entirely via Web Audio API inside `src/audio/synth.js`:

### 8.1 Bus Architecture & Safety
```text
[Voices & Ambience] → masterGain → DynamicsCompressorNode (threshold: -12 dB, ratio: 6, attack: 0.004, release: 0.18) → ctx.destination
```
- **Lazy Unlock:** `AudioContext` initializes inside the first user gesture (`pointerdown` / `keydown` / `#btn-start`) wrapped in `try/catch`; if unavailable or blocked (e.g., strict headless environments), silently degrades to a clean no-op interface with **zero uncaught errors**.
- **Smooth Mute Ramp:** `masterGain.gain.setTargetAtTime(muted ? 0 : 0.72, ctx.currentTime, 0.02)` prevents clicks/pops. Automatically ducks ambience to `0.15×` when paused or hidden.
- **Per-Channel Cooldowns:** `45–60ms` minimum re-trigger interval prevents harsh buzzing during continuous drags or contact.

### 8.2 Procedural Foley & Musical Recipes
| Sound Event | Synthesis Method | Musical / Tactile Role |
|---|---|---|
| **Ambient Solar Drone** | Crossfaded triangle + sine chord bed through warm low-pass filter (`260–540 Hz` modulated by `sin(sunAngle)`) | Warm low fifths at Dawn → open bright triad at Noon → nostalgic Lydian hush at Dusk |
| **Brass Ratchet Tick** | Short band-pass filtered noise burst (`2.8 kHz`, `18ms`) + tiny metallic ping (`1.4 kHz`) | Fires softly every `10°` crossed while rotating the Horizon Ring |
| **Chime Call Pulse** | Pure sine fundamental + `2.76×` harmonic bell overtone, slow `0.7s` exponential decay | Reassuring hand-bell beckon (`Space`) |
| **Papery Wing Flutter** | Soft modulated pink-noise puff (`900–2400 Hz`, `70ms`, pitch-jittered `±8%`) | Subtle alive cue during flock sprint & shade-rim hesitation |
| **Ember Sizzle Warning** | Filtered crackle noise (`3.4 kHz`) scaled smoothly as `heat > 0.65` | Urgent tactile warning before a moth is scorched |
| **Mirror Detent Click** | Crisp dual-sine brass clack (`620 Hz` + `1180 Hz`, `35ms`) | Satisfying mechanical feedback per `22.5°` snap |
| **Shutter Stone Scrape** | Low band-pass pink noise sweep (`220 → 380 Hz`, `380ms`) | Heavy carved sandstone sliding across bronze rails |
| **Wax Seal Melt** | Gentle hiss crackle + warm rising pop on unlock | Melts crimson wax and signals linked lock opening |
| **Cistern Water Splash** | Soft resonant sine pitch-drop (`580 → 260 Hz`) + tiny bubble blip | Tactile cue when moths shy away from basin rim |
| **Vesper Bell Ring (Lydian)** | **FM Harmonic Bell** (`C4` Lydian scale: `F4, G4, A4, B4, C5, D5, E5` ascending per bell/chapter), `modRatio = 2.0 / 3.5`, `1.8s` shimmer tail | Signature emotional payoff as each bell awakens |
| **Solar Flare Warning & Surge** | Deep low-brass sawtooth-filtered swell (`110 → 165 Hz`) rising over `2.2s` telegraph → warm roar filter sweep during `1.8s` flare | Unmistakable rhythmic climax cue in Ch. 8 |
| **Great Gnomon Re-Forge Chord** | Full 4-voice Lydian arpeggiated FM fanfare (`F4–A4–C5–E5–G5`) | Emotional triumph closing the campaign |

---

## 9. Technical Architecture, Data Model & Packaging

Matches `/home/antigravity/PROJECT.md` exactly so downstream M2–M4 workers execute cleanly with zero merge conflicts.

### 9.1 Modular Source Layout & Zero-Dep Single-HTML Packaging
- **Source:** Modular ES modules under `/home/antigravity/src/` (`sim/`, `render/`, `audio/`, `platform/`, `styles/`, `template.html`, `main.js`).
- **Bundler:** Zero-dependency `/home/antigravity/scripts/build.mjs` (~100 lines, runs in `<100ms` under Node 22) transforms all relative ESM imports into a **scoped module-registry classic IIFE** (zero top-level symbol collisions, zero `<script type="module">` `file://` CORS issues!), inlines `tokens.css` + `main.css` into `<style>`, writes `/home/antigravity/index.html`, and validates inline JS syntax + zero external `http(s)://` URLs.

### 9.2 Pure Headless Simulation Contract (`src/sim/`)
- **Strictly Forbidden Inside `src/sim/`:** `window`, `document`, `HTMLElement`, `CanvasRenderingContext2D`, `AudioContext`, `localStorage`, `performance`, `requestAnimationFrame`, and `Math.random()`.
- **Determinism:** Fixed `dt = 1/60s`, frame `dt` clamped to `<= 0.05s`, max `5` simulation steps per render frame, seeded **`mulberry32`** PRNG stored on `state.rngState`.
- **Bounded Event Queue:** `stepGame(state, input, dt)` emits semantic events (`{ type, x, y, intensity, meta }`, capped at `64/tick`) drained once per frame via `drainEvents(state)` to drive audio, particles, and trauma shake.
- **Core Public API:**
  - `createInitialState(seed = 1337, savedProgress = null)` → `'title'` live diorama state
  - `loadChapterState(state, chapterIndex)` → clean reset preserving `savedProgress` & `muted`
  - `stepGame(state, input, dt)` → mutates state deterministically for 1 tick
  - `getShadowPrimitives(level, dynamicState, sunAngle)` → shared `{ polygons, circles, capsules }`
  - `isPointInShade(px, py, primitives)` → boolean
  - `castLightBeams(level, dynamicState, sunAngle, primitives)` → array of beam segments (`tint`, `power`, `bounceIndex`, `hitType`)
  - `getReadOnlySnapshot(state)` → frozen JSON-serializable object exposed via non-configurable getter `window.__GAME_STATE__` (zero cheat/skip/mutator hooks!).

### 9.3 Exact Snapshot Schema (`window.__GAME_STATE__`)
```json
{
  "phase": "title | playing | paused | chapter_clear | victory | game_over",
  "tick": 0,
  "chapterIndex": 0,
  "chapterCount": 8,
  "chapterTitle": "Dawn Cloister",
  "sunAngle": 3.14159,
  "sunElevation": 26,
  "chime": { "x": 565, "y": 500 },
  "moths": [{ "id": "m1", "x": 590, "y": 480, "heat": 0, "alive": true, "rescued": false, "inShade": true, "cooling": false }],
  "bells": [{ "id": "b1", "x": 690, "y": 500, "charge": 0, "lit": false, "beamOnly": false }],
  "mirrors": [],
  "waxSeals": [],
  "shutters": [],
  "automatons": [],
  "archwayOpen": false,
  "flareActive": false,
  "flareWarning": false,
  "flareTimer": 0,
  "flareCooldown": 9.5,
  "score": 0,
  "totalMarks": 0,
  "chapterMarks": 0,
  "timeElapsed": 0,
  "sunRotations": 0,
  "paused": false,
  "muted": false,
  "viewport": { "w": 1280, "h": 720 },
  "dpr": 1
}
```
*(When populated: `mirrors` entries carry `{ id, x, y, angle }`; `waxSeals` entries carry `{ id, x, y, melted, beamOnly, meltProgress }`; `shutters` entries carry `{ id, x, y, w, h, pos }`; `automatons` entries carry `{ id, x, y, angle }`.)*

### 9.4 Persistence (`src/platform/storage.js`)
- Versioned key `noonmark_save_v1` storing `{ version: 1, highestUnlocked, chapterMarks: number[8], bestTimes: number[8], bestScore: number, muted: boolean }`.
- Every `getItem` / `setItem` wrapped in `try/catch` with schema validation and seamless in-memory fallback (works identically in strict private mode or sandboxed `file://` frames).

### 9.5 Semantic DOM ID Contract (`src/template.html`)
- `<canvas id="game-canvas" aria-label="Noonmark Sundial Courtyard">`
- Title: `#overlay-title`, `<h1 id="game-title">NOONMARK</h1>`, `#btn-start`, `#btn-continue`, `#btn-chapters-title`
- Minimal HUD: `#hud`, `#hud-chapter`, `#hud-moths`, `#hud-bells`, `#hud-time`, `#btn-restart`, `#btn-mute`, `#btn-pause`, `#btn-chapters`
- Overlays: `#overlay-pause` (`#btn-resume`, `#btn-restart-pause`, `#btn-chapters-pause`, `#btn-title-pause`), `#overlay-chapters` (`#chapter-list`, `#btn-chapter-0`..`#btn-chapter-7`, `#btn-chapters-close`), `#overlay-clear` (`#clear-title`, `#clear-marks`, `#clear-stats`, `#btn-next-chapter`, `#btn-replay-chapter`), `#overlay-victory` (`#victory-stats`, `#btn-play-again`, `#btn-victory-chapters`), `#overlay-gameover` (`#gameover-reason`, `#btn-retry`, `#btn-gameover-chapters`)
- Accessibility & Touch: `#aria-status` (`aria-live="polite"`), `#touch-controls` (`#btn-touch-sun-ccw`, `#btn-touch-sun-cw`, `#btn-touch-action`).

### 9.6 Verification & Testing Strategy
1. **Build Integrity (`tests/build.test.mjs`, via `node --test`):** Zero external URLs, zero `<script type="module">` file imports, valid inline JS syntax, unique DOM IDs, single `<h1>`.
2. **Headless Simulation Suite (`tests/sim.test.mjs`, via `node --test`):** Deterministic PRNG replay, shadow flip under `180°` sun rotation, mirror bounce cap at `maxBounces = 3` (facing mirrors never loop), Veridian cooling & Amber `2×` charge rates, Cistern transparency to beams / barrier to moths, Wax Seal melt-unlocks, Shutter sliding, Automaton shadow movement, Ch. 8 Solar Flare timing, Win/Lose/Restart state resets, and **geometric solvability invariant check for ALL 8 chapters**.
3. **Opaque-Box E2E Suite (`tests/e2e/`, Python Playwright `1.65.2` + Pillow `13.0.0`):** Loads both `file:///home/antigravity/index.html` and local HTTP server; asserts zero console/page errors and zero failed requests; drives real keyboard, mouse drag/wheel, and touch inputs; verifies pixel deltas on canvas, progression, pause/blur auto-pause, mute, instant restart, responsive layout (`1280×720` & `390×844`), and captures screenshots for human/agent visual audit via `view_file`.

---

## 10. Win/Lose Conditions, Scoring & UI Flow

### 10.1 Explicit Finite State Machine
```text
  [title] ──(#btn-start / #btn-continue)──► [playing] ◄──(#btn-resume / P / Esc)──► [paused]
                                                │
                  ┌─────────────────────────────┼─────────────────────────────┐
                  ▼                             ▼                             ▼
           (All bells lit               (Ch. 8 cleared                (All 3 moths
            & ≥1 moth rescued)           & Great Bell re-forged)       scorched: alive=0)
                  │                             │                             │
           [chapter_clear]                  [victory]                    [game_over]
         (#btn-next-chapter)            (#btn-play-again /              (#btn-retry / R)
                  │                    #btn-victory-chapters)                 │
                  └───────────────────────► [playing] ◄───────────────────────┘
```
- **Title Live Diorama:** Behind `#overlay-title`, Chapter 1's travertine courtyard runs gently alive — the sun drifts slowly along a soft morning arc, olive canopies sway, motes glimmer, and moths shiver quietly in the sweeping shade.
- **Window Blur / Hidden Auto-Pause:** Transitioning away from the tab while `'playing'` automatically sets `'paused'` and clears all held keys so players never return to scorched moths.
- **Instant Zero-Leak Restart:** Pressing `R` or `#btn-restart` resets the current chapter in `<50ms` via `loadChapterState`, clears input buffers, drains stale events, resets particle pools, and zeroes camera trauma.

### 10.2 Scoring & 3 Mastery Marks per Chapter
Each chapter awards up to **3 Brass Mastery Marks** (persisted cumulatively, max `24` across the campaign):
1. **Archway Reached** (`+1 Mark`): All Vesper Bells lit and `≥ 1` living Ink-Moth exits through the open Cloister Archway.
2. **Unbroken Flock** (`+1 Mark`): All `3 / 3` Ink-Moths rescued safely.
3. **Swift Solstice** (`+1 Mark`): Cleared within the chapter's **Par Time** AND **`≤ Par Sun Rotations`** target.

**Numeric Chapter Score Formula** (displayed in `#clear-stats` and summed into `#victory-stats`):
$$\text{Chapter Score} = 500 + (\text{mothsSaved} \times 300) + (\text{bellsLit} \times 150) + \max\bigl(0,\; \lfloor(\text{parTime} - \text{timeElapsed}) \times 10\rfloor\bigr) + (\text{marksEarned} \times 250)$$

- **Chapter Clear (`#overlay-clear`):** Clean parchment sheet displaying chapter Roman numeral, glowing ink-etched Mastery Marks (`◆ ◇`), score, saved moths, elapsed time, sun turns, `#btn-next-chapter`, and `#btn-replay-chapter`.
- **Victory Epilogue (`#overlay-victory`):** Celebratory solstice star-chart card celebrating Inez's restored Great Gnomon, total Mastery Marks (`/ 24`), cumulative score, best times, `#btn-play-again`, and `#btn-victory-chapters`.
- **Dusk Curtain (`#overlay-gameover`):** Compassionate twilight parchment card stating exact cause (`"The last Ink-Moth was overcome by the noon glare"`), bells awakened so far, instant `#btn-retry` (`R`), and `#btn-gameover-chapters`.

---

## 11. Preliminary Achievability Self-Check Table

### 11.1 Audit of All 12 Engineering Risks (from Explorer 3)

| # | Trap / Risk | Concrete Mitigation in *NOONMARK* | Status |
|---|---|---|---|
| 1 | **Scope creep** | Tight single-verb core (*rotate sky + beckon flock*), data-driven levels (`src/sim/levels.js`), zero RPG bloat/cutscenes. 8 compact courtyard puzzles share **one unified entity schema** (no custom per-chapter win scripts — even Ch. 8's 3 mirror-arms reuse `state.bells`). | ✅ Controlled |
| 2 | **Unreachable / impossible level geometry** | All 8 chapters verified mathematically in Node before spec lock-in: all 24 moth spawns (center + full `MOTH_R = 9` rim) strictly shaded at `startSunDeg`, non-archway entity centers inside `r ≤ 350` (Archways embedded flush on `COURTYARD_R = 370`), zero unguarded direct-sun auto-clears in Ch. 3–8 via `beamOnly: true` terracotta sun-hoods, Ch. 8 automaton loop `≥ 55px` clear of all receivers (`185px` offset), and continuous ray-bounce windows confirmed (`14` windows in Ch. 4/7; `74–77` per arm in Ch. 8). Re-enforced automatically in `tests/sim.test.mjs`. | ✅ Verified |
| 3 | **Physics tunneling / frame-rate drift** | Fixed `1/60s` simulation step, `dt <= 0.05s` clamp, max `5` substeps/frame, analytical ray-segment math, circle-vs-rect normal sliding (zero rigid-body piles). | ✅ Designed |
| 4 | **Canvas lag from runtime textures or `shadowBlur`** | Procedural travertine, flagstones, stipple, and vignette baked **once** onto offscreen canvases; soft glows use cached radial stamps (zero `ctx.shadowBlur` in loops); union shadow pass draws ~10–18 primitives/frame (`<2ms`). | ✅ Designed |
| 5 | **Offline / `file://` failures** | Scoped classic IIFE bundle via `scripts/build.mjs` → `/home/antigravity/index.html`; **zero** external font URLs, images, audio, or `<script type="module">` imports. | ✅ Verified |
| 6 | **Visual flatness or forbidden UI clichés** | Full Mediterranean HSL palette, 7-layer compositing, engraving stipple, contact shadows, olive petal bursts; explicit zero-tolerance audit (§7.6) passes all 7 anti-cliché rules. | ✅ Verified |
| 7 | **Soft-locks, stuck keys, leaky restarts** | Explicit 6-phase FSM, blur/hidden auto-pause + input clear, single rAF guard, `AbortController` listener cleanup, pure `loadChapterState()` reset, forgiving partial bell decay (`-0.06/s`), non-blocking Ch. 8 sequential arm locking. | ✅ Designed |
| 8 | **Untestable coupling or integrity violations** | Pure DOM-free `src/sim/` tested via `node --test`, read-only `window.__GAME_STATE__` getter (zero cheat hooks), opaque-box Playwright real-input E2E verification. | ✅ Designed |
| 9 | **Cramped HUD / broken mobile viewport** | Edge-anchored minimalist corner HUD, `clamp()` typography, `100dvh`, `safe-area-inset-*`, responsive `#touch-controls` bar for narrow/coarse viewports, verified at `1280×720` and `390×844`. | ✅ Designed |
| 10 | **Headless browser audio exceptions** | Lazy `AudioContext` inside `try/catch`, safe silent no-op fallback, `DynamicsCompressorNode`, per-channel cooldowns, pop-free `setTargetAtTime` mute ramp. | ✅ Designed |
| 11 | **Bundler symbol collisions or broken inline JS** | Scoped CommonJS-style closure registry inside IIFE in `scripts/build.mjs` + syntax check + `tests/build.test.mjs` + `file://` Playwright boot test. | ✅ Designed |
| 12 | **Blind visual defects** | Automated Playwright screenshot capture across Title, Ch. 1, Ch. 3, Ch. 6, Ch. 8 Finale, Win, Lose, Pause, and Mobile (`390×844`), inspected directly via `view_file` + Pillow pixel assertions. | ✅ Planned (M5) |

### 11.2 Intentional Refinements Made vs. Explorer 2 Draft
1. **Strict Offline Font Stacks (Aligned with Explorers 1 & 3):** Replaced Explorer 2's external Google Fonts (`Cormorant Garamond`, `DM Sans`) with 100% offline system stacks matching verified installed Linux fonts (`Bitstream Charter`, `Liberation Serif`, `Liberation Sans`, `Liberation Mono`) so `/home/antigravity/index.html` makes **zero external HTTP requests**.
2. **Unambiguous Keyboard Controls:** Eliminated Explorer 2's overlap where `A/D` was suggested for *both* sun rotation and `WASD` movement. Locked cleanly to: **`WASD` / Arrow Keys** = Keeper's Chime; **`Q`/`E` (aliases `[`/`]`, `Z`/`X`)** = Sun rotation; **`Space`** = Chime Call / flip nearest mirror or shutter.
3. **Cistern Pool Barrier Semantics:** Rather than draining `heat` to represent wetness (semantic mismatch with `PROJECT.md`'s `moths[].heat`), Cistern Water Pools act as **solid dry-coping barriers for Ink-Moths** (with ripple splash feedback) while staying **100% transparent to sunlight & mirror beams**. This preserves clean simulation state, prevents accidental unfair drownings, and sharpens the spatial puzzle identity.
4. **Mirror Snap Increment (`22.5°` instead of `45°`):** Because optical reflection doubles mirror angle rotation (`2θ`), stepping mirrors by **`22.5°`** (16 detents) swings outgoing beams by exact **`45°`** increments — enabling clean cardinal and diagonal sightlines across every chapter.
5. **Ch. 8 Three-Arm Sequential Locking:** Because parallel sunlight hits differently positioned mirrors from distinct optimal sun angles, locking each of the 3 Gnomon Receiver Bells (`b1, b2, b3`) sequentially with a persistent **golden resonance arc** linking into the central broken gnomon delivers both genuine geometric solvability (`74–77` valid windows per arm) and the unforgettable visual climax of all three beams converging to re-forge the Great Bell.
6. **Ch. 1 Bell Starts in Shade & Ch. 4 Sightlines Cleared:** Placed Ch. 1's `b1` at `(690, 500)` inside the obelisk's initial east shadow (forcing the player to *discover* sun rotation instead of auto-charging frame 1) and nudged Ch. 4's north bell hoods `p4`/`p5` to `y = 215` so both mirrors have clean verified diagonal sightlines straight to `ws1 (500, 320)`.

---

## 12. Readiness Verdict
**APPROVED FOR M2–M5 IMPLEMENTATION.** Every mechanic is precisely specified, every chapter is geometrically solvable, every visual surface obeys anti-cliché craft standards, and the entire build executes offline with zero external dependencies.
