# 3D cities

`CityMaps` shows a 3D city instead of the artwork when the map's slug has a model here
(`CITY_MODELS` in `src/components/maps/City3D.tsx`) and the browser has a GPU. Otherwise, and
whenever a viewer switches the dock to **Art**, the original image in `/maps` is used.

Per city:

| File | What |
| --- | --- |
| `<name>.glb` | The model, Draco-compressed (decoder: `/draco`). Materials are matched by name; meshes carry vertex colours and a baked `_GLOW` attribute (light from every lamp). |
| `<name>.json` | Map camera, start camera, coastline, smoke sources, roads for the moving traffic. |
| `<name>/*` | Textures, the painted ground (`town`, `waste` and their `_glow` maps) and `card.jpg` for the city switcher. |

Each city was built on its map artwork through one fixed camera, so a pin's `x`/`y` percentage is a ground
point on the model (`mapCamera` in `City3D.tsx`). Dogtown uses pitch 42°, focal 1900 px on a 1536 × 1024 image,
190 units out; a layout with a `map` entry brings its own (`wca-v2`: 34°, 2280 px, 1671 × 941).

Two generations of model:

- **`dogtown`**: every material has its textures (JPEG).
- **`wca-v2`** (`"style": 2`): geometry is merged by material into about twenty meshes, and `cityLook.ts` draws
  facades, highway traffic, water and sky in shaders from coordinates in the model (`uv`, `uv1`). Only the ground
  and five tiling materials have textures (WebP). The bay mirrors the city on desktops; phones and machines below
  30 fps get a plain reflection instead.

The service worker keeps these files for 30 days, so **a changed model needs a new name**.
