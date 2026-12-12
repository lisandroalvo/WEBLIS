# Content preservation inventory

Compared: the journey preview (`index.html` on `redesign/journey`, tag `journey-v1-recovery`) against the original
portfolio (`classic.html`, its assets, and git history). Nothing below is invented; each item names its source.

| Content | In the original | In the journey (before this pass) | Action |
|---|---|---|---|
| Hero photograph (office) | `My picture/profile-office.jpeg`, the hero image | Missing | Restore as an optional personal introduction on the surface |
| About photograph (Washington, DC) | `My picture/about-washington.jpeg`, About section | Missing | Restore in About |
| About photograph (mountains, camera) | `My picture/about.jpeg`, an earlier About (git `0656c3a` and before) | Missing | Restore in About |
| About text, education | `#about`, `#education` (four courses with logos in `Education/`) | Text present, logos missing | Add the education logos |
| Companies and locations | `assets/company-locations.js` (16 companies, cities, sources, logos in `Trust by/`) | Missing | Earth chapter markers |
| Project imagery | `assets/<project>/`, `assets/recovered/` | One small preview per project | Editorial previews with the strongest images |
| Tools | `#skills` (21 tools, logos in `Skills logos/` and devicon) | Missing | The Lab's "The tools behind the work." |
| Figma resources with images and user counts | `#recognition` "Recognition & Impact" (images in `Reward /`) | Text links only | Restore with images and counts |
| YouTube | `#youtube`: three videos (`Brt41HgtBGI`, `_WgMz5M90Ow`, `l3ZJYI_Pzn4`) and the channel | Text link only | Restore with the videos' own thumbnails |
| Experiments | `#lab`: Compile a brand, Tune a spring | Spring in the Lab; brand compiler linked | Keep both, as secondary |

## Findings to note

- **Awards:** the original has no awards. Its "Recognition & Impact" section is the four Figma community resources
  with their cover images and user counts. They are restored as recognition, not presented as awards.
- **Companies:** the data gives each company's location and the basis for it (office, headquarters, or "location
  provided by Lisandro"). It gives no roles, employment dates or remote/on-site status, so none are shown. Markers
  say "Headquarters" or "Office" as the data does; associated projects are shown only where a case study exists.
- **Tools:** Balsamiq, Whimsical, Docker and Supabase were requested but do not appear anywhere in the original
  portfolio; they are included on the owner's word in the request.
