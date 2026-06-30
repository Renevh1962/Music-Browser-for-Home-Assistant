## v0.7.0 - Search State Reset
- Reset van zoekstatus bij iedere nieuwe zoekopdracht.
- Resultaten worden eerst leeggemaakt voordat nieuwe resultaten worden opgebouwd.
- Voorbereiding voor oplossen albumlimiet.

# Changelog

## v0.6.5 - Artist filter

- Artiestkaarten zijn nu klikbaar.
- De knop `Albums` op een artiestkaart opent een nieuwe artiestmodus.
- Artiestmodus haalt albums op met `music/search`, `media_types: ["album"]`, `artist: gekozen artiest` en `limit: 500`.
- Albums worden daarna exact gefilterd op album-artiest, zodat bijvoorbeeld Heart geen albums van andere artiesten toont waar alleen een track met “Heart” op staat.
- Dubbele albums blijven bewust zichtbaar.
- Tracks blijven weg uit het hoofdresultaat.
- Albumdetails, tracklijst, afspeelknoppen en cover-engine blijven behouden.
- Cache-buster bijgewerkt naar `v=065`.

## v0.6.4 - Compact results

- Zoekresultaten tonen geen losse tracks meer.
- Albums worden niet meer visueel afgekapt op 25/30 resultaten.
- Music Assistant zoeklimiet verhoogd naar 250 resultaten per zoekopdracht.
- Dubbele albums blijven bewust zichtbaar.
- Tracklijst in albumdetail is compacter.
- Afspeelknoppen in tracklijst en albumkaarten zijn kleiner.
- Cache-buster bijgewerkt naar `v=064`.
