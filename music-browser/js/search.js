class SearchController {
  constructor(api, config, coverService) {
    this.api = api;
    this.config = config;
    this.coverService = coverService;
    this.onResults = () => {};
    this.onStatus = () => {};
    this.currentQuery = '';
    this.searchDebounced = debounce((query) => this.performSearch(query), 300);
  }

  setQuery(query) {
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

  async performSearch(query) {
    try {
      const result = await this.api.search(query, this.config.searchLimit || 40);
      if (query !== this.currentQuery) return;

      const tracks = result.tracks || [];
      const albums = result.albums || [];

      const groups = {
        artists: result.artists || [],
        albums,
        tracks,
        playlists: result.playlists || [],
        _relatedTracks: tracks
      };

      const possibleCovers = groups.albums.filter(a => this.coverService.albumImageValue(a, tracks)).length;
      this.onStatus(`${groups.artists.length} artiest(en), ${groups.albums.length} album(s), ${groups.tracks.length} track(s) • ${possibleCovers} mogelijke albumhoes/hoezen`);
      this.onResults(groups);
    } catch (err) {
      this.onStatus('Zoeken mislukt: ' + err.message);
      this.onResults({ error: err.message });
    }
  }
}
