# How the site works

One full-screen canvas, one line of scenes. A push of the wheel, a swipe or a key travels to the next scene at the speed the game was recorded; nothing is scrubbed.

| Part | Where |
|---|---|
| Every word and link | `src/lib/content.ts`, the resume is `public/arin-kaushik-resume.pdf` |
| The order of scenes, their length and pace | `src/journey/timeline.ts`, checked by `npm test` |
| What each scene draws, clicks, travel, loading | `src/journey/journey.ts` |
| Drawing (WebGL2). The footage is never warped, blended or graded | `src/journey/stage.ts` |
| Decoding frames (WebCodecs), forwards, backwards and looped | `src/journey/player.ts` |
| Drawn lettering and doors | `src/journey/art.ts` |
| Billboards and the films on the project panels | `public/show/` (made by `posters.py` and `show.py` in `../portfolio-footage`) |
| How everything should look, sound and read | `DESIGN.md` |
| One song per place, and the small touches | `src/journey/sound.ts`, files in `public/music`, cut by `../portfolio-footage/music.py` |
| The book | `src/components/Book.tsx` |
| The camp at the end | `src/journey/camp.ts`, `src/components/Constellation.tsx`, `public/camp/` |
| Menu, cards, panels, cursor, the camp's links | `src/components/Site.tsx`, `src/app/globals.css`, `src/components/Cursor.tsx`, `public/cursors.webp` (a column per world, lit arrows below) |
| The ring, which is the menu | `src/components/Loader.tsx`; the ring itself in `src/journey/ring.ts`, pictures in `public/ring` |
| The work page, over the Frieren scene | `src/components/Grimoire.tsx`, film in `public/work` |

## Worlds

The West holds About (the book), Night City holds Work (three billboards), The Armoury holds Skills (six weapons), Hallownest holds Experience (three places and the bench, for what is next), the camp holds Contact. The West and the camp each have their own song.

## The way in

The ring starts first and the first world loads behind it: started together they fight for the graphics card and both come late. Nothing is chosen for the visitor: a row fills under the pointer, and pressing it calls `journey.begin(world)`. If that world is still arriving, the fill shows how far it is. Then `Ring.fire()` turns to face the ring and cuts a hole in its canvas, `journey.free` lets the scene begin at that moment, and the menu leaves. The ring in the nav goes back: `journey.rest()`, then `Ring.shut()` plays the way in backwards. Without WebGL2 the menu simply fades.

## The light

The three billboards are posters, loaded as pictures and drawn by `city()` in `journey.ts`. They arrive in torn strips (`come: cut` in `stage.ts`). Opening a project (`src/components/Panel.tsx`) slows time: `slow` in `journey.ts` stops the walk and spreads the green (`uSlow` in the scene shader), and `sound().slow()` sinks the song. The first panel is painted once behind the ring, so the first press is smooth. The calm button turns the slowing, the strips and the copies off.

One light carries the visitor through every crossing: the West's sun, the gap between the saloon doors, the cursor on each of the city's screens, the last pixel of the crash, the armoury's brazier, the knight, the campfire. `belongs()` in `journey.ts` says where it is for each position, so going back plays it in reverse. A jump from the menu closes the world around the light, flies it over and opens the next one from it (`fly()`, `carry()`); if that world is still arriving, the light hovers. Calm motion gets plain fades.

The camp (`src/journey/camp.ts`) is one place rendered ahead of time, one light at a time: moonlight (`night`, its alpha cuts the trees out of the sky), firelight (`fire`, with `share` saying how much of it comes from each of three places in the flame, and how near everything is) and the sky with the ring we stand on (`sky`). The shader adds them up as light, so the real footage of a flame (`flame.mp4`) can drive how the rocks are lit. `desk-*` is for wide windows, `phone-*` for upright ones. The links are ordinary HTML hung in the open sky as constellations: their lines find each other slowly, all five at once, then fade and start over. They only start once the visitor has arrived, so nothing is painted for the first time while the picture moves. The way in from Hollow Knight is him falling asleep: Hallownest loses its colour and leaves by its own darkness (`sleep` in the scene shader), the glow around him last; for a moment there is only the light, and the night comes up around it. `SHOTS` says where they hang, clear of the ring, and must follow the render.

Cards grow out of the object that was pressed and go back into it (`src/components/Card.tsx`). Titles arrive in their world's own way (`come` in `stage.ts`: paint, neon, gold, mist). The top bar changes its lettering while its words are faded out. Nothing in it may be blurred or slanted: the first time a browser draws that, the picture stops for up to half a second, right as a world opens.

## Sound

On by default, and the choice to turn it off is remembered. A browser keeps a page silent until its visitor's first press, so the first press anywhere starts the song. The first song is asked for by a line in the page itself (`OPENING`), so it starts on arrival where the browser allows it and is already loaded for that press where it does not. `LEVEL` is how loud everything is. One player is shared by both pages. The old song only fades once the new one can really be heard, and every file starts on its first note: dead air there becomes a hole between two worlds.

## Footage

`public/footage/<clip>.<h264|phone>.bin` is made from the recordings by `../portfolio-footage/film.py <clip> <kind>`: cropped past the game's interface, 60 frames a second, a key frame every 12 frames. To use a new recording, change its line in `FILM`, run `film.py`, then `meta.py` (phone windows, `films.json`), and put the seconds of the stops in `SEC` in `timeline.ts`. The Armoury has a second clip, `back`, for walking to the weapon before. The Night City title needs no mask: the walk starts in shadow, so letters are drawn only over what is bright (`behind: "light"`). `room` is one second of the whole armoury, there and back, for phones: they look around in it (a glide on arrival, then a finger) while every other phone film is a narrow window.

A browser without WebCodecs gets one still per world. A browser without WebGL2 gets a short page with a link to the work page.

`space.py` bakes the ring's pictures from NASA and ESO originals.

## Going live

Every push to `master` publishes to https://arinkaushik.vercel.app through Vercel.

## Checks

`npm test`, then with the dev server running, in `../portfolio-footage`: `use.py a|b|c` (a visitor on desktop and phone), `gate.py menu|return|keys|off|phone|blocked` (the ring's menu, the way back, sound on and off), `song.py back|on fast|slow` (no hush between songs), `start.py <address> <allowed|pressed> [work] [Mbps]` (how long the first song takes), `walk.py desk|phone` (Hallownest), `bar.py` (the top bar at every width), `door.py` and `stall.py` (the work page), `read.py` (contrast), `street.py <address> [phone|calm]` (the billboards and panels), `slow.py desk|phone` and `cards.py desk|phone|short|wide|tab` (photographs), `smooth.py desk|phone` and `pace.py down|up` (smoothness), `odd.py slow nodecoder nogl calm`, `shots.py desk|phone|short|square|wide <name> <positions>`.
