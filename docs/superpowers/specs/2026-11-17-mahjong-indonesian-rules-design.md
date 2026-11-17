# Design Document: Indonesian Mahjong Web Game ("Mahcok")

**Date:** 2026-11-17  
**Status:** Draft / Pending Approval  
**Topic:** Web-based Indonesian Mahjong game supporting Singleplayer (vs Bots) and real-time Multiplayer across desktop and mobile devices.

---

## 1. Intent & The "Why"
Traditional Indonesian Mahjong ("Mahcok") has distinct local rules (notably adapted 3-player and 4-player formats, omission of flower tiles in casual play, and specific meld/claim dynamics). Friends and families often want to play casually together across different devices (phones, tablets, PCs) without friction: no mandatory account registrations, no gambling/real-money chips, and no cumbersome waiting times.

This project delivers a responsive, accessible, cross-platform web game where players can:
1. Practice solo against intelligent Bot AI with zero latency.
2. Create private rooms to play with friends using a simple Room Code / link.
3. Enjoy an authentic Indonesian rule-set featuring snappy auto-claims (Auto-Pass and Auto-Hu) and relaxed session win counters.

---

## 2. Goals, Non-Goals, and Anti-Goals

### Goals
- **Authentic Indonesian Mahjong Rules**:
  - **4-Player Mode**: 136 standard tiles (Tong/Dots, Tiao/Bamboo, Wan/Characters, Winds, Dragons). No flower/season tiles. Chow permitted strictly from the left player.
  - **3-Player Mode**: 100 tiles (Wan 1–9 completely removed). Chow is disabled; only Pong and Kong are allowed.
  - **Dealer & Wall Setup**: Virtual dice roll determining the initial dealer (East / Tong) and cutting point on the tile wall (counter-clockwise).
  - **Deal & Turn Cycle**: 13 tiles per player (14 for the dealer, who immediately discards). Turn progression runs counter-clockwise.
  - **Winning Condition (Hu)**: Standard 4 melds (Chow/Pong/Kong) + 1 Pair (Mata).
  - **Score / Tai (Fa) Calculation**: Transparent calculation of Tai points (matching seat/round winds, dragons, All-Pong, clean suit hands) displayed upon victory for fun and bragging rights.
- **Snappy Gameplay Automations**:
  - **Smart Auto-Pass**: If a player cannot perform a valid Pong or Chow, they are automatically bypassed with zero delay.
  - **Targeted Claim Window**: Only eligible players receive the claim prompt ([Pong] / [Chow]) with a 5–8 second countdown.
  - **Instant Auto-Hu**: When any player achieves a winning tile (via Tsumo or Ron), the system automatically locks the victory and displays the round summary.
- **Seamless Player Experience**:
  - First-time nickname prompt saved to browser `localStorage` (no account signup).
  - Edit/change nickname button accessible at any time.
  - Singleplayer mode: Instant game start vs Bot AI.
  - Multiplayer mode: Private room creation (Host selects 3P or 4P), shareable 4–6 digit Room Code or URL.
  - Host capability to fill remaining empty seats with Bot AI.
  - Discard turn timer: 15–20s in multiplayer; untimed in singleplayer.
  - Session win tracker: Simple win counts (e.g. "Player A: 1 Win"), resetting to 0 when the room or session restarts.
- **Cross-Platform Responsive Design**:
  - Flawless play on Desktop (mouse/keyboard), iPad/tablets, and smartphones (touch-friendly, adaptive tile scaling).

### Non-Goals
- Real-money gambling, virtual currency stores, microtransactions, or persistent betting chips.
- Mandatory user authentication, social logins, or persistent profile databases.
- Global matchmaking queues or ELO rating systems (casual private room and solo focus).
- Support for complex regional tile sets like animal/flower tiles (explicitly excluded).

### Anti-Goals
- **Information Leakage**: Multiplayer clients must never receive hidden opponent hand tiles over WebSocket messages before the round concludes.
- **Sluggish Turn Pacing**: Ineligible players must never hold up the table during discard claim phases.
- **Mobile Clutter**: Controls and 14-tile hands must not overflow or become un-tappable on mobile viewports.

---

## 3. Approaches Considered

### Approach 1: Full-stack TypeScript (React + Tailwind CSS + Node.js Socket.io) — **[SELECTED]**
- **Description**: Monorepo with a shared pure-TypeScript rules engine (`mahjong-core`). The frontend is a responsive React SPA built with Vite and Tailwind CSS. The backend is a lightweight Node.js server running Socket.io for authoritative room and state management.
- **Trade-offs**: Singleplayer runs entirely client-side with zero server overhead. Multiplayer is authoritative, preventing cheating and desyncs. Requires a simple Node.js host for multiplayer sessions.
- **Selection Reason**: Best balance of responsive DOM layout, crisp typography/tiles across high-DPI mobile screens, and secure authoritative multiplayer state.

### Approach 2: Pure Client-Side / Peer-to-Peer (WebRTC via PeerJS) — *[Rejected]*
- **Description**: No backend game server; Host's browser acts as the room coordinator.
- **Trade-offs**: Free static hosting, but unstable across mobile networks (NAT/firewall traversal issues) and high risk of session termination if the Host locks their phone screen.

### Approach 3: 2D Canvas Game Engine (Phaser.js / Pixi.js) — *[Rejected]*
- **Description**: Entire game table rendered via WebGL/HTML5 Canvas.
- **Trade-offs**: Great for custom physics/particles, but significantly more difficult to make responsive across heterogeneous mobile/tablet aspect ratios; tile glyphs often blur on Retina screens.

---

## 4. System Architecture & Components

```
+-------------------------------------------------------------+
|                      Shared Types & Engine                  |
|                      (`packages/engine` or `shared/`)        |
|  - Tile definitions (Tong, Tiao, Wan, Winds, Dragons)       |
|  - 3P / 4P Deck Generation & Wall Shuffling                 |
|  - Dice Roll & Deal Logic                                   |
|  - Meld Validators (Pong, Chow, Kong)                       |
|  - Winning Hand (Hu) Evaluator                              |
|  - Indonesian Tai / Fa Calculator                           |
|  - Bot AI Decision Logic (Heuristic / Greedy)               |
+------------------------------+------------------------------+
                               |
            +------------------+------------------+
            |                                     |
            v                                     v
+-----------------------+             +-----------------------+
|  Frontend (Client)    |             |  Backend (Server)     |
|  - React + Tailwind   |             |  - Node.js + Express  |
|  - Local Storage Nick |             |  - Socket.io Server   |
|  - Responsive Board   | <=========> |  - Room Manager       |
|  - Touch / Tap Handler|  WebSocket  |  - Authoritative State|
|  - Singleplayer Mode  |             |  - Turn & Claim Timers|
|    (Runs local engine)|             |  - Bot Coordinator    |
+-----------------------+             +-----------------------+
```

### 4.1. Tile Representation & Indexing
Every tile is modeled with a clean string/object identifier:
- **Tong (Dots / Biji)**: `tong-1` through `tong-9` (4 copies each = 36 tiles)
- **Tiao (Bamboo / Bambu)**: `tiao-1` through `tiao-9` (4 copies each = 36 tiles)
- **Wan (Characters / Karakter)**: `wan-1` through `wan-9` (4 copies each = 36 tiles, completely filtered out in 3-Player mode)
- **Winds (Angin)**: `wind-east` (Dong/Tong), `wind-south` (Nan), `wind-west` (Xi), `wind-north` (Bei) (4 copies each = 16 tiles)
- **Dragons (Naga)**: `dragon-red` (Hong Zhong), `dragon-green` (Fa Cai), `dragon-white` (Bai Ban) (4 copies each = 12 tiles)
- **Total**: 136 tiles in 4-Player mode; 100 tiles in 3-Player mode.

### 4.2. Rules Engine Details
1. **Dice Roll**: Two virtual 6-sided dice (sum 2–12).
   - Roll 1: Determines initial dealer (highest total = East).
   - Roll 2: Dealer rolls dice $D$. Wall break starts at counter-clockwise position $(D \bmod N)$ from right side of that wall segment.
2. **Deal**: 13 tiles dealt per player in batches of 4-4-4-1, with dealer receiving the 14th tile.
3. **Turn Cycle**:
   - Current player draws 1 tile (unless 1st turn of dealer, who starts with 14).
   - Check self-draw winning condition -> **Auto-Hu** triggers if True.
   - Player can declare **Concealed Kong** (4 identical tiles in hand) or **Promoted Kong** (draws 4th tile matching an exposed Pong) during their turn -> draws 1 replacement tile from the tail of the wall.
   - Player selects 1 tile to discard (or 15–20s timer auto-discards drawn tile).
4. **Claim Resolution Phase**:
   - On discard of tile $T$:
     - Check other players for Win condition -> **Auto-Hu** triggers with priority.
     - *Simultaneous Win Resolution (Head Bump)*: If two or more players complete Hu on the same discard, the player closest to the discarder in counter-clockwise turn order is awarded the win (*Head Bump / Atama-hane*).
     - Check players for **Pong** ($T \times 2$ in hand) or **Melded Kong** ($T \times 3$ in hand).
     - Check player to the immediate right (turn order left player's discard) for **Chow** (4-Player mode only).
     - If no player has valid claim -> immediately advance to next player turn (*Auto-Pass*).
     - If one or more players have valid claims -> start 5–8s countdown and show action overlay ([PONG], [KONG], [CHOW], [LEWAT / PASS]) only to eligible players.
     - Priority order: Hu > Pong/Kong > Chow.
     - *Kong Execution*: Claiming a Kong draws a replacement tile from the tail of the wall, followed by a regular discard.
5. **Winning Hand (Hu) & Tai Scoring**:
   - Valid hand: 4 sets (Chow or Pong or Kong) + 1 pair. (Note: Hand size expands by 1 for each Kong meld, up to 18 tiles; evaluator validates sets structurally).
   - Tai calculation items:
     - Base Win: 1 Tai
     - Seat Wind Pong/Kong: +1 Tai
     - Round/Table Wind Pong/Kong: +1 Tai
     - Dragon Pong/Kong (Red, Green, White): +1 Tai each
     - All Pong (Peng-peng-hu): +2 Tai
     - Clean Suit / Semi-clean (Ban Yi Se / Qing Yi Se): +2 to +4 Tai
     - Self-draw (Tsumo): +1 Tai
6. **Wall Exhaustion (Huang Zhuang / Seri)**:
   - When the live wall reaches 0 tiles and the final discard goes unclaimed, the round ends in a Draw (*Seri*).
   - Round Over modal displays "Ronde Seri (Huang Zhuang)", no player win count is incremented, and the dealer rotates to the next player.
7. **Dealer & Wind Progression**:
   - Dealer rotates counter-clockwise to the next player on the next round (except if East won, where East retains dealer / *Lian Zhuang*).
   - Current dealer always holds the East Seat Wind; other players' seat winds adjust relative to East for that round.
   - Table Wind defaults to East for casual session play.

---

## 5. User Interface & Responsive Design

### 5.1. Screens & Navigation
1. **Lobby / Home Screen**:
   - Header with Player Nickname & [Ganti Nama / Edit] icon button.
   - Quick Action: **[Main Sendiri / Singleplayer]** (modal to choose 3P or 4P).
   - Quick Action: **[Buat Room / Create Room]** (modal to choose 3P or 4P, generating a 5-character room code).
   - Quick Action: **[Gabung Room / Join Room]** (input code).
2. **Room Waiting Lobby (Multiplayer)**:
   - Displays Room Code and "Salin Link" (Copy Invite Link) button.
   - Seat list (3 or 4 seats).
   - For empty seats, Host has button: **[+ Tambah Bot AI]**.
   - Host has **[Mulai Permainan / Start Game]** button once all seats are filled (Human or Bot).
3. **Game Table Screen**:
   - **Center Table Area**: Discard pile with latest discarded tile highlighted; current turn indicator & countdown timer; round wind indicator.
   - **Opponents (Top / Left / Right)**: Avatar, nickname, tile count, revealed melds (Pong/Kong/Chow), win count.
   - **Player Hand (Bottom)**:
     - Revealed melds on the left/right.
     - Unrevealed concealed tiles neatly sorted by suit and number.
     - Newly drawn tile slightly offset to the right.
     - Tap/click once to select/raise, tap again or tap [Buang / Discard] button to discard.
   - **Claim Action Overlay**:
     - Large, prominent floating buttons: `[PONG]`, `[CHOW]`, `[LEWAT / PASS]`.
     - 5–8s visual countdown circle.
   - **Victory / Round Over Modal**:
     - Announcement banner ("Pemain X HU!" atau "Ronde Berakhir Seri / Huang Zhuang").
     - Revealed winning hand tiles with combination breakdown (jika ada pemenang).
     - Tai points breakdown table.
     - Session win leaderboard (e.g. "Budi: 2 Menang | Bot 1: 1 Menang").
     - **[Ronde Berikutnya]** button (Host triggers in MP, player triggers in SP).

---

## 6. What's Left to the Builder
The builder/implementer is responsible for:
- Monorepo folder organization (e.g., standard Vite + React in `client/` and Express/Socket.io in `server/`, with shared types in `shared/`).
- Heuristic Bot AI implementation: standard evaluation function (evaluating closeness to 4-melds-1-pair, discarding dead winds/isolated honors first, then isolated terminals 1/9).
- Clean SVG / CSS styling for Mahjong tiles that renders sharply across mobile viewports.
- Local sound effects synthesis or free royalty-free audio cues (tile drop, dice rattle, victory chime).
- WebSocket error handling (graceful player disconnect/reconnect sync).

---

## 7. Approval & Next Steps
Upon review and approval of this design document by the user, the next step is to invoke `superpowers:writing-plans` to generate the detailed, step-by-step TDD implementation plan.
