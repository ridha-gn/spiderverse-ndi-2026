# 3D models of the immersive visit: audit and replacement plan

> Scope: the 35 objects shown in the display cases of `/immersion`.
> Code: `src/app/immersion/_three/models/*.ts` (one function per exhibit), registered in `_three/objects.ts`.
> Status on 2 December 2026: every exhibit has a detailed model **built in code by the team**.
> **Batches 1 and 2 are integrated** (section 3): sixteen exhibits now show a real asset in place of
> one part of their model. Batch 3 is not downloaded; it waits for a human go-ahead.

## 1. Where we stand

The first prototype showed one flat icon per exhibit, extruded: a placeholder. Those are gone.
Each exhibit now has its own model made of real parts (a lander with legs and ice screws, a vial
with a syringe, a wheelchair with spokes), with materials, textures drawn in code and a small
animation. A unit test (`world.test.ts`) fails if an exhibit has no model or a model has no exhibit,
and an unknown id shows a red ring and a console warning instead of a disguised placeholder.

These models are **scale models, not scans**. They are honest and light (no file to download,
the whole visit is code), but they are not photorealistic. The plan below says, exhibit by exhibit,
where a genuine asset exists, what it costs in megabytes and what its licence asks of us.

### Rules we apply

1. Only assets that are free to reuse and to redistribute in a public repository: public domain,
   CC0, CC BY, CC BY-SA. Anything "personal use" or "non-commercial, no redistribution" is rejected.
2. Every third-party asset is listed in `CREDITS.md` with author, source and licence, and credited in
   the visit itself when the licence asks for it (CC BY, CC BY-SA).
3. Third-party assets are **not** MIT. They live in `public/models/` with their own licence note, never
   mixed into the code licence. CC BY-SA files stay CC BY-SA, including our converted or reduced copies.
4. No logos or trademarks on the models (NASA insignia, SpaceX, Let's Encrypt, the UN SDG wheel).
5. Budget: about 2 MB per model after compression, 20 MB for the whole visit, loaded room by room.
6. A model must show the right thing. A bobcat is not an Iberian lynx; a Raspberry Pi 3 is not the
   2012 Model B. When the right asset does not exist, we keep our own model and say so.

## 2. Audit, room by room

"Today" is what the visitor sees now. "Real asset" is the best legal file found. Sizes are the
downloads as published (before our compression). "Login" means a free Sketchfab account is needed,
so a human has to download the file by hand.

### Salle Espace

| Exhibit | Today (built in code) | Real asset found | Decision |
|---|---|---|---|
| espace-01 Philae, 2014 | Two-lobed comet (displaced sphere, rock texture) and a detailed Philae: hexagonal body, solar cells, three legs with ice screws. **Philae is drawn far too big for the comet, on purpose**, so it can be seen. | Comet 67P shape model, Wikimedia Commons, STL 5.21 MB, CC BY-SA 3.0 IGO (ESA/Rosetta/NAVCAM). Philae itself: **none** (ESA's own model forbids redistribution). | Replace the comet with the real shape (convert to GLB, reduce). Keep our Philae. |
| espace-02 Gravitational waves, 2015 | Space-time grid with travelling ripples, two black holes in orbit. | None (no LIGO model; NASA's LISA is another instrument). | Keep. A phenomenon, not an object. |
| espace-03 Reusable rocket, 2015 | First stage on its pad: soot gradient, grid fins, four legs, nine engines. | "SpaceX Falcon 9 and Dragon 2" by Forest Katsch, Sketchfab, GLB 13.4 MB, CC BY 4.0, login. Carries SpaceX logos; Dragon to remove. | Keep ours for now. Optional later, after removing logos and capsule. |
| espace-04 Black hole image, 2019 | Black sphere, glowing ring, gas disc of particles. | No 3D. The real EHT image: `eso1907a.jpg`, 0.41 MB, CC BY 4.0 (EHT Collaboration). | Keep the model, **add the real image** as a framed print in the case. |
| espace-05 Webb, 2022 | 18 gold hexagons, secondary mirror on its tripod, five-layer sunshield, bus, solar array. | NASA 3D Resources, "James Webb Space Telescope (B)" GLB 1.0 MB, or (A) 4.71 MB. Public domain, NASA media guidelines. No login. | **Replace** with NASA (B). Easiest and most visible win. |
| espace-f1 Lunar salad, 2038 (imagined) | Glass dome, lamp, two plants on regolith. | Arabidopsis plant, Sketchfab, CC BY 4.0, 2.3 MB, login. | Keep. Imagined object, our model fits. |
| espace-f2 Far-side observatory, 2041 (imagined) | Lander with four antennas on lunar ground. | NASA Moon globe GLB 3.28 MB (public domain) for the ground only. | Keep. |

### Salle Santé

| Exhibit | Today (built in code) | Real asset found | Decision |
|---|---|---|---|
| sante-01 CRISPR, 2012 | Cas9 as a lumpy protein, DNA double helix through it, guide RNA. | Cas9 with guide RNA and DNA (PDB 5F9R), NIH 3D 3DPX-003784, GLB 1.26 MB, public domain. No login. | **Replace**: the real molecule. |
| sante-02 Polio, 2020 | Virus capsid of blue and pink spheres. | Poliovirus capsid (PDB 2PLV), NIH 3D 3DPX-002406, GLB 13.36 MB, 443k triangles, public domain. | Replace **after reduction** to about 40k triangles. |
| sante-03 Malaria vaccine, 2021 | Vaccine vial with label and a syringe. | Plasmodium merozoite (stylised), NIH 3D 3DPX-000005, GLB 7.32 MB, public domain. No correct mosquito (the free scans are Aedes and Culex, the wrong genus). | Keep the vial. Optional: add the parasite beside it, reduced. |
| sante-04 Child survival, 2022 | Baby scale with a curved tray. | None. | Keep. |
| sante-05 mRNA vaccines, 2023 | Lipid nanoparticle cut open, RNA strand inside. | Spike protein (PDB 6VSB), NIH 3D 3DPX-013050, GLB 1.51 MB, **CC BY 4.0**. No lipid nanoparticle model exists. | Keep the nanoparticle. Optional: add the spike beside it, with credit. |
| sante-f1 Last Guinea worm, 2032 (imagined) | Clay water jar, cloth filter, pipe filter. | None. | Keep. |
| sante-f2 Gene scissors as care, 2040 (imagined) | Red blood cells, one sickle cell, DNA. | Haemoglobin S (PDB 2HBS), NIH 3D 3DPX-000211, GLB 0.74 MB, public domain. | Optional addition. |

### Salle Planète

| Exhibit | Today (built in code) | Real asset found | Decision |
|---|---|---|---|
| planete-01 Paris Agreement, 2015 | Desk globe on a brass arm. **Continents are drawn by hand and simplified.** | NASA Blue Marble colour map 2.57 MB, GEBCO relief 1.24 MB, Black Marble night lights 0.78 MB: all public domain, direct. Clouds: Solar System Scope 0.97 MB, CC BY 4.0. | **Replace the textures** (resized to 2048 x 1024). Also fixes the three other globes below. |
| planete-02 Cheap solar, 2020 | Two framed panels of cells on a tilted rack. | Quaternius solar panel, GLB 0.04 MB, CC0 (stylised, less detailed than ours). Realistic: rivetech, Sketchfab, 7.3 MB, CC BY 4.0, login. | Keep ours. |
| planete-03 Ozone layer, 2023 | Earth, ozone shell, satellite on its orbit. | NASA Aura satellite GLB 1.41 MB, public domain. NASA Ozone Watch polar map PNG 0.31 MB, public domain. | Replace the satellite with Aura; add the real ozone map over the pole. |
| planete-04 Iberian lynx, 2024 | Bronze statuette of a seated lynx: ear tufts, spotted coat, short tail. | **No Iberian lynx model anywhere.** A CC BY bobcat exists (2.6 MB) but it is another species. | Keep the statuette. Do not pass a bobcat off as a lynx. |
| planete-05 High seas treaty, 2026 | Block of ocean with a whale, a shoal and corals. | Humpback whale by Allie2k, Sketchfab, 8.1 MB, CC BY 4.0, login. Fin whale, Poly by Google, GLB 0.52 MB, CC BY 3.0, direct. | Optional: swap the whale. |
| planete-f1 30 % protected, 2030 (imagined) | Ten hexagonal tiles, three protected (forest, reef). | Staghorn coral scan (USNM 1171477), Smithsonian, GLB 1.48 MB Draco, **CC0**. | Add the real coral on the reef tile. |
| planete-f2 Fusion, 2039 (imagined) | Tokamak cut open: D-shaped coils, solenoid, plasma ring. | **None legal** (ITER's terms forbid redistribution). | Keep. |

### Salle Numérique

| Exhibit | Today (built in code) | Real asset found | Decision |
|---|---|---|---|
| numerique-01 35-dollar computer, 2012 | Board with tracks, ports, chips and a 26-pin header, on a stand. | **None for the 2012 Model B** (only later boards exist). | Keep. |
| numerique-02 Free web security, 2015 | Brass padlock in front of a certificate with a seal. | Quaternius padlock, 0.03 MB, CC0 (cartoon face). Realistic padlock, Sketchfab, 10.2 MB, CC BY 4.0, login. | Keep ours. |
| numerique-03 Half of humanity online, 2018 | Night globe, arcs and travelling pulses. | Black Marble night lights (see planete-01). | Replace the texture only. |
| numerique-04 Universal code library, 2020 | Open book of code and a commit graph. | Nothing specific. (The Apollo 11 panel scan, Smithsonian, CC0, 3.65 MB, is only loosely related.) | Keep. |
| numerique-05 200 million proteins, 2022 | Ribbon coloured like a confidence scale. **Illustrative shape, not a real protein.** | AlphaFold entry AF-P69905-F1 (haemoglobin alpha), PDB file about 0.1 MB, CC BY 4.0. | **Replace** with the real predicted structure (ribbon built from the file), with credit. |
| numerique-f1 Every school connected, 2034 (imagined) | Schoolhouse, dish, signal waves. | Schoolhouse, Poly by Google, 1.49 MB, CC BY 3.0 (North American style). | Keep. |
| numerique-f2 Memory in DNA, 2041 (imagined) | Glass capsule holding a helix, on a cradle. | DNA strand by Lin Fisher, 0.81 MB, CC BY 3.0. | Keep. |

### Salle Société

| Exhibit | Today (built in code) | Real asset found | Decision |
|---|---|---|---|
| societe-01 Disability rights convention, 2006 | Wheelchair with spoked wheels and a page of Braille. | Poly Haven `wheelchair_01` by Garreth Dean, glTF 1.75 MB at 1k, **CC0**, photoreal. | **Replace** the chair, keep our Braille page. |
| societe-02 Galaxy Zoo, 2007 | Spiral galaxy of points and a magnifying glass. | Sketchfab only. | Keep (points are the right technique). |
| societe-03 Repair Café, 2009 | Toaster, cable, tools on a workbench. | Poly Haven screwdriver 1.54 MB, pliers 2.02 MB, toolbox 2.75 MB: CC0. | Replace the tools; keep our toaster. |
| societe-04 17 goals, 2015 | Ring of 17 blocks in our own hues around a globe. **Deliberately not the UN emblem**: the SDG wheel and icons may not be altered or combined. | Not applicable. | Keep. |
| societe-05 Safe drinking water, 2022 | Village hand pump, bucket, falling drop. | Hand pumps on Sketchfab, CC BY 4.0, 0.8 to 2.0 MB, login. | Optional. |
| societe-f1 Every class helps research, 2036 (imagined) | Microscope and a tablet. | Poly Haven `vintage_microscope` 2.31 MB, CC0. | **Replace** the microscope. |
| societe-f2 Water in every home, 2040 (imagined) | House frame, sink, tap, glass of water. | Sketchfab tap, CC BY 4.0, 3.8 MB, login. | Keep. |

### Totals

- 35 exhibits, 35 models built in code, 0 placeholders.
- 16 exhibits show a real asset. Batch 1: espace-05, planete-01, planete-03, planete-f1,
  numerique-03, sante-01, sante-f2, societe-01, societe-03, societe-04, societe-f1. Batch 2:
  espace-01, espace-04, numerique-05, sante-02, sante-05 (and the clouds of planete-01).
- 8 exhibits where nothing legal exists (Philae, LIGO, baby scale, Guinea-worm filter, Iberian lynx,
  tokamak, Raspberry Pi Model B, lipid nanoparticle): our own models stay, on purpose.

## 3. Replacement plan

Each batch is independent, ends with the definition of done, and only starts once a human has
approved the downloads listed in it.

### Batch 1: direct files, public domain or CC0 (no login, no share-alike)

| File | Source | Size | Licence | Used by |
|---|---|---|---|---|
| `James Webb Space Telescope (B).glb` | github.com/nasa/NASA-3D-Resources | 1.0 MB | Public domain (NASA) | espace-05 |
| `Aura (B).glb` | github.com/nasa/NASA-3D-Resources | 1.41 MB | Public domain (NASA) | planete-03 |
| Cas9 5F9R GLB (3DPX-003784) | 3d.nih.gov | 1.26 MB | Public domain | sante-01 |
| Haemoglobin S 2HBS GLB (3DPX-000211) | 3d.nih.gov | 0.74 MB | Public domain | sante-f2 |
| Blue Marble colour map | assets.science.nasa.gov | 2.57 MB | Public domain (NASA) | planete-01, planete-03, societe-04 |
| GEBCO relief map | assets.science.nasa.gov | 1.24 MB | Public domain (NASA, GEBCO) | same |
| Black Marble 2016 night map | assets.science.nasa.gov | 0.78 MB | Public domain (NASA) | numerique-03 |
| `wheelchair_01` glTF, 1k | polyhaven.com | 1.75 MB | CC0 | societe-01 |
| `vintage_microscope` glTF, 1k | polyhaven.com | 2.31 MB | CC0 | societe-f1 |
| `screwdriver`, `pliers` glTF, 1k | polyhaven.com | 3.56 MB | CC0 | societe-03 |
| Staghorn coral scan, low | 3d-api.si.edu | 1.48 MB | CC0 (Smithsonian) | planete-f1 |

**Done on 2 December 2026.** About 18 MB downloaded, 9.7 MB shipped in `public/models/` (28 files):
the Earth maps are resized to 2048 x 1024, the microscope textures re-encoded, the tool textures
resized to 512 px; the five `.glb` files are unchanged. Draco's decoder (0.76 MB, Apache-2.0, part of
three.js) is served from `public/draco/` for the NASA and Smithsonian files, which are Draco-compressed.

What is real and what is still ours, exhibit by exhibit:

| Exhibit | Real asset | Still built in code |
|---|---|---|
| espace-05 | The whole telescope (NASA). Mirror and foil re-tinted. | Nothing. |
| planete-01 | Colour and relief maps of the Earth (NASA). | Sphere, atmosphere, stand. |
| planete-03 | Aura satellite (NASA); Earth maps. | Ozone layer, orbit. |
| planete-f1 | Staghorn coral on the reef tile (Smithsonian), tinted. | Tiles, trees, water. |
| numerique-03 | Night lights map (NASA). | Sphere, cables, relay points. |
| sante-01 | Cas9 with its guide RNA and DNA (NIH 3D). | Nothing. |
| sante-f2 | Sickle haemoglobin molecule (NIH 3D). | Red cells, DNA strand. |
| societe-01 | Wheelchair (Poly Haven). | Braille page and lectern. |
| societe-03 | Screwdriver and pliers (Poly Haven). | Toaster, bench, plug. |
| societe-04 | Earth maps (NASA). | The seventeen panels, base. |
| societe-f1 | Microscope (Poly Haven). | Tablet, table. |

### Batch 2: files with a credit or share-alike duty

| File | Source | Size | Licence and duty | Used by |
|---|---|---|---|---|
| `67P-Churyumov-Gerasimenko.stl` | commons.wikimedia.org | 5.21 MB | CC BY-SA 3.0 IGO: credit "ESA/Rosetta/NAVCAM", our converted file stays CC BY-SA | espace-01 |
| `eso1907a.jpg` (M87*) | eso.org | 0.41 MB | CC BY 4.0: credit "EHT Collaboration" | espace-04 |
| `AF-P69905-F1-model_v6.pdb` | alphafold.ebi.ac.uk | 0.1 MB | CC BY 4.0: credit AlphaFold DB (Google DeepMind, EMBL-EBI) | numerique-05 |
| Spike 6VSB GLB (3DPX-013050) | 3d.nih.gov | 1.51 MB | CC BY 4.0: credit the submitter and PDB 6VSB | sante-05 |
| Poliovirus 2PLV GLB (3DPX-002406) | 3d.nih.gov | 13.36 MB | Public domain; **must be reduced** before it ships | sante-02 |
| `2k_earth_clouds.jpg` | solarsystemscope.com | 0.97 MB | CC BY 4.0: credit Solar System Scope | planete-01 |

**Done on 2 December 2026.** 21.6 MB downloaded, 4.5 MB shipped. `scripts/prepare-3d-assets.mjs`
converts the comet from STL (shape untouched, 1.25 MB), simplifies the poliovirus from 443,000 to
80,000 triangles (1.13 MB) and draws the AlphaFold prediction as a backbone tube in its confidence
colours (0.3 MB). The black hole picture is cropped and resized (24 KB), the cloud map converted to
greyscale (0.29 MB), the spike file unchanged (1.51 MB). The comet file stays under CC BY-SA 3.0 IGO.

| Exhibit | Real asset | Still built in code |
|---|---|---|
| espace-01 | Shape of comet 67P (ESA/Rosetta/NAVCAM). | Philae (no reusable model exists), jets. Philae is placed on the real ground by a ray cast. |
| espace-04 | The 2019 picture of M87* (EHT Collaboration). | Black sphere, moving gas. |
| numerique-05 | AlphaFold's prediction for haemoglobin alpha, as a backbone tube. | Nothing. |
| sante-02 | Poliovirus capsid (NIH 3D), simplified. | Nothing. |
| sante-05 | Spike protein (NIH 3D). | Lipid nanoparticle and RNA strand (no model exists). |
| planete-01 | Cloud layer (Solar System Scope), on top of the NASA maps. | Stand, atmosphere. |

The credit that CC BY and CC BY-SA ask for is shown under the exhibit, in the panel of the visit
(`src/app/immersion/credits.ts`), for every exhibit with a real asset.

### Batch 3: needs a human with a free Sketchfab account (optional)

Falcon 9 (Forest Katsch, CC BY 4.0, 13.4 MB, logos to remove), humpback whale (Allie2k, CC BY 4.0,
8.1 MB), hand pump (sandeep7, CC BY 4.0, 0.8 MB). Only worth it if time remains: each one needs
manual download, cleaning and texture reduction.

## 4. How a real asset enters the visit

1. Download into `public/models/<exhibit-id>/` with a `LICENSE.txt` next to it (source URL, author,
   licence, date, what we changed).
2. Prepare: convert STL to GLB, reduce heavy meshes to at most about 100k triangles, resize textures
   to 1024 px. `scripts/prepare-3d-assets.mjs` does the conversions we needed without Blender.
3. Load with `GLTFLoader` from `three/examples/jsm` (already part of `three`, no new dependency;
   `DRACOLoader` only for the two Smithsonian scans, or re-export them without Draco).
4. In the exhibit's model function, wrap the part to replace in a group and call
   `real(group, "<exhibit-id>/<file>", options)` from `_three/assets.ts` (or `realMap(material, slot,
   file)` for a texture). The asset is scaled into the box of the part it replaces. **The code-built
   model stays as the instant version and as the fallback**: the visit shows it at once, swaps in the
   real asset when it has arrived, and keeps it if the file fails (logged through `logger`, never
   silent). Visitors who asked their browser to save data keep the code-built models.
5. Files are requested when the visit starts, in the background: the first screen never waits for
   them. Loading per room is a possible refinement if more batches come in.
6. Test the model inside its case (`/immersion?debug=1`, then `__musee3d.show("<id>")`), on desktop
   and on a phone, then add the credit line to `CREDITS.md` and to `src/app/immersion/credits.ts`
   (shown in the exhibit's panel; required for CC BY and CC BY-SA).

## 5. Rejected, and why

| Asset | Reason |
|---|---|
| ESA Scifleet Philae model | ESA terms: personal, non-commercial use, no redistribution. Cannot live in a public MIT repository. |
| ITER 3D package | ITER terms: no modification, no redistribution; 6.4 GB. |
| UN SDG wheel and icons | Trademark-like rules: no alteration, no combination with other elements. |
| Bobcat as "Iberian lynx" | Wrong species. Would be a false exhibit. |
| Raspberry Pi 3 as the 2012 board | Wrong object (four USB ports, 40 pins). |
| Aedes and Culex mosquito scans | Wrong genus for malaria (Anopheles). |
| Branded phone and rocket models | Logos and designs are trademarks even when the file is CC BY. |
