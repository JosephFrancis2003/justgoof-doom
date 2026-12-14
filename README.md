# JustGoof Doom

Download **JustGoof.Doom.exe** from the [latest Windows release](https://github.com/JosephFrancis2003/justgoof-doom/releases/latest) and double-click it. Doom takes three steps in from the left side of the primary display. The cape keeps moving as he comes to a stop. His gauntlet lights his armor, recoils as the bolt fires, and sends an electrical front across the lettering. The reminder stays on screen for 20 seconds and repeats every two hours.

![Doctor Doom sends a green lightning bolt into the words Drink Water Son](dist/preview.png)

[Watch the animation](https://github.com/JosephFrancis2003/justgoof-doom/releases/latest/download/animation.gif)

Double-click its tray icon to replay the animation. Right-click the tray icon to play, dismiss, start with Windows, or exit. Right-clicking the character or lettering also dismisses the reminder.

The executable is self-contained and uses the Windows .NET Framework. Run `.\build.ps1` to build `dist\JustGoof Doom.exe` with the existing artwork. To regenerate the artwork, run `node art/render-art.mjs` first. The renderer uses Chrome or Edge to render the articulated costume and cloth animation into a transparent atlas.

JustGoof Doom is an unofficial fan project. The articulated costume uses photography from the [Hot Toys and Sideshow Doctor Doom gallery](https://www.sideshow.com/collectibles/marvel-doctor-doom-hot-toys-915924). The casting gauntlet is original generated artwork.

The built-in image generator produced `art/hands.png` with this prompt:

> An original live-action practical costume photography asset. Two isolated matching life-size hands in dark antique steel articulated knight gauntlets, weathered graphite metal and dark leather beneath, visible realistic human knuckle proportions. On the left, a partly closed relaxed gauntleted hand with the thumb secured on the outside. On the right, the same gauntlet, open in an expressive magic gesture with fingers flexed at different natural angles, palm facing the camera in three-quarter view. BOTH hands are oriented with the wrist ENTRANCE at the bottom and fingers pointing upward. Crop each at the forearm immediately above the wrist, no attached elbow or arm sleeve. Each has a single wrist and anatomically five fingers including one thumb. Portrait pairs side by side on one wide transparent canvas, with clear empty gutters and transparent space between every finger. Film-quality muted warm directional highlights and cool soft fill, sharp practical brushed-steel texture, no light effects, no jewelry, no person, no scenery, no logos, no text, no flat color background. Genuine alpha transparency.
