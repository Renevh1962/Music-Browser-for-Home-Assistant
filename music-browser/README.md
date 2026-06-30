# Music Browser for Home Assistant

Release v0.6.5.

Deze versie voegt een artiestmodus toe. Klik op een artiestkaart of op de knop `Albums` om alleen albums van die exacte artiest te tonen. Dit voorkomt dat albums van andere artiesten verschijnen omdat er toevallig een tracktitel met dezelfde zoekterm op staat.

## Installatie

Kopieer de map `music-browser` over je bestaande map in Home Assistant:

```text
/config/www/mkw/music-browser/
```

Je persoonlijke bestand `js/config.js` zit niet in deze release en blijft intact.

Open daarna:

```text
http://192.168.2.39:8123/local/mkw/music-browser/index.html?v=065
```

## Test

1. Zoek op `Heart`.
2. Klik op de artiest `Heart` of op de knop `Albums`.
3. Controleer dat alleen albums van Heart zichtbaar blijven.
4. Zoek op `Genesis` en test albumdetails en tracklijst.
