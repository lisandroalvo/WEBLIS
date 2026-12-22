# Production pipeline (from source files to a published slide)

```
owner's exports / Figma ──> asset inventory + contact sheet ──> storyboard + style frames
        │                                                         │ (owner approves direction)
        v                                                         v
  ui_anim_<film>.py (in-screen frames) ──> anim_<film>.py (Blender) ──> compose_<film>.py ──> animatic MP4
                                                                          │ (owner approves animatic)
                                                                          v
              render_frames.py (Cycles final, resumable) ──> compose SCALE=2 ──> master (outside repo)
                                                                          v
                         encode_web.py ──> assets/showcase/<id>/media/ ──> project.json slide ──> build_gallery.py
                                                                          v
                                          QA (Playwright suites, tc_sheet review) ──> owner approval ──> publish
```

| Stage | Tool | Output | Where |
|---|---|---|---|
| Inventory | `travelers/contact_sheet.py` (adapt per project) | contact sheet, `docs/showcase/<id>/asset-inventory.md` | review folder + docs |
| In-screen animation | `ui_anim_*.py` | PNG frames + card cut-outs | scratch (not in repo) |
| 3D | `anim_*.py` + `blender/*` | RGBA frames | scratch |
| Composite | `compose_*.py` | animatic / master MP4 | masters outside repo |
| Final frames | `common/render_frames.py` | resumable Cycles frames | scratch |
| Delivery | `common/encode_web.py` | mp4, webm, poster | `assets/showcase/<id>/media/` |
| Page | `common/build_gallery.py` | `<id>-v*.html` | repo root |
| Review | `common/tc_sheet.py`, Playwright in `~/Projects/.weblis-qa/` | sheets, recordings | `~/Desktop/<Project> showcase review/` |

Resume anything: render frames are checkpoints (re-running the driver renders only what is missing);
composites are cheap to redo; masters are never overwritten in place (new name per version).
