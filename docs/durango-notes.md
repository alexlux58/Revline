# 2023 Dodge Durango SRT Hellcat

Revline builds this SUV locally from original Three.js geometry in [src/durango.js](../src/durango.js). The two public mesh candidates reviewed were a [police Durango](https://sketchfab.com/3d-models/dodge-durango-538223ce135841d2bb40403ea7a95cc3) and a [Citadel](https://sketchfab.com/3d-models/dodge-durango-a002492dce1b40b797034a6c160cc297). Both had the wrong trim. No third-party mesh, photograph or manufacturer design file is embedded in this model.

## Proportions

[Dodge’s U.S. 2023 Durango and Durango SRT specifications, pages 7–8](https://s3.amazonaws.com/chryslermedia.iconicweb.com/mediasite/specs/2023_DG_Durango_DurangoSRT_SP.pdf#page=7) give these dimensions for the Hellcat.

| Measurement | Reference |
| --- | ---: |
| Wheelbase | 3,042 mm |
| Overall length | 5,104 mm |
| Body width | 1,940 mm |
| Width including mirrors | 2,172 mm |
| Height to antenna | 1,831 mm |
| Front and rear track | 1,637 mm and 1,645 mm |
| Ground clearance | 200 mm |

The stock body uses the front and rear axle centers as anchors for the wheel openings. The shared [wheel system](../src/wheels.js) handles steering and rolling separately. These dimensions establish the model's proportions. Panel contours, interior, badges, underbody and wheel hardware are visual approximations.

## Visual references

- [Stellantis’s 2023 Hellcat announcement](https://blog.stellantisnorthamerica.com/2022/08/15/the-cat-is-back-2023-dodge-durango-srt-hellcat-most-powerful-suv-ever-returns-to-dodge-lineup/) and the [2023 Durango brochure](https://ddztmb1ahc6o7.cloudfront.net/downtownchrysler/wp-content/uploads/2024/01/08045401/2023-durango.pdf#page=17) guided the hood scoop, heat extractors, upper grille and outboard cooling ducts.
- The [side profile](https://a57.foxnews.com/static.foxnews.com/foxnews.com/content/uploads/2022/08/1200/675/durango-side.jpg?tl=1&ve=1) and [rear three-quarter view](https://s1.cdn.autoevolution.com/images/news/gallery/why-dodge-s-2023-durango-srt-hellcat-has-been-so-controversial_3.jpg) guided the shoulder line, sloped rear door frame, cargo windows and spoiler.
- The [rear view](https://www.augustmotorcars.com/imagetag/1727/6/f/Used-2023-Dodge-Durango-SRT-Hellcat-Premium-1768298615.jpg) shows the full-width lamp outline, reverse lenses, hatch and dual exhaust.

## Checking a build

Orbit the SUV to inspect the hood openings, beltline, three rows of side glass and continuous tail lamp. Look through the windshield for the front seats and steering wheel. Brake in chase view to brighten the rear light guides and center stop lamp. Switching to the garage cutaway should hide the entire outer model, including the glass, interior insert and badges.
