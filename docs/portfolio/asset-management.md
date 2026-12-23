# Asset management

## Where things live
| Kind | Location | In git? |
|---|---|---|
| Shared engine (CSS/JS) | `assets/showcase/gallery3.*`, `gallery.css`, `showcase.css` | yes |
| Project web media (encoded films, posters, graphics, UI) | `assets/showcase/<id>/` | yes, delivery sizes only |
| Project config, fragments, production scripts | `tools/showcase/projects/<id>/`, `tools/showcase/<id>/` | yes |
| Shared production code (Blender, render, encode, presets) | `tools/showcase/blender/`, `common/`, `presets/` | yes |
| Owner's source exports, Figma exports | scratch or a folder the owner names | no |
| Render frames, caches, temporary sheets | session scratchpad | no |
| Masters (CRF 12 film masters, Blender saves) | `~/Projects/.weblis-prod/masters/<id>/` | no |
| Footage downloads | scratch, or `~/Projects/.weblis-prod/src/<id>/footage/` with a LICENSES.md (Waste Connections) | no |
| Review packages for the owner | `~/Desktop/<Project> showcase review/` | no |
| Engine demo build | `.showcase-build/` | no (git-ignored) |

## Isolation
A project's page may only load files from its own `assetRoot` (+ `extraAssetRoots`) and the shared engine;
`project.py` rejects anything from another project's folder. Never reuse one client's screens, photos,
branding or footage in another project.

## Licences
Every third-party file (footage, textures, HDRI, fonts, models) gets a record in the project's
`project.json` `licenses` and in its production doc: title, creator, source URL, licence and its limits,
resolution, what part is used. Prefer the owner's material, then Pexels/Pixabay/Mixkit **Free** licence;
never Mixkit Restricted for public use; never anything paid without approval; never the references' assets.
Original (owner) vs third-party must be clear in the inventory.

## Figma
Read-only. Figma connector exports are capped at 1024 px on the longest side; for sharp finals ask the owner for
2x/3x PNG exports. The plugin connector needs `/mcp` authorisation. Never modify the owner's Figma files.
