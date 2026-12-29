# ARKET — A Scandinavian Summer Evening

A scroll-controlled architectural film of an imagined ARKET pop-up store in Amsterdam: Scandinavian fashion, Amsterdam architecture, classical music.

> Independent concept project. Not affiliated with or endorsed by ARKET. The store does not exist; every interior view is computer-generated.

Scrolling is the timeline: down moves the camera from the street through the store to the orchestra, up moves it back, stopping stops it. Nine chapters, then the editorial background to the concept.

## Run it

Static files, no build step. Any web server works; Node 20 or newer is only needed for the tools.

```bash
npm start
```

Then open <http://localhost:4173/arket-summer-evening/>.

## Test it

```bash
npm install --no-save playwright && npx playwright install chromium
```

```bash
npm test
```

## Where things are

| Path | Contents |
|---|---|
| `index.html` | All copy and alternative texts |
| `assets/js/cinematic/timeline.js` | Chapters, timing and captions of the film |
| `assets/cinematic/` | Film frames, posters and `manifest.json` (generated) |
| `assets/css/tokens.css` | Colour, type and spacing |
| `production/` | The 3D store and everything that makes the frames; not used by the site |
| `tests/`, `tools/` | Tests, development server, measurements |

## Documentation

- [Visual direction](docs/visual-direction.md): what the moodboards ask for and how it was translated
- [Architecture](docs/architecture.md): how scrolling becomes a picture, loading, fallbacks
- [Making the film](production/README.md): changing the store or camera, rendering, replacing media
- [Testing](docs/testing.md): what is tested, measurements, limits
- [Deployment](docs/deployment.md): GitHub Pages
- [Asset licences](docs/asset-licences.md)
