# GitWorld generator

Draws an animated city from your GitHub activity, in 34 switchable themes.
Everything is one script: `generate.mjs` plus the files in `src/`. No packages to install.

© 2026 Durvesh Niranjan Gangan. All rights reserved. You're welcome to look, but please don't copy or reuse this code without my permission (see [LICENSE](../LICENSE)).

## Switch themes

| What you want | How |
| --- | --- |
| Always one theme | `"theme": "synthwave"` in `gitworld.config.json` |
| A different theme every day | `"theme": "rotate"` (uses `rotate_list`, or all themes if empty) |
| Surprise me | `"theme": "random"` |
| Pick a theme without editing files | Actions tab → **GitWorld city** → **Run workflow** → pick from the dropdown → **Run workflow**. It stays all year (this turns the season themes off) until you pick another, or pick **seasons** to follow the time of year again. |
| Different theme for light-mode visitors | `"light_theme": "github-light"` (or `"same"` to match dark mode) |
| Festival themes on their dates | `"auto": { "festivals": true }` (Diwali, Holi, New Year, Halloween) |
| Season themes | `"auto": { "seasons": true }` (winter, sakura spring, autumn, and the Mumbai monsoon from July to mid-September when `timezone` is Asia/Kolkata) |
| A theme for the weeks between two seasons | `"auto": { "seasons": true, "between": "pastel-day" }`; without it, those weeks show your `theme` |
| The sky follows the time of day | `"auto": { "daynight": true }`: see below |

### Dawn, day, dusk and night

With `"daynight": true`, the live city changes with the clock in your `timezone`: dawn from 6:00, day from 8:00, dusk from 17:00 and night from 19:00. Only the light changes (sky, sun or moon, stars, walls, windows and signs); every building keeps its place. The five season themes have these lights: `winter-night`, `sakura-dusk`, `monsoon`, `autumn` and `pastel-day` (`src/daynight.mjs`, with their skies painted by `art/paint.py`). Festival themes and all the others always look the same.

The picture on GitHub changes when the workflow redraws it, and GitHub starts timed runs hours late. So every redraw looks at the clock: if the light changes within 4 hours, it starts `.github/workflows/light.yml`, which waits for that minute and asks for the next redraw. `.github/workflows/sky.yml` asks for four extra redraws a day. The city page doesn't have this delay: all four pictures are saved each time, and the page picks one by the clock.

Clicking the city on the profile opens `index.html` (served by GitHub Pages). Visitors can search and scroll through every theme there; it changes only their own view and resets when they leave.

## The city page

Clicking the city opens its page on GitHub Pages (`index.html` in this repo). On it:

- **Hover a building** to see the repo's name, language, stars, last push, open issues and checks; **click it** for its details: a calendar of the last 26 weeks, its commits, stars and checks, a button to open it on GitHub, and a trading card to save (common, rare from 10 commits in a year, epic from 40, legendary from 100). Ctrl- or Cmd-click goes straight to GitHub. Private buildings say only "A private repo".
- **Replay the year** plays the city at the end of each of the last 12 months, in your configured theme; drag the slider to pick a month. Past months are rebuilt from your commit history: repos appear when you created them, and open issues and checks are left out, since GitHub keeps no history of them.
- **Watch my 2026** (the film, `page/film.js`) tells the year as a short story, about a minute long: every month in its own season, stopping at each new public repo, the longest streak and the busiest day. It ends on a picture with the year's numbers to save or share; `#film=1` opens it straight away. In December it covers the year so far, in January the whole year that just ended, and from February the last 12 months. New private repos are only counted per month, never named. With high contrast or reduced motion it waits for you to press Next.
- Try any theme; only you see it. The live season theme shows the sky for the time of day where the city is.
- **Find a repo** by name (it suggests names as you type): its building gets an outline and its card. A public repo that isn't on the street right now gets a line saying so, with its last push and a link. Private repos can't be found.
- **3D** (the button on the picture) shows the same street as a model you can turn: drag or use the arrow keys to turn it, pinch, + and − or Ctrl/Cmd and the wheel to zoom, click a building for its details, and **Flat** or Esc to go back. Buildings keep their order, width and height; their depth means nothing. Lit windows are days with commits, the 6 lamps are the last 6 days, cars are today's contributions (up to 4), the train has a carriage per repo pushed to in the last 7 days (up to 8, none means no train), a crane stands on a public repo up to 30 days old, and gold edges mean 100 stars or more. A private repo is only a shape with dark windows, because its days aren't published. The other pieces of the flat picture aren't there. It's drawn with WebGL (`page/city3d.js`, `src/scene3d.mjs`), without any outside library, and stands still with high contrast or reduced motion. Games and the replay go back to the flat city.
- **Walk my street** (the button under the city, or **Walk** in 3D) takes you down into the 3D street. You stand on the pavement across the road and stroll past the buildings from left to right; ❚❚ stops, ‹ and › (or ← and →) go to the next building, dragging looks around, ↑ and ↓ look up and down, Space walks or stops, Home and End go to the ends, and Esc or **From above** goes back up. The names hang over the shops, and a card says which building is in front of you: a public one with its language, stars, last push and how many of its windows are lit (on a phone just its name; tap the building for the rest), a private one only as "A private repo". The road past the ends of the street is only there so you don't look over the edge of the city; nothing in it means anything. The train runs underground, so you don't see it from the pavement. With high contrast or reduced motion nothing moves by itself: you go from building to building. `#view=walk` opens the page on the street. What you see from there is worked out in `src/walk3d.mjs`.
- **Share a view:** the address always holds the theme you're trying and the repo you found, like `#theme=noir&repo=AIFlow` (and `view=3d`), and **Copy link** copies it. Opening that link shows the same view.
- **Keyboard tour:** Tab moves into the city as one stop; ← → (or ↑ ↓) walk from building to building, Home and End jump to the ends, Enter shows the repo's details and Esc steps out. Screen readers hear each building's details and its place on the street ("Building 3 of 14").

- **Zoom** with the + and − buttons (or keys; 0 resets), a trackpad pinch or two fingers, then drag to look around. **Full screen** drifts slowly from one end of the street to the other.
- **Save a picture:** a desktop or phone wallpaper, or a postcard, in the theme on screen. **Compare dates** puts any two months side by side.
- **Games:** find the cat hidden in each theme, a quiz answered by clicking buildings, a new ordering puzzle every day, and catching a coin for each contribution this week. Scores stay in the visitor's browser.
- **High contrast, no motion** makes the page black and white with thick outlines and stands the city still. The page also speaks **Hindi and Marathi**.

These tools live in `page/` (`extras.js`, `extras.css`, and `words.js` with the translations).

The workflow writes what the page needs next to the images: `city.json` (where each building stands, with details for public repos only, plus the names of public repos not on the street, for the search) `timelapse/` (one image per month) and `film/` (the months of the film that need another season's theme).

## A city for any GitHub user

`city.html` draws a city for any username, right in the visitor's browser, with the same code (`page/anyone.js`, `src/public.mjs`). It asks GitHub's public API, without a key, for the person's public repos and the public activity GitHub still lists (30 days at most). GitHub allows about 20 such cities an hour per visitor.

Private repos, the yearly contributions, the streak and open issues can't be read that way. Every piece that needs them stays away instead of showing a wrong zero (`PUBLIC_OFF` in `src/render.mjs`), and the picture says "public repos". A push counts as one action, because GitHub no longer says how many commits it held, and windows light up from the ground by how recent the last push is. The **3D** button works there too; a click on a building opens it on GitHub. The address holds the view: `city.html#user=octocat&theme=noir` (and `view=3d` or `view=walk`).

## Backlund

`backlund.svg` (and `backlund-phone.svg`) is the second city: a moving Victorian street, inspired by Backlund from the novel *Lord of the Mysteries*. With `"daynight": true` the picture on the profile stands in the light of the morning, the afternoon, the evening or the night, at the same hours as the other city; `backlund.svg` itself and the street you can click are always at night under a crimson moon. Everything means the same in every light. It is redrawn in the same run as the other city. `"front"` in `gitworld.config.json` chooses which of the two stands at the top of the profile: `"backlund"` or `"city"`.

| In the picture | What it means |
| --- | --- |
| A shop | One of your public repos, up to the 5 you pushed to most recently. Its name is on the sign. |
| The shop is open (lit, sign bright) | That repo had a commit in the last 7 days |
| Lit windows above the shop | One for each commit in the last 30 days, until every window is lit |
| The 6 street lamps | Your last 6 days, today on the right; lit if you contributed that day |
| Carriages | One for each contribution today, up to 4 (2 on a phone) |
| People on the pavement | The busier your week, the more |
| The steam train under the road | Runs only if you coded this week; its number is this week's contributions |
| The airship | Your best streak of the year, in days |
| Chimney smoke | Coding days this week |
| Rain (heavy snow in winter) | No contribution yet today; in winter light snow stays after it |
| Fog | Days without coding |
| The guests | Three on a computer, one on a phone. They take turns by date, and each needs a reason in your activity |

The buildings, the factories, the cathedral and the town behind are scenery, and a house's size has no meaning. Private repos and forks have no shop and are never named. The five newest public repos have the shops, in the order they were made: the oldest on the left, the newest on the right. A new repo comes in on the right, everyone moves one house to the left, and the oldest leaves the street. Its hanging sign and its cocoon move with it (`src/backlund-plan.mjs`).

**How it stays light.** The street and everything in it was made in Blender; the hourly run only puts the finished pictures (`art/backlund/`, and `morning/`, `afternoon/` and `evening/` in it) together. Every shop, lamp and window is a small picture of its own light, so nothing is blurred, masked or recoloured while it plays. A guest that would bring such an effect, or that fails, is left out and the next one gets the place. `src/backlund.mjs` hands the engine only the facts it may draw, `src/backlund/choice.mjs` lists the ideas that are big enough to see at the size GitHub shows, and `test.backlund.mjs` checks all this over a whole year.

**The street you can click.** The picture on the profile can't react to clicks (GitHub shows it as an image), so it links to `backlund/` on GitHub Pages: the same drawing, with shops to enter, lamps to ask and a list of things to do (a shorter list on phones). `src/backlund-page.mjs` writes `backlund/index.html` and `backlund/files/` with every redraw; `app.js`, `page.css` and `art/` only change by hand. With `"front": "city"` the picture and the link go back to the old city together.

The people are based on Blender Studio's Human Base Meshes (CC0).

## Cards, badge and street strip

The page's **Embed** button gives ready-made code for any of these, for a repo's README or a website. They redraw with the city, in the live theme:

| Picture | File in `assets/gitworld/` |
|---|---|
| A card for each public repo | `cards/<repo>.svg` |
| This week in numbers | `week.svg` |
| A small weather badge | `badge.svg` |
| The street on its own, as a divider | `strip.svg` |

In this repo's own `README.md`, write `./assets/gitworld/badge.svg` or `./assets/gitworld/strip.svg`; the next redraw swaps in a name that changes with the picture, so GitHub never shows an old one.

## On phones

Phones get a narrower picture (420 wide instead of 900) with your 6 most recently pushed repos, so the city and its name signs stay big enough to read. The README picks it with `<source media="(max-width: 600px)">` lines in the `<picture>`, and the city page switches to it on small screens. Set `"phone_buildings"` in the config to show more or fewer. The workflow writes it as `themes/phone/<theme>.svg` and `live/gitworld-<mode>-phone-<hash>.svg`; a sun or moon with no room left on the narrow city is left out, and long top labels get shorter.

## Link preview

When someone shares the city page link, sites like WhatsApp, LinkedIn and X show `preview.png`: your name, your contributions and a picture of the live city (1200×630). The workflow takes it with the Chrome that GitHub's runners already have, once a week or whenever the live theme changes (a picture can't be stored as small changes the way the SVGs are, so it isn't redrawn every hour), and fills in the `og:` tags in `index.html` with your GitHub Pages address.

GitHub's own link preview for the repo (github.com/you/you) can't be set by a workflow: to use the picture there too, upload `assets/gitworld/preview.png` once under the repo's **Settings → General → Social preview**. That copy won't update by itself.

## Themes

`classic-blue` `synthwave` `neon-rain` `winter-night` `diwali` `pastel-day` `github-light` `sakura-dusk` `golden-hour` `gameboy` `mars-colony` `underwater` `matrix` `aurora` `cyberpunk` `autumn` `halloween` `new-year` `holi` `noir` `desert-oasis` `lunar-base` `blueprint` `chalkboard` `paper-cutout` `comic` `monsoon` `candy-town` `snow-globe` `solarpunk` `rajasthan` `himalaya` `medieval` `pirate-port`

Every theme paints its own backdrop behind the city (mountains, dunes, a far skyline, clouds, stars, a reef...): procedural paintings made by `gitworld/art/paint.py` (needs numpy and Pillow; `python3 gitworld/art/paint.py <theme>` repaints one), committed as small JPEGs and embedded in the SVG. They are scenery and stand for nothing. Every theme except the pixel-art Game Boy one also gets a gradient sky, a deeper skyline, glowing windows and rooftop details; those are decoration and stand for nothing.

## What the city shows

Nothing is made up: if the data isn't there, that detail is left out.

| In the city | Comes from |
| --- | --- |
| Buildings | One per repository you own, for your 14 most recently pushed repos (a rolling window, so the street never gets cramped; set `"buildings"` in the config to change it, up to 60). Public ones are named; private ones (with the `GITWORLD_TOKEN` key) and the profile repo are unnamed. The profile repo only gets a spare spot, since the bot pushes to it every hour. Height = size + stars. Order = creation date, oldest on the left. Nothing else stands on the street. To keep a repo out of the city entirely, list it in `"hide"` (see below) |
| Repo name signs (every theme) | Those same repos' names, on a rod above each public tower's roof so they never hide its windows. A long name wraps onto a second line (the sign grows taller, not wider), a sign can slide sideways into open sky, and signs are drawn above everything that moves. Suns, moons and planets move to open sky so no sign covers them |
| Tower colors (synthwave) | Each repo's main language |
| Lit windows | One window = one day of that repo, read like a calendar (bottom-left = oldest, top-right = today). Lit = you committed that day; colour strength = commits that day (1, 2-3, 4-6, 7+), in the theme's colours (a theme can set its own 4 `levels`). Today's window flickers if you committed today. Repos whose daily history can't be read light up by how recently they were pushed |
| Windows (github-light) | Your real contribution calendar, in GitHub's greens |
| Moon phase (classic-blue) | Days since your last contribution, full moon = today. Name signs keep out of its way |
| Tram (every theme but underwater, whose submarines already show them) | Runs along the road: one carriage per open pull request across your repos (up to 6); no open PRs, no tram |
| Cars | One per contribution today (up to 4), in two lanes; none until your first contribution of the day. When the tram is out they keep to the top lane. Moon and Mars themes drive rovers. Wheels turn as they drive; Diwali and Holi swap every other car for an auto-rickshaw |
| Zebra crossing (between the third and fourth streetlamps) | Striped in the GitHub colours of your top languages (up to 3; plain paint in pixel themes). Its light shows a red standing figure until your first contribution of the day, then a green walking one |
| Street dog (themes with a walker) | Trots behind the walker while your streak is 2 days or more |
| Flower bed along the buildings | One spot per day of this month so far, with a flower on each day you contributed; missed days stay bare |
| Flag on a roof | Waves on your most-starred public repo, or your largest public repo while none has a star. Shorter if a name sign hangs low, and on a pole out from the wall when the roof has no room |
| Kerb | A raised pavement edge with a shadow on the road (themes with a road or banded street) |
| Street market (between the lamps, clear of traffic lights) | Sets up if you coded last weekend: one stall per 3 contributions that Saturday and Sunday (up to 4). Stays until the next weekend |
| Shadows (daytime themes) | Buildings and trees cast soft shadows across the pavement, away from the sun |
| Ferris wheel (behind the city, where the skyline is lowest and clear of signs) | One lit cabin per repo you created this year (up to 16, private ones included but never named); none, no wheel |
| Parking meter (between the first two lamps) | "Paid" (green) once you've contributed today. Otherwise, while your streak is alive, its needle counts down to midnight in your `timezone` in four steps, red and blinking in the last 3 hours. No streak: its red flag is up |
| Perched birds (every theme) | Perch on the roof of the repo you pushed to most recently (not the profile repo), clear of signs, cranes and flags |
| Drifting background | The hills and the far skyline drift slowly from side to side |
| Scooters | One parked outside each repo you committed to yesterday (private ones too), clear of lamps, lights, the meter and the market |
| Stadium (behind the city, clear of signs and the Ferris wheel) | Its scoreboard shows your contributions so far this year against last year's total. Needs one extra GitHub lookup; without it, no stadium. With no clear gap in the skyline, the scoreboard stands on a named roof instead, above that repo's name sign, its legs behind the sign |
| Rooftops and glass | Rounded water tanks, AC units with fans and vents, stair huts with a lit door; windows catch a faint glint of the sky |
| Blimp | Your current streak and your best streak this year ("streak 3 · best 9"); "best streak 9" when today's streak is 0. Flies across the sky from right to left in a loop (about a minute across), far behind the city, so it passes behind the towers and name signs and in front of the moon; it keeps below the top labels. If the top row leaves no lane, it bobs in clear sky in front instead; if there's none, no blimp. In pastel-day the drifting banner blimp carries it instead |
| Clock tower (behind the city) | Hands stopped at the time of your last push, in your `timezone`. Pushes to the profile repo don't count |
| People at desks | In the newest lit windows of each repo you committed to today: one per commit, up to 3 |
| Rainbow | On the day you contribute again after 3 or more quiet days; a pale moonbow in night themes |
| Year-end recap (31 December) | A banner between the streetlamps: "2026 wrapped", your contributions this year, best streak, repos created and your busiest public repo (private repos are counted, never named). Fireworks too, in themes that don't already have them |
| Finish-line banner | A chequered banner between the two middle lamps (the centre of the picture) on a day of 10 or more contributions; the next pair out if name signs are in the way |
| Weekly goal board (on the pavement) | Set `"weekly_goal": 30` in the config: a board fills with this week's contributions, Monday to today, and reads "goal met" once you reach it. No goal, no board |
| House numbers | A small plate under each roof with the repo's age in days |
| Neon NEW sign | On each repo created in the last 7 days |
| "Misses you" sign | On one repo: the busiest of the past year that you haven't pushed to for 21 to 179 days, with the days since your last push. Private repos get it too, never named |
| Chai stall (on the pavement) | One cup per contribution today, up to 8; the kettle steams once you've made one |
| Comet | On your busiest day of the month so far (at least one contribution, none busier earlier this month) |
| Trophy (on a roof) | On the repo with the most commits this year |
| Window cleaner | A cradle on the repo you pushed to last, once you've committed to it today: just above the street lamps for 1 commit, a step higher for each one more, the top at 8 |
| Initials (31 December) | Lit windows spell your initials from your username ("durvesh-n-gangan" is DNG), on one building if one has room, else spread from the right; they keep clear of the year-end banner |
| Snowman | December to February while your streak lasts; bigger for a longer streak (up to 20 days), with a top hat from 7 |
| Fountain | Sprays higher with your contributions over the last 7 days (up to 40); still water after a quiet week |
| Busker | Plays guitar while your streak lasts; one coin in the case per day of it, up to 10 |
| Kite | Flies from the roof of your newest repo (by creation date), in clear sky; its string may pass behind a name sign, and it may fly in front of the sun or moon |
| Light rain | On a day with no contributions yet, after 3 or more quiet days before it; your next contribution stops it (and brings the rainbow). Not in themes with rain or snow of their own, or without weather (space, underwater) |
| Clouds | How busy your last 7 days were: 4 clouds at 0 contributions, 3 from 1, 2 from 7, 1 from 14, a clear sky from 28; 5 darker clouds while it rains. Themes with clouds of their own show these instead, in their style |
| Ice-cream van (on the pavement) | After contributions last weekend (Saturday and Sunday), until the next weekend; one scoop on its roof cone per contribution, up to 3. It needs a free stretch of pavement, so the phone version often leaves it out |
| Strings of lights | Between neighbouring towers whose repos were last pushed on the same day (up to 3 strings, not your profile repo); a string ties to the taller roof's corner and hangs over the lower roof |
| Scaffolding | Up the side of each repo committed to today or in the 2 days before (up to 3, the most recently pushed first), with a worker on the top plank. Its planks stay above the street lamps and banners, and on short towers it is a single level |
| Bus stop | Its timetable shows how long ago your last push was (today, or days ago), across all your repos except the profile. On the phone just the stop's pole and timetable |
| Washing lines | One for each public repo with open pull requests (up to 3), strung across to its neighbour; one shirt per open pull request (up to 5) |
| Bins | Your open issues, public and private: lids shut with none, full from 1, bags on top from 5, bags spilling onto the pavement (and flies) from 10 |
| Ground-floor shops | On every tower: an awning in the repo's language colour (grey for a private repo) over a shop window and door; the window is lit if you committed to that repo today. The window calendar above starts on the first floor |
| Parcels (by a shop door) | For each repo committed to in the last 7 days (up to 3, the busiest first): one box per 2 commits that week, up to 6. They need a free stretch of pavement, so the phone version often leaves them out |
| Rooftop garden | On repos created a year or more ago and committed to in the last 30 days (up to 3): planters with shrubs and flowers on the right half of the roof |
| Stained-glass window | A round rose window on your oldest repo (by creation date, not your profile repo), high on its front where the wall is free |
| Wind | Today's contributions: a breeze from 1, a wind from 4, a strong wind from 10. Trees, flowers and washing lean, flags beat faster and gusts cross the sky (not in themes with `weather: false`) |
| Snow on a roof, with icicles | A repo you haven't pushed to for 90 days or more, deeper the longer it's left (not in themes with `weather: false`) |
| Solar eclipse | No contributions yet today, from noon on (the morning has fog instead). Only in themes that show a sun; your first contribution brings it back |
| Spire | The repo with the most commits ever on its main branch (not your profile repo or a fork). If the totals can't be read, the past year's commits decide |
| Christmas lights (December) | On every roof; they twinkle on repos you pushed to in the last 30 days and glow steadily on the rest |
| New Year's Eve board | On 31 December the countdown board on the street lamp shows the hours left to midnight where you live (as of the last redraw); on 1 January it says hello to the new year, with fireworks |
| Cable car (behind the city) | Runs between your two repos with the most commits in the last 30 days; taller towers in between hide it |
| Weather vane (on the clock tower) | Its arrow points at the repo with the most commits this month. Left out if the skyline has no room for it |
| Warm horizon | Today's contributions: a faint glow from 1, full at 10 (not in pixel themes or themes with `weather: false`) |
| Northern lights | A streak of 30 days or more, in every night theme (the Aurora theme always has them; not in pixel themes or themes with `weather: false`) |
| Gold ribbons on the streetlamps | A perfect week: contributions 7 days running, up to today (or yesterday, until today's first) |
| Night watchman | Walks with a torch from 6 pm where you live on a day with no contributions yet (themes with a walker) |
| Chimney smoke | Each repo you've committed to today (up to 4): one puff per commit, up to 6, bigger the more you commit |
| Water tank (on a roof) | This week's contributions, Monday to today: full at your `weekly_goal`, or at 30 without one |
| Constellation | Your initials from your username, in night themes with stars, where the sky has room |
| Cat (on a roof) | Naps on the repo you've left alone the longest (30 days or more), or the next one if that roof is full |
| Cyclists | Today's contributions after the first 4 (which are the cars): one each, up to 5 |
| Cricket (on the pavement) | On a Saturday or Sunday with contributions, where the pavement has room |
| Monument (on the pavement) | The year you created your first repo (forks don't count), where the pavement has room |
| Lighthouse (behind the city) | In January: dark until your first contribution of the new year, then its beam sweeps the sky for the rest of the month |
| Christmas tree | 18 to 26 December: a bauble for each contribution in the last 7 days (up to 14); its star lights up once you've contributed today |
| Makar Sankranti kites | 14 and 15 January: one for each repo pushed to in the last 30 days (up to 7), where the sky has room |
| Indian flag | 26 January and 15 August: petals fall from it, one per contribution that day (up to 12) |
| Dragon dance | Lunar New Year and the day after: longer for more active days in the last 7. Moving dates are listed in `src/pieces.mjs`; add or correct them in your config under `festival_dates` |
| Ganesh Chaturthi | From the day until 10 days after: Ganesha in a pandal, a lamp lit for each active day in the last 7 |
| Garba | The nine nights of Navratri: a dancer for each active day in the last 7 (2 to 5), in that night's colour |
| Durga Puja gate | Days 6 to 10 of Navratri: up to 24 bulbs lit, one per contribution in the last 7 days |
| Rakhi | Raksha Bandhan: tied round the two repos pushed to most recently |
| Eid lanterns | Eid al-Fitr and the day after, and Eid al-Adha: one of 7 lit for each active day in the last 7 |
| Pongal pot | 14 to 17 January: boils over higher the more you contribute that day |
| Onam flower carpet | Thiruvonam and the days either side: a ring for each active day in the last 7 |
| Hearts | 14 February: from the repo you committed to most in the last 30 days, and any repo with a new star |
| Rubber duck | 1 April: a duckling follows for each contribution that day (up to 5) |
| Pie (on a roof) | 14 March: on your oldest repo with room on its roof |
| Binary board | The 256th day of the year: that day's contributions in binary |
| Earth Day planter | 22 April: a sapling for each repo pushed to in the last 30 days (up to 6) |
| Pumpkins (on the pavement) | October: one for every 5 contributions this month (up to 6) |
| Plane with a banner | The day this year's contributions pass a milestone (50, 100, 250, 500, 1,000…), or a streak of 7 days or more becomes the year's best |
| Meteor shower | The day this year's contributions pass 500, 1,000 or a higher milestone |
| Victory arch | A streak of 100 days or more |
| Golden sunrise | A year to the day after the best day of the past year |
| Ribbon | The day a repo from the last 30 days gets its first commits |
| Lorry | A repo created today or in the last 2 days |
| Marching band | The anniversary of joining GitHub |
| Rooftop party | The best 7 days of the year so far (20 contributions or more), on the repo with the most commits in them |
| Superhero | The best day of the year so far (8 contributions or more) |
| Tumbleweeds | No contributions for 30 days |
| Flying saucer | A contribution on a Friday the 13th |
| Star plate | Each repo with stars |
| Visitors | The last 5 people who starred one of your public repos, one after another: each walks to that repo's building, throws a star up its wall and its windows turn gold. The name shows only while they stand there (long ones are shortened). A star on your profile repo, or on a repo without a building in the picture, lights the whole city. Your own stars don't count. `"hide_visitors": ["name"]` in the config leaves someone out; `"visitors": false` turns them off |
| Solar panels (on a roof) | Repos with 5 stars or more |
| Gold tower | Repos with 100 stars or more |
| Version plate | Each repo's latest release tag; a NEW! banner hangs for a week after it |
| Paper lanterns | The 3 days after a release |
| City gate | Your username, or `"city_name"` in the config, in neon, with `"motto"` under it |
| Medals on the gate | Best streak of the year from 7 days (silver at 30, gold at 100), 5 languages or more, 3 repos brought back after 60 quiet days, and a contribution in each of the past 12 months |
| Birthday cake and confetti | `"birthday": "MM-DD"` in the config |
| Records plaque | This year's best day, best 7 days and longest streak |
| Walker's clothes | A woolly hat in winter and a cap in summer, or `"walker": { "shirt": "#7048e8", "hat": "cap" }` in the config (`cap`, `beanie` or `none`) |
| Pinned repos | `"pin": ["repo-name"]` in the config: these always get a building |
| Under the street | Weeks without a train: cables glow to repos committed to today, roots under repos older than a year, a server room under the biggest repo |
| CLOSED sign | Archived repos |
| Satellite dish (on a roof) | Repos with a website set on GitHub |
| Painted ticks | Issues closed in the last 7 days (up to 5) |
| Fire engine | A repo's checks are failing |
| Language plate | Each public repo's main language, in GitHub's colour for it |
| Greenhouse (on a roof) | Jupyter Notebook, R and Julia repos |
| Mascot (on the pavement) | Your most-used language: a snake for Python, a cube robot for JavaScript and TypeScript, a coffee mug for Java, a round robot otherwise |
| Dog and cat | A dog near your biggest public repo, a cat near your smallest |
| Juggler | A ball for each repo committed to today (2 to 6) |
| Builders with bricks | The repo with the most commits today (3 or more) |
| Lemonade stand | April to June in India, June to August elsewhere: a glass for each active day in the last 7 |
| Cherry tree | March and April: more blossom for each week of streak (up to 4) |
| Monsoon puddles | July to September in India: one for each day without a contribution in the last 7 |
| Morning fog | Before noon (your time zone) on a day with no contributions yet; it clears with your first commit |
| Fireworks over a repo | On the day you create it, above its name sign (up to 3 repos) |
| Town sign (right edge of the pavement) | "POP." is your contributions this year; the plaque under it is the most repos you've passed (10 bronze, 25 silver, 50 gold, 100 platinum), with its red cover pulled back the week a new repo takes you past it |
| Countdown board (on a street lamp) | Contributions to go to your next milestone this year (25, 50, 100, 150, 200, 250, 300, 400, 500, 750, 1000 and on) |
| OPEN 24/7 sign | On each repo you've committed to 7 days running (up to today, or up to yesterday before your first commit of the day) |
| Taking turns (on the pavement) | One day: city gate, fountain, newspaper box, pets. The next: bus stop, monument, busker, bins, mascot. A new star keeps the newspaper box out, and open issues keep the bins out. Set `"street": "full"` in the config to show them all every day |
| Newspaper box (on the pavement) | Yesterday's news: "★ new star!" if a repo got a star in the last 14 days, else yesterday's contributions |
| Elevator | A glass lift on the side of your busiest repo over the last 7 days; the more commits, the faster it runs |
| Joggers (on the pavement) | While your streak lasts: 1 jogger, 2 from 7 days, 3 from 14 days; the longer the streak, the faster they run |
| Subway | Runs in a tunnel cut away under the street: one carriage per repo you pushed to in the last 7 days (up to 8; the profile repo doesn't count, since the bot pushes to it every hour). The more you contributed in the last 7 days, the faster it runs. No pushes this week, no train |
| Departure board (on the subway tunnel's wall) | Lists the public repos you pushed to today; private ones only as a count ("+2 private"), never by name. "none yet today" otherwise |
| Giant monster behind the skyline (every theme) | Your repos have 8 or more open issues between them |
| Dragon (every theme but underwater) | Your streak is 7 days or more |
| Rocket on a roof (every theme but mars-colony, whose big rocket means a push) | That repo published a release in the last 7 days |
| Shooting star | A repo got a new star in the last 14 days |
| Monsters / ghosts | Open issues on your repos |
| Billboard (every theme) | Your contribution graph for the last 8 to 16 weeks, one square a day, brighter for more contributions. It stands on an unnamed roof (a private repo or the profile repo). With none free, it stands above a repo's name sign instead: the sign keeps its size and place, and the billboard's legs run behind it |
| Ivy on a building (every theme) | Nobody has pushed to that repo for 180 days (6 months) or more; it climbs higher the longer it waits and is gone after your next push |
| Nothing moves | The visitor's device asks for less motion ("Reduce motion"), so the city stays still |
| Hills behind the city (every theme) | Your contributions over the past year, one point per week, this week on the right |
| Dimmed windows (every theme) | No contributions yet today; every light comes on with your first contribution of the day |
| Traffic light in front of a building (every theme with a street) | That repo's latest checks, such as GitHub Actions, on its newest commit: green = passed, red = failed, amber blinking = running. Repos without checks get none; private repos show only the colour |
| Construction crane on a roof (every theme) | That repo was created in the last 30 days (a release rocket takes the roof instead) |
| The bot's commit message | What changed since the last redraw, e.g. `chore(city): +3 contributions, lights on, crane up on AIFlow` (public names and counts only) |
| 6 streetlamps (every theme but underwater) | Your last 6 days, today on the right: lit if you contributed that day, brighter for more (1, 2-3, 4-6, 7+) |
| The walker (every theme but underwater) | You: walks into the repo you pushed to most recently (its door lights up while you're inside); your profile repo is skipped because the bot pushes to it |
| Coins (up to 10), bubbles (up to 24) | Contributions in the last 7 days |
| Alt text (README image and every SVG) | The city in words, rewritten on every redraw: buildings, contributions, streak, lit lamps, open issues and pull requests (counts only, never private names) |
| Birds (golden-hour, pastel-day) | Followers, up to 16 birds |
| Cherry blossoms | Fuller as your streak grows |
| Rocket launch (mars-colony) | You pushed code in the last 7 days |
| Fireworks | Always on Diwali and New Year |
| Blimp banner | `"learning"` in the config, otherwise your top language |

### Hide a repo

To keep a repo out of the city, add it to `"hide"` in `gitworld.config.json`. It gets no building and isn't counted, and the next most recently pushed repo takes its spot.

```json
"hide": ["old-homework", "9f28a9b317c6"]
```

List public repos by name. **Your config file is public**, so list a private repo by its code instead of its name. To get the code, run this on your computer:

```bash
node gitworld/generate.mjs --hide-code my-private-repo
```
