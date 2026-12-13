# Arcade art credits

The reference screenshots guide composition; neither ships in the app. Art loads from `public/arcade`, not a third-party CDN.

| Shipped work | Artist, source and terms |
| --- | --- |
| Waving attendant | **Tomás Laulhé (Quaternius)**, with facial targets and glTF conversion by **Don McCurdy**. [RobotExpressive model and CC0 notice](https://github.com/mrdoob/three.js/tree/r187/examples/models/gltf/RobotExpressive). The 463,988-byte GLB retains its skeleton and Wave clip. SHA-256: `047f5e5fb3bb6d378bd1df16ca6137f2a596c99b3a1b5690b4020c05aaf6f319`. |
| Forest | [Poly Haven, Mossy Forest](https://polyhaven.com/a/mossy_forest), [CC0](https://polyhaven.com/license). The source script checks the original 1K HDR checksum and projects a local WebP for the entrance. |
| Joystick, trophy and station art | [Microsoft Fluent Emoji, 3D artwork](https://github.com/microsoft/fluentui-emoji/tree/1ffb34c752ecf5d402f04cfb4b392c77f57c54bc), [MIT notice](../public/licenses/fluent-emoji.txt). The trophy marks standings; the cabinet windows use the game cover renders. |
| Whot room | Original Three.js tabletop, woven-cloth texture, brass inlays, card faces and the engraved back in `public/arcade/whot-back.svg`. The same back goes on every hidden card. Shuffle and deal sounds are synthesized, not sampled. |
| Portal shell, aperture, game covers and Whot faces | Original scene geometry, materials, effects and card artwork for this project. The four cover images and fallback poster are rendered from the same Three.js scene tools. No component of the former terrain pack is shipped. |
| Type | Self-hosted [Fredoka](https://fontsource.org/fonts/fredoka) and [Nunito](https://fontsource.org/fonts/nunito) for the house; [Cinzel](https://fontsource.org/fonts/cinzel) for the Whot table. OFL notices are in `public/licenses`. |
| Interface symbols and rendering | [Phosphor Duotone](https://github.com/phosphor-icons/core) and [Three.js](https://github.com/mrdoob/three.js), MIT. Entry chimes are synthesized on interaction via Web Audio; there are no sampled recordings. |

`npm run art:source` downloads the pinned source art. `npm run art:render` uses headless Edge on Windows or Chrome elsewhere to render the poster and four covers and write the poster's interactive coordinates. Neither command is needed to run a checkout. The gallery does not load five WebGL contexts.
