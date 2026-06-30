class SearchController {
  constructor(api, config, coverService) {
    this.api = api;
    this.config = config;
    this.coverService = coverService;
    this.onResults = () => {};
    this.onStatus = () => {};
    this.currentQuery = '';
    this.currentMode = 'search';
    this.searchDebounced = debounce((query) => this.performSearch(query), 300);
  }

  setQuery(query) {
    this.onResults({artists:[],albums:[],tracks:[],playlists:[],_relatedTracks:[],_mode:'search',_title:'Zoeken...'});
    this.currentMode = 'search';
    this.currentQuery = query.trim();
    localStorage.setItem('music-browser:last-query', this.currentQuery);
    if (this.currentQuery.length < 2) {
      this.onStatus('Typ minimaal 2 tekens.');
      this.onResults(null);
      return;
    }
    this.onStatus('Zoeken...');
    this.searchDebounced(this.currentQuery);
  }


  resetSearchState() {
    this.currentMode='search';
    this.currentQuery='';
    if (this.coverService && this.coverService.cache) this.coverService.cache.clear?.();
    this.onStatus('Zoekstatus gereset');
    this.onResults({artists:[],albums:[],tracks:[],playlists:[],_relatedTracks:[],_mode:'search',_title:'Resultaten'});
  }

  async performSearch(query) {
    try {
      const result = await this.api.search(query, this.config.searchLimit || 250);
      if (query !== this.currentQuery || this.currentMode !== 'search') return;

      const tracks = result.tracks || [];
      const albums = result.albums || [];

      const groups = {
        artists: result.artists || [],
        albums,
        // Tracks blijven intern beschikbaar voor albumdetails/coverfallback,
        // maar worden niet meer als losse zoekresultaten getoond.
        tracks: [],
        playlists: result.playlists || [],
        _relatedTracks: tracks,
        _mode: 'search',
        _title: 'Resultaten'
      };

      const possibleCovers = groups.albums.filter(a => this.coverService.albumImageValue(a, tracks)).length;
      this.onStatus(`${groups.artists.length} artiest(en), ${groups.albums.length} album(s) • ${possibleCovers} mogelijke albumhoes/hoezen`);
      this.onResults(groups);
    } catch (err) {
      this.onStatus('Zoeken mislukt: ' + err.message);
      this.onResults({ error: err.message });
    }
  }

  async showArtistAlbums(artist) {
    const artistName = itemTitle(artist);
    if (!artistName) return;

    this.currentMode = 'artist';
    this.currentQuery = artistName;
    localStorage.setItem('music-browser:last-query', artistName);
    this.onStatus(`Albums van ${artistName} ophalen...`);

    try {
      const limit = this.config.artistAlbumLimit || 500;
      const result = await this.api.searchAlbumsForArtist(artistName, limit);
      if (this.currentMode !== 'artist' || this.currentQuery !== artistName) return;

      const apiAlbums = result.albums || [];
      const tracks = result.tracks || [];
      const wanted = this.normArtistName(artistName);

      // Exacte artiestmodus: alleen albums waarvan de album-artiest exact overeenkomt.
      // Dubbelen blijven bewust zichtbaar.
      const filteredAlbums = apiAlbums.filter(album => {
        const artists = album.artists || [];
        return artists.some(a => this.normArtistName(a.name || a.title || a.item_id) === wanted);
      });

      const groups = {
        artists: [artist],
        albums: filteredAlbums,
        tracks: [],
        playlists: [],
        _relatedTracks: tracks,
        _mode: 'artist',
        _artist: artist,
        _artistName: artistName,
        _apiAlbumCount: apiAlbums.length,
        _filteredAlbumCount: filteredAlbums.length,
        _title: `Albums van ${artistName}`
      };

      const possibleCovers = filteredAlbums.filter(a => this.coverService.albumImageValue(a, tracks)).length;
      this.onStatus(`Albums van ${artistName}: ${filteredAlbums.length} getoond van ${apiAlbums.length} API-resultaten • ${possibleCovers} hoezen`);
      this.onResults(groups);
    } catch (err) {
      this.onStatus('Artiestalbums ophalen mislukt: ' + err.message);
      this.onResults({ error: err.message });
    }
  }

  normArtistName(value) {
    return String(value || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/^the\s+/, '')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  }
}
