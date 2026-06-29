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
  }

  setConnection(text, type = '') {
    this.connectionEl.textContent = text;
    this.connectionEl.className = 'status-pill ' + type;
  }

  setSummary(text) { this.summaryEl.textContent = text; }
  log(text) { this.logEl.textContent = text; }

  renderResults(groups, playHandler) {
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
    this.resultsEl.className = 'results';

    const html = [
      this.renderGroup('👤 Artiesten', groups.artists, 'artist', 16),
      this.renderGroup('💿 Albums', groups.albums, 'album', 30),
      this.renderGroup('🎵 Tracks', groups.tracks, 'track', 16)
    ].filter(Boolean).join('');

    this.resultsEl.innerHTML = html || '<div class="empty-state"><p>Geen resultaten gevonden.</p></div>';

    this.resultsEl.querySelectorAll('[data-play-uri]').forEach(btn => {
      btn.addEventListener('click', () => playHandler(btn.dataset.playUri));
    });

    // Belangrijk: albumhoezen worden na het renderen geladen met exact dezelfde image-test
    // als de Cover Finder. Daardoor zien we ook per kaart of een hoes echt werkt.
    this.coverService.decorateAlbumCovers(this.currentAlbums, this.relatedTracks, this.resultsEl, text => this.log(text));
  }

  renderGroup(title, items, type, maxItems) {
    if (!items || !items.length) return '';
    const cls = type === 'artist' ? 'artist-grid' : type === 'album' ? 'album-grid' : 'track-list';
    return `<div class="result-group result-group-${type}">
      <div class="group-title">${title}</div>
      <div class="cards ${cls}">${items.slice(0, maxItems).map((item, index) => this.renderCard(item, type, index)).join('')}</div>
    </div>`;
  }

  renderCard(item, type, index = 0) {
    if (type === 'artist') return this.renderArtistCard(item);
    if (type === 'album') return this.renderAlbumCard(item, index);
    return this.renderTrackCard(item);
  }

  renderArtistCard(item) {
    const playable = item.uri && item.is_playable !== false;
    return `<article class="artist-card">
      <div class="artist-avatar">👤</div>
      <div class="artist-info">
        <div class="item-title">${escapeHtml(itemTitle(item))}</div>
        <div class="item-meta">Artiest</div>
      </div>
      <div class="card-actions compact-actions">
        ${playable ? `<button class="play-btn" data-play-uri="${escapeHtml(item.uri)}">▶</button>` : ''}
        <button class="secondary-btn" title="Discografie komt later">Albums</button>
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
        <button class="secondary-btn" title="Albumdetails komen later">Details</button>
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
}
