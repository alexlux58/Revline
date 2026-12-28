# Vehicle body credits · Revline 0.5

The following Sketchfab contributors released their models under [Creative Commons Attribution 4.0](https://creativecommons.org/licenses/by/4.0/). Retain this attribution with the adapted meshes and renders.

- [Dodge Challenger SRT Hellcat 2015](https://sketchfab.com/3d-models/dodge-challenger-srt-hellcat-2015-94208b77d32a4934afd88f52615fd4b8) by preslav.petkov0606 (1138.glb)
- [Nissan GTR Nismo](https://sketchfab.com/3d-models/nissan-gtr-nismo-3b9783a52c754dbba6f7e08bb27c89a3) by JandroS (1500.glb)
- [Toyota GR Supra](https://sketchfab.com/3d-models/toyota-gr-supra-86f609515557438e93bd3c6145ef99ca) by 3dmodels.cars (638.glb)
- [Dodge Charger Hellcat SRT 2017](https://sketchfab.com/3d-models/dodge-charger-hellcat-srt-2017-f64d8f82960040228ee759516818e91b) by admoregam (855.glb)
- [Nissan Skyline R34 GT-R](https://sketchfab.com/3d-models/nissan-skyline-r34-gt-r-ff8fb2251dfa4bb9979e7022c5a6666c) by Lexyc16 (1284.glb)
- [BMW M3 Sedan topaz blue car](https://sketchfab.com/3d-models/bmw-m3-sedan-topaz-blue-car-981462d1149b48628fc3d8d993a3f959) by stefrolland (1236.glb)
- [Ford Mustang GT 2019](https://sketchfab.com/3d-models/ford-mustang-gt-2019-5b737fd21a5f432080ee32b12cf26a37) by broawz.n.nove (1388.glb)
- [Dodge Viper, 2010](https://sketchfab.com/3d-models/dodge-viper-2010-feb6d7152f23488a96e23ed34e29c3b9) by dixmp (1572.glb)
- [Bmw-m4](https://sketchfab.com/3d-models/bmw-m4-f0573c2e219f4b37b0df10f23c3f2e82) by lukas.ohmer (480.glb)
- [BMW M2](https://sketchfab.com/3d-models/bmw-m2-394feedd0a0742c595917c7b0f6edcad) by Manuel Contento (746.glb)
- [Camaro](https://sketchfab.com/3d-models/camaro-b783385b7e3b4040b8a58a651eb63023) by Víctor Hernández (211.glb)
- [Chevrolet Corvette C8 Stingray](https://sketchfab.com/3d-models/chevrolet-corvette-c8-stingray-1f805cf2bf1544248c2cdebe16e6a913) by Hyap (1273.glb)
- [Mercedes C63-AMG- Ready V2](https://sketchfab.com/3d-models/mercedes-c63-amg-ready-v2-9b54bdab1e4946dbbde1e6c285541c43) by Akashvyavahare (884.glb)

Retrieved through [Objaverse 1.0](https://huggingface.co/datasets/allenai/objaverse), Deitke et al., [Objaverse, a Universe of Annotated 3D Objects](https://arxiv.org/abs/2212.08051). The collection has an [ODC Attribution 1.0](https://opendatacommons.org/licenses/by/1-0/) database license. Individual assets retain their listed licenses. Attribution follows the contributor and license records on the original listings. The project has no affiliation with vehicle manufacturers. These asset licenses do not cover vehicle marks.

## Visual substitutions

These are artist interpretations. The garage card and simulation describe the selected build. An exterior can represent an earlier model year or a related trim. Do not use the renderings to identify parts or measure fitment.

- The four Challengers share the 2015 reference with revised lighting and arches. The SXT retains the reference's vented hood. Both Chargers use a 2017 body. The GT-R Premium uses a Nismo-style body.
- M2, M3, M4, Mustang, Camaro and Viper use earlier styling. The M5 uses a lengthened M3 shell. The C 63 uses a four-door model in place of a coupé. The Supra, R34 and C8 are visual approximations, too.
- The Durango, TRX and Raptor use Revline's procedural geometry. All wheels, brakes and the mechanical teaching assemblies are stylized. The exterior and first-person cockpit are separate models.

## Rebuilding the body library

Revline normalizes axes and dimensions, removes wheels, replaces textures and materials, combines panels by finish, simplifies triangles and encodes geometry for local loading. The C 63 has mirrored panels, replacement light clusters and new grille inserts. The Challenger and GT-R have additional optics. The application supplies paint, glass, lighting, wheels, suspension and collision animation. Each instance owns its deformable surfaces.

The [source manifest](../tools/body-sources.json) records each author's link, collection path and SHA-256 digest. To regenerate the packed data, place the corresponding GLBs in `model-sources/` using the numeric filenames above. Resolve collection paths against `https://huggingface.co/datasets/allenai/objaverse/resolve/main/`. Run `node tools/pack-bodies.mjs` from the project root or set `MODEL_DIR` to the local directory. For one shell, run `node tools/pack-bodies.mjs challenger`. The [recipes](../tools/body-recipes.mjs) map the material slots. No source GLBs or web requests are needed for a normal offline build.

Keep these credits with public captures or copies. The portable game includes them in Settings and in its source notices.
