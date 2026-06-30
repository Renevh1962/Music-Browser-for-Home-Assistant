class MusicUI {
  constructor(config = {}, coverService = null) {
    this.config = config;
    this.coverService = coverService || new CoverService(config || {});
    this.resultsEl = document.getElementById('results');
    this.summaryEl = document.getElementById('searchSummary');
    this.connectionEl = document.getElementById('connectionStatus');
    this.logEl = document.getElementById('smallLog');
    this.relatedTracks = [];
    this.currentAlbums = [];
    this.playHandler = null;
    this.albumTrackLoader = null;
    this.artistAlbumsHandler = null;
    this.ensureAlbumModal();
  }

  setConnection(text, type = '') {
    this.connectionEl.textContent = text;
    this.connectionEl.className = 'status-pill ' + type;
  }

  setSummary(text) { this.summaryEl.textContent = text; }
  log(text) { this.logEl.textContent = text; }

  setAlbumTrackLoader(loader) {
    this.albumTrackLoader = loader;
  }

  setArtistAlbumsHandler(handler) {
    this.artistAlbumsHandler = handler;
  }

  renderResults(groups, playHandler) {
    this.playHandler = playHandler;
    if (!groups) {
      this.resultsEl.className = 'results empty-state';
      this.resultsEl.innerHTML = '<p>Begin met zoeken. Albums kun je direct afspelen op de Eversolo.</p>';
      return;
    }

    if (groups.error) {
      this.resultsEl.className = 'results empty-state';
      this.resultsEl.innerHTML = `<p>Er ging iets mis: ${escapeHtml(groups.error)}</p>`;
      return;
    }

    this.relatedTracks = groups._relatedTracks || [];
    this.currentAlbums = groups.albums || [];
    this.currentArtists = groups.artists || [];
    this.resultsEl.className = 'results';

    const title = groups._mode === 'artist' && groups._artistName
      ? `💿 Albums van ${escapeHtml(groups._artistName)}`
      : '💿 Albums';

    const html = [
      groups._mode === 'artist' ? this.renderArtistModeHeader(groups) : this.renderGroup('👤 Artiesten', groups.artists, 'artist', null),
      this.renderGroup(title, groups.albums, 'album', null)
    ].filter(Boolean).join('');

    this.resultsEl.innerHTML = html || '<div class="empty-state"><p>Geen resultaten gevonden.</p></div>';


    this.resultsEl.querySelector('#artistModeBack')?.addEventListener('click', () => {
      const input = document.getElementById('searchInput');
      if (input) input.dispatchEvent(new Event('input', { bubbles: true }));
    });

    this.resultsEl.querySelectorAll('[data-play-uri]').forEach(btn => {
      btn.addEventListener('click', (event) => {
        event.stopPropagation();
        playHandler(btn.dataset.playUri);
      });
    });

    this.resultsEl.querySelectorAll('[data-artist-albums]').forEach(btn => {
      btn.addEventListener('click', (event) => {
        event.stopPropagation();
        const index = Number(btn.dataset.artistAlbums);
        const artist = (this.currentArtists || [])[index];
        if (artist && this.artistAlbumsHandler) this.artistAlbumsHandler(artist);
      });
    });

    this.resultsEl.querySelectorAll('.artist-card[data-artist-index]').forEach(card => {
      card.addEventListener('click', (event) => {
        if (event.target.closest('button')) return;
        const index = Number(card.dataset.artistIndex);
        const artist = (this.currentArtists || [])[index];
        if (artist && this.artistAlbumsHandler) this.artistAlbumsHandler(artist);
      });
    });

    this.resultsEl.querySelectorAll('[data-album-detail]').forEach(btn => {
      btn.addEventListener('click', (event) => {
        event.stopPropagation();
        this.openAlbumDetails(Number(btn.dataset.albumDetail));
      });
    });

    this.resultsEl.querySelectorAll('.album-card[data-album-index]').forEach(card => {
      card.addEventListener('click', (event) => {
        if (event.target.closest('button')) return;
        this.openAlbumDetails(Number(card.dataset.albumIndex));
      });
    });

    // Albumhoezen worden na het renderen geladen met exact dezelfde image-test als de Cover Finder.
    this.coverService.decorateAlbumCovers(this.currentAlbums, this.relatedTracks, this.resultsEl, text => this.log(text));
  }

  renderGroup(title, items, type, maxItems) {
    if (!items || !items.length) return '';
    const cls = type === 'artist' ? 'artist-grid' : type === 'album' ? 'album-grid' : 'track-list';
    const visibleItems = maxItems ? items.slice(0, maxItems) : items;
    return `<div class="result-group result-group-${type}">
      <div class="group-title">${title}${type === 'album' ? ` <span class="group-count">(${items.length})</span>` : ''}</div>
      <div class="cards ${cls}">${visibleItems.map((item, index) => this.renderCard(item, type, index)).join('')}</div>
    </div>`;
  }

  renderArtistModeHeader(groups) {
    const artistName = groups._artistName || 'Artiest';
    const apiCount = groups._apiAlbumCount ?? 0;
    const filteredCount = groups._filteredAlbumCount ?? (groups.albums || []).length;
    return `<div class="artist-mode-banner">
      <div>
        <div class="artist-mode-kicker">Artiestmodus actief</div>
        <h2>${escapeHtml(artistName)}</h2>
        <p>Exact gefilterd op album-artiest. ${filteredCount} album(s) getoond van ${apiCount} API-resultaten.</p>
      </div>
      <button class="secondary-btn" id="artistModeBack" type="button">Terug naar zoeken</button>
    </div>`;
  }

  renderCard(item, type, index = 0) {
    if (type === 'artist') return this.renderArtistCard(item, index);
    if (type === 'album') return this.renderAlbumCard(item, index);
    return this.renderTrackCard(item);
  }

  renderArtistCard(item, index = 0) {
    const playable = item.uri && item.is_playable !== false;
    return `<article class="artist-card" data-artist-index="${index}">
      <div class="artist-avatar">👤</div>
      <div class="artist-info">
        <div class="item-title">${escapeHtml(itemTitle(item))}</div>
        <div class="item-meta">Artiest</div>
      </div>
      <div class="card-actions compact-actions">
        ${playable ? `<button class="play-btn" data-play-uri="${escapeHtml(item.uri)}">▶</button>` : ''}
        <button class="secondary-btn" data-artist-albums="${index}" title="Alle albums van deze artiest tonen">Albums</button>
      </div>
    </article>`;
  }

  renderAlbumCard(item, index) {
    const artist = firstArtist(item);
    const year = itemYear(item);
    const playable = item.uri && item.is_playable !== false;

    return `<article class="album-card" data-album-index="${index}">
      <div class="album-cover"><span class="cover-placeholder">💿</span></div>
      <div class="album-content">
        <div class="item-title">${escapeHtml(itemTitle(item))}</div>
        <div class="item-meta">${escapeHtml(artist || 'Onbekende artiest')}${year ? ` • ${escapeHtml(year)}` : ''}</div>
        <div class="item-debug">wacht op cover...</div>
      </div>
      <div class="card-actions">
        ${playable ? `<button class="play-btn" data-play-uri="${escapeHtml(item.uri)}">▶ Afspelen</button>` : ''}
        <button class="secondary-btn" data-album-detail="${index}" title="Albumdetails bekijken">Details</button>
      </div>
    </article>`;
  }

  renderTrackCard(item) {
    const artist = firstArtist(item);
    const album = item.album?.name ? ` • ${item.album.name}` : '';
    const playable = item.uri && item.is_playable !== false;

    return `<article class="track-card">
      <div class="track-thumb">♪</div>
      <div>
        <div class="item-title">${escapeHtml(itemTitle(item))}</div>
        <div class="item-meta">${escapeHtml(artist)}${escapeHtml(album)}</div>
      </div>
      <div class="card-actions compact-actions">
        ${playable ? `<button class="play-btn" data-play-uri="${escapeHtml(item.uri)}">▶</button>` : ''}
      </div>
    </article>`;
  }

  renderPlayer(player) {
    const media = player?.current_media;
    const cover = document.getElementById('nowCover');
    const title = document.getElementById('nowTitle');
    const meta = document.getElementById('nowMeta');
    const fill = document.getElementById('progressFill');
    const elapsed = document.getElementById('elapsed');
    const duration = document.getElementById('duration');

    if (!player) {
      title.textContent = 'Geen speler gevonden';
      meta.textContent = 'Controleer playerId in config.js';
      return;
    }

    if (!media) {
      cover.innerHTML = '♪';
      title.textContent = player.name || 'DMP-A6';
      meta.textContent = `Status: ${player.playback_state || player.state || 'onbekend'}`;
      fill.style.width = '0%';
      elapsed.textContent = '0:00';
      duration.textContent = '0:00';
      return;
    }

    cover.innerHTML = media.image_url ? `<img src="${escapeHtml(media.image_url)}" alt="">` : '♪';
    title.textContent = media.title || 'Onbekende titel';
    meta.textContent = [media.artist, media.album].filter(Boolean).join(' • ');
    const e = media.elapsed_time || player.elapsed_time || 0;
    const d = media.duration || 0;
    fill.style.width = d ? Math.min(100, (e / d) * 100) + '%' : '0%';
    elapsed.textContent = formatTime(e);
    duration.textContent = formatTime(d);
  }

  ensureAlbumModal() {
    if (document.getElementById('albumModal')) return;
    const modal = document.createElement('div');
    modal.id = 'albumModal';
    modal.className = 'album-modal hidden';
    modal.innerHTML = `
      <div class="album-modal-backdrop" data-close-album-modal></div>
      <section class="album-modal-panel" role="dialog" aria-modal="true" aria-label="Albumdetails">
        <button class="modal-close" data-close-album-modal title="Sluiten">×</button>
        <div id="albumModalContent" class="album-modal-content"></div>
      </section>`;
    document.body.appendChild(modal);
    modal.addEventListener('click', (event) => {
      if (event.target.closest('[data-close-album-modal]')) this.closeAlbumDetails();
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') this.closeAlbumDetails();
    });
  }

  closeAlbumDetails() {
    const modal = document.getElementById('albumModal');
    if (modal) modal.classList.add('hidden');
  }

  async openAlbumDetails(index) {
    const album = this.currentAlbums[index];
    if (!album) return;

    const modal = document.getElementById('albumModal');
    const content = document.getElementById('albumModalContent');
    const artist = firstArtist(album) || 'Onbekende artiest';
    const title = itemTitle(album);
    const year = itemYear(album);
    let matchingTracks = this.albumTracks(album);
    let trackStatus = matchingTracks.length ? 'Tracklijst uit zoekresultaten' : 'Tracklijst ophalen...';

    modal.classList.remove('hidden');
    content.innerHTML = this.renderAlbumDetail(album, { title, artist, year, tracks: matchingTracks, cover: null, coverStatus: 'Hoes laden...', trackStatus });
    this.bindAlbumDetailButtons(content, album);

    const [cover, loadedTracks] = await Promise.all([
      this.coverService.findAlbumCover(album, this.relatedTracks).catch(() => ({ ok:false })),
      this.loadAlbumTracks(album).catch(err => ({ error: err.message, tracks: [] }))
    ]);

    if (loadedTracks && Array.isArray(loadedTracks.tracks) && loadedTracks.tracks.length) {
      matchingTracks = loadedTracks.tracks;
      trackStatus = `Tracklijst geladen via Music Assistant (${matchingTracks.length})`;
    } else if (loadedTracks && loadedTracks.error) {
      trackStatus = 'Tracklijst ophalen mislukt: ' + loadedTracks.error;
    } else if (!matchingTracks.length) {
      trackStatus = 'Geen tracks gevonden voor dit album';
    }

    content.innerHTML = this.renderAlbumDetail(album, {
      title,
      artist,
      year,
      tracks: matchingTracks,
      cover,
      coverStatus: cover.ok ? `Hoes: ${cover.width || 0}×${cover.height || 0}` : 'Geen werkende hoes gevonden',
      trackStatus
    });
    this.bindAlbumDetailButtons(content, album);
  }

  bindAlbumDetailButtons(content, album) {
    content.querySelector('[data-modal-play-album]')?.addEventListener('click', () => {
      if (album.uri && this.playHandler) this.playHandler(album.uri);
    });
    content.querySelectorAll('[data-modal-play-track]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (this.playHandler) this.playHandler(btn.dataset.modalPlayTrack);
      });
    });
  }

  async loadAlbumTracks(album) {
    if (!this.albumTrackLoader) return { tracks: [] };
    const result = await this.albumTrackLoader(album);
    if (Array.isArray(result)) return { tracks: result };
    if (result && Array.isArray(result.items)) return { tracks: result.items };
    if (result && Array.isArray(result.tracks)) return { tracks: result.tracks };
    return { tracks: [] };
  }

  renderAlbumDetail(album, data) {
    const tracks = data.tracks || [];
    const coverHtml = data.cover?.ok
      ? `<img src="${escapeHtml(data.cover.url)}" alt="${escapeHtml(data.title)}">`
      : `<span class="modal-cover-placeholder">💿</span>`;

    const trackList = tracks.length ? tracks.slice(0, 60).map((track, idx) => {
      const n = String(idx + 1).padStart(2, '0');
      const name = itemTitle(track);
      const uri = track.uri || '';
      const duration = track.duration || track.metadata?.duration || 0;
      return `<div class="modal-track-row">
        <span class="modal-track-number">${n}</span>
        <span class="modal-track-title">${escapeHtml(name)}</span>
        <span class="modal-track-duration">${duration ? escapeHtml(formatTime(duration)) : ''}</span>
        ${uri ? `<button class="modal-track-play" data-modal-play-track="${escapeHtml(uri)}">▶</button>` : ''}
      </div>`;
    }).join('') : `<div class="modal-track-empty">Geen tracklijst beschikbaar.</div>`;

    return `<div class="modal-detail-grid">
      <div class="modal-detail-left">
        <div class="modal-cover-fixed">${coverHtml}</div>
        <div class="modal-kicker">Albumdetails</div>
        <h2>${escapeHtml(data.title)}</h2>
        <div class="modal-artist-line">${escapeHtml(data.artist)}${data.year ? ` • ${escapeHtml(data.year)}` : ''}</div>
        <div class="modal-actions">
          ${album.uri ? `<button class="play-btn" data-modal-play-album>▶ Speel album</button>` : ''}
          <button class="secondary-btn" data-close-album-modal>Sluiten</button>
        </div>
        <div class="modal-cover-status">${escapeHtml(data.coverStatus || '')}</div>
        <div class="modal-uri">${escapeHtml(album.uri || '')}</div>
      </div>
      <div class="modal-detail-right">
        <div class="modal-info-grid">
          <div><span>Artiest</span><strong>${escapeHtml(data.artist)}</strong></div>
          <div><span>Album</span><strong>${escapeHtml(data.title)}</strong></div>
          <div><span>Jaar</span><strong>${escapeHtml(data.year || 'Onbekend')}</strong></div>
          <div><span>Tracks gevonden</span><strong>${tracks.length}</strong></div>
        </div>
        <div class="modal-divider"></div>
        <h3>Tracklijst${tracks.length ? ` (${tracks.length})` : ''}</h3>
        <div class="modal-track-status">${escapeHtml(data.trackStatus || '')}</div>
        <div class="modal-track-list">${trackList}</div>
      </div>
    </div>`;
  }

  albumTracks(album) {
    const albumTitle = this.coverService.norm(album?.name || album?.title);
    const albumArtist = this.coverService.norm(firstArtist(album));
    if (!albumTitle) return [];
    return (this.relatedTracks || []).filter(track => {
      const trackAlbumTitle = this.coverService.norm(track.album?.name || track.album?.title || track.album);
      if (!trackAlbumTitle || trackAlbumTitle !== albumTitle) return false;
      const trackArtist = this.coverService.norm(firstArtist(track));
      if (!albumArtist || !trackArtist) return true;
      return trackArtist.includes(albumArtist) || albumArtist.includes(trackArtist);
    });
  }
}
