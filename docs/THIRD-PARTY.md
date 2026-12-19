# Third-party notices

## GorillaLocomotion (Gorilla Tag's movement)

The hand movement in `src/game/player.js` is a JavaScript port of `Player.cs` from GorillaLocomotion by Another Axiom, the movement
used in Gorilla Tag: https://github.com/Another-Axiom/GorillaLocomotion

```
MIT License

Copyright (c) 2021 Another-Axiom

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

The jump numbers (jump multiplier 1.1, top jump speed 6.5 m/s, 8 frames of velocity history, velocity limit 0.3 m/s) are set in
Unity's inspector rather than in that code, so they are the values Gorilla Tag is commonly known to ship with.

## Libraries bundled into the game

- Three.js (MIT, Copyright 2010-present three.js authors): https://github.com/mrdoob/three.js
- Trystero (MIT, Copyright Dan Motzenbecker): https://github.com/dmotz/trystero

Their notices are kept at the end of the built `game.js` / `index.html`.

## Build and test tools (not shipped)

esbuild, IWER (Meta's WebXR emulator), Playwright and ws, all used only on the build machine.
