# 3D cities

`CityMaps` shows a 3D city instead of the artwork when the map's slug has a model here
(`CITY_MODELS` in `src/components/maps/City3D.tsx`) and the browser has a GPU. Otherwise, and
whenever a viewer switches the dock to **Art**, the original image in `/maps` is used.

Per city:

| File | What |
| --- | --- |
| `<name>.glb` | The model, Draco-compressed (decoder: `/draco`). Materials are matched by name; meshes carry vertex colours and a baked `_GLOW` attribute (light from every lamp). |
| `<name>.json` | Start camera, smoke sources, roads for the moving traffic. |
| `<name>/*.jpg` | Textures, the painted ground (`town`, `waste` and their `_glow` maps) and `card.jpg` for the city switcher. |

Both cities were built on their map artwork through one fixed camera (pitch 42°, focal 1900 px on the
1536 × 1024 image, 190 units out), so a pin's `x`/`y` percentage is a ground point on the model:
`pctToWorld` / `worldToPct` in `City3D.tsx`. Nothing in the database changed.
