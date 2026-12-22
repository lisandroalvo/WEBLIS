# Performance standards

## Targets
- Gallery interaction at 60 fps on desktop (median frame ≤ 16.7 ms; at 120 Hz, ≤ 8.4 ms); no layout shift.
- Films: 25 fps (or the footage's rate); web mp4 ≤ ~6 MB and webm ≤ ~7 MB for a 20 s 1600×1080 film
  (validator warns over 12 MB per file).
- Nothing of a case study loads on the home page. In a case study only the visible and adjacent media load
  (`preload="none"` + `data-src`, IntersectionObserver ±60 % of the viewport).
- One shared WebGL canvas per page; textures upload only when a frame changes; the loop stops when idle.
- Phones: no WebGL, one playing video (the most visible).
- Reduced motion: no bend, no entrances, no autoplay.

## Measured (Travelers `travelers-v3.html`, local server, 2026-12-21, while a Blender render was running)
| Run | Median frame | p95 | Frames > 33 ms | JS heap | Console errors |
|---|---|---|---|---|---|
| Chrome 1920 | 8.3 ms | 10.3 ms | 19 of 3512 | 2.1 MB | 0 |
| Chrome 1440 | 8.3 ms | 10.3 ms | 7 of 3273 | 2.7 MB | 0 |
| Chrome 1280 | 8.3 ms | 10.2 ms | 1 of 3334 | 2.7 MB | 0 |
| WebKit 1440 | 16 ms | 30 ms | 35 of 1527 | n/a | 0 |
Media: film C 3.0 MB webm / 5.6 MB mp4; Video 02 6.1 MB webm / 4.4 MB mp4.

## Not yet measured / proposed
Repeated navigation between several showcase pages (only one exists), memory after leaving a page, real
iPhone/Android devices, Firefox.
