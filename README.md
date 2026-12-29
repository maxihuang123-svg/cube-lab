# Cube Lab

See what each turn of a 3×3 cube does. Start with a puzzle four moves from solved, step through an algorithm, or sample sticker colors from a photo.

**[Open Cube Lab](https://maxihuang123-svg.github.io/cube-lab/)** · [Download for offline use](https://github.com/maxihuang123-svg/cube-lab/archive/refs/heads/main.zip)

[![Cube Lab showing a four-move puzzle with the top layer ready to turn](docs/preview.png)](https://maxihuang123-svg.github.io/cube-lab/)

## Try it in 30 seconds

1. Press **Do U′**. Watch the top layer move counterclockwise as seen from above.
2. Drag the cube to look underneath. The camera moves independently of the face labels.
3. Press **Play** to finish the sequence. Use the back arrow to see exactly what the last move changed.

The starter uses the inverse of `U' R U2 R'` to scramble a solved cube. Choose **Start solved** to experiment from scratch. **Try the four-move puzzle** restores both the cube and the original sequence.

## Bring a picture

Choose **Add a picture** or paste a PNG, JPEG, WebP or BMP. Drag the numbered points to align the three visible faces. If the photo shows a single face, switch to **One face** and choose its orientation.

Check the sampled stickers before applying them. The reader samples colors from the aligned grids locally in your browser. Lighting can make white look gray or red look orange. Use the palette and the unfolded cube to correct individual stickers.

Gray stickers are unknown. Add one face at a time with **Keep colors on other faces** to fill in the rest. The simulator lets you explore incomplete or impossible arrangements. It does not search for solutions.

## Controls

| Input | Action |
| --- | --- |
| Drag or arrow keys | Orbit the cube |
| U, R, F, D, L, B | Turn the named face clockwise |
| Shift + face letter | Turn it counterclockwise |
| `R2` in an algorithm | Rotate the right layer 180° |
| Click a move in the sequence | Jump to the state just before that move |

Focus the cube before using keyboard turns. The animation respects reduced-motion preferences.

## Run locally

Download the ZIP, extract it and open `index.html`. The app needs no server, package installation, account or network connection. Photos stay in the current browser session.

[The model](cube-core.js) stores each sticker’s position and normal as integer vectors. The renderer interpolates a moving layer, then commits the exact quarter turn. The picture reader uses a projective grid to sample each sticker even when the face is tilted.

Run the model tests with Node.js 20 or newer.

```sh
node --test tests/core.test.cjs
```

[MIT license](LICENSE)
