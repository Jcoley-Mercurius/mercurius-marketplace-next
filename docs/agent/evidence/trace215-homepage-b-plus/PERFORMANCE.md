# TRACE-215 performance: base against candidate

Same container, same production build mode (`next start`), synthetic fixture server, Chromium 159.0.8154.112, reduced motion, cache disabled, median of 5 loads. Base `f4ac6e7` measured 2026-12-26T17:33:12.622Z; candidate measured 2026-12-26T17:53:50.228Z. Local loopback: the numbers compare the two builds and are not field data. Both include the local 404 for the Vercel insights script, which exists only on Vercel.

## 1440 px, first screen, before scrolling

| Measure | Base | Candidate |
|---|---:|---:|
| LCP (ms) | 1,192 | 152 |
| CLS | 0.0002 | 0.0002 |
| TTFB (ms) | 9 | 25 |
| HTML (bytes) | 18,173 | 19,747 |
| Requests | 46 | 51 |
| Transferred (bytes) | 2,131,391 | 1,023,602 |
| Image requests | 5 | 7 |
| Image bytes | 1,347,107 | 299,092 |
| Script bytes | 538,714 | 478,132 |

## 1440 px, after scrolling the whole page

| Measure | Base | Candidate |
|---|---:|---:|
| LCP (ms) | 2,220 | 152 |
| CLS | 0.0002 | 0.0002 |
| TTFB (ms) | 9 | 25 |
| HTML (bytes) | 18,173 | 19,747 |
| Requests | 84 | 88 |
| Transferred (bytes) | 2,393,372 | 1,528,507 |
| Image requests | 7 | 15 |
| Image bytes | 1,484,065 | 685,692 |
| Script bytes | 598,286 | 537,742 |

## 390 px, first screen, before scrolling

| Measure | Base | Candidate |
|---|---:|---:|
| LCP (ms) | 1,260 | 140 |
| CLS | 0 | 0 |
| TTFB (ms) | 9 | 24 |
| HTML (bytes) | 18,173 | 19,747 |
| Requests | 35 | 33 |
| Transferred (bytes) | 1,081,819 | 807,166 |
| Image requests | 2 | 7 |
| Image bytes | 347,242 | 165,206 |
| Script bytes | 515,681 | 432,871 |

## 390 px, after scrolling the whole page

| Measure | Base | Candidate |
|---|---:|---:|
| LCP (ms) | 1,260 | 140 |
| CLS | 0 | 0 |
| TTFB (ms) | 9 | 24 |
| HTML (bytes) | 18,173 | 19,747 |
| Requests | 80 | 88 |
| Transferred (bytes) | 1,490,562 | 1,129,140 |
| Image requests | 6 | 12 |
| Image bytes | 582,802 | 284,774 |
| Script bytes | 598,286 | 537,742 |

The base hero text and image entered with an opacity animation, which delayed its LCP; the candidate has no entrance animation. `/` is now rendered per request (TTFB 9 ms static to about 25 ms locally).
