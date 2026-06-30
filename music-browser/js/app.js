(function(){
  const config = window.MUSIC_BROWSER_CONFIG;
  const coverService = new CoverService(config || {});
  const ui = new MusicUI(config || {}, coverService);

  if (!config || !config.host || !config.token) {
    ui.setConnection('config.js ontbreekt', 'bad');
    ui.setSummary('Maak eerst music-browser/js/config.js op basis van config.template.js');
    return;
  }

  const api = new MusicApi(config);
  const player = new PlayerController(api, config);
  const search = new SearchController(api, config, coverService);
  ui.setAlbumTrackLoader((album) => api.albumTracks(album));
  ui.setArtistAlbumsHandler((artist) => search.showArtistAlbums(artist));

  player.onUpdate = (p) => ui.renderPlayer(p);
  search.onStatus = (text) => ui.setSummary(text);
  search.onResults = (groups) => ui.renderResults(groups, async (uri) => {
    ui.log('Afspelen: ' + uri);
    try {
      await player.play(uri);
      ui.log('Gestuurd naar Music Assistant');
    } catch (err) {
      ui.log('Afspelen mislukt: ' + err.message);
    }
  });

  async function boot(){
    try {
      ui.setConnection('Verbinden...');
      const info = await api.info();
      await api.connect();
      ui.setConnection(`Verbonden met MA ${info.server_version}`, 'ok');
      await player.loadPlayer();
      player.startPolling();
      ui.log('Release 0.6.5 artist filter • Player: ' + (player.player?.name || 'onbekend'));
      const last = localStorage.getItem('music-browser:last-query') || '';
      if (last) {
        document.getElementById('searchInput').value = last;
        search.setQuery(last);
      }
    } catch (err) {
      ui.setConnection('Geen verbinding', 'bad');
      ui.setSummary('Opstarten mislukt: ' + err.message);
      ui.log(err.message);
    }
  }

  document.getElementById('searchInput').addEventListener('input', e => search.setQuery(e.target.value));
  document.getElementById('clearSearch').addEventListener('click', () => {
    document.getElementById('searchInput').value = '';
    search.setQuery('');
  });
  document.querySelectorAll('[data-query]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.getElementById('searchInput').value = btn.dataset.query;
      search.setQuery(btn.dataset.query);
    });
  });
  document.getElementById('playPauseBtn').addEventListener('click', () => player.playPause().catch(err => ui.log(err.message)));
  document.getElementById('nextBtn').addEventListener('click', () => player.next().catch(err => ui.log(err.message)));
  document.getElementById('prevBtn').addEventListener('click', () => player.previous().catch(err => ui.log(err.message)));

  boot();
})();
