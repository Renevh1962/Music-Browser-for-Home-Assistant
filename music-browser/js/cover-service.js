class CoverService {
  constructor(config = {}) {
    this.config = config || {};
    this.host = this.normalizeHost(this.config.host || '');
    this.provider = this.config.imageProvider || 'filesystem_smb';
    this.cache = new Map();
  }

  normalizeHost(host) {
    return String(host || '')
      .trim()
      .replace(/^https?:\/\//, '')
      .replace(/^ws:\/\//, '')
      .replace(/^wss:\/\//, '')
      .replace(/\/+$/, '');
  }

  baseUrl() {
    return this.host ? `http://${this.host}` : '';
  }

  imageValue(item) {
    if (!item) return '';

    const candidates = [];
    const add = (value) => {
      if (!value) return;
      if (Array.isArray(value)) value.forEach(add);
      else candidates.push(value);
    };

    add(item.image);
    add(item.image_url);
    add(item.thumbnail);
    add(item.thumb);
    add(item.artwork);
    add(item.fanart);
    add(item.images);
    add(item.metadata?.image);
    add(item.metadata?.image_url);
    add(item.metadata?.thumbnail);
    add(item.metadata?.images);
    add(item.album?.image);
    add(item.album?.image_url);
    add(item.album?.thumbnail);
    add(item.album?.images);
    add(item.album?.metadata?.image);
    add(item.album?.metadata?.image_url);
    add(item.album?.metadata?.images);

    for (let candidate of candidates) {
      if (!candidate) continue;
      if (typeof candidate === 'object') {
        candidate = candidate.path || candidate.url || candidate.uri || candidate.image || candidate.image_url || candidate.thumb || candidate.thumbnail || '';
      }
      const raw = String(candidate || '').trim();
      if (raw) return raw;
    }
    return '';
  }

  candidateUrls(value) {
    const raw = String(value || '').trim();
    if (!raw) return [];
    if (/^https?:\/\//i.test(raw) || raw.startsWith('data:')) return [raw];

    const base = this.baseUrl();
    if (!base) return [];

    const enc = encodeURIComponent(raw);
    const providers = [this.provider, 'filesystem_smb', 'filesystem_local', 'library'].filter((v, i, a) => v && a.indexOf(v) === i);
    const urls = [];

    // Bewezen werkende route uit Cover Finder.
    providers.forEach(provider => {
      urls.push(`${base}/imageproxy?path=${enc}&provider=${encodeURIComponent(provider)}&size=512&fmt=jpg`);
    });

    // Fallback-varianten voor toekomstige MA-versies of directe imageproxy-paden.
    urls.push(`${base}/imageproxy?path=${enc}&size=512&fmt=jpg`);
    urls.push(`${base}/imageproxy?path=${enc}&size=512`);
    urls.push(`${base}/imageproxy/${enc}?size=512&fmt=jpg`);
    urls.push(`${base}/imageproxy/${enc}?size=512`);

    if (raw.startsWith('/imageproxy')) urls.unshift(`${base}${raw}`);
    if (raw.startsWith('imageproxy')) urls.unshift(`${base}/${raw}`);

    return [...new Set(urls)];
  }

  testImageUrl(url, timeoutMs = 4500) {
    return new Promise(resolve => {
      const img = new Image();
      const timer = setTimeout(() => {
        img.onload = null;
        img.onerror = null;
        resolve({ ok: false, url, reason: 'timeout' });
      }, timeoutMs);

      img.onload = () => {
        clearTimeout(timer);
        resolve({ ok: true, url, width: img.naturalWidth, height: img.naturalHeight });
      };

      img.onerror = () => {
        clearTimeout(timer);
        resolve({ ok: false, url, reason: 'error' });
      };

      img.src = `${url}${url.includes('?') ? '&' : '?'}_cb=${Date.now()}`;
    });
  }

  async findWorkingImage(value) {
    const raw = String(value || '').trim();
    if (!raw) return null;

    if (this.cache.has(raw)) return this.cache.get(raw);

    const urls = this.candidateUrls(raw);
    for (const url of urls) {
      const result = await this.testImageUrl(url);
      if (result.ok) {
        this.cache.set(raw, result);
        return result;
      }
    }

    this.cache.set(raw, null);
    return null;
  }

  albumImageValue(album, relatedTracks = []) {
    const own = this.imageValue(album);
    if (own) return own;

    const albumTitle = this.norm(album?.name || album?.title);
    const albumArtist = this.norm(firstArtist(album));

    const match = (relatedTracks || []).find(track => {
      const trackImage = this.imageValue(track);
      if (!trackImage) return false;

      const trackAlbumTitle = this.norm(track.album?.name || track.album?.title || track.album);
      const trackArtist = this.norm(firstArtist(track));
      if (!albumTitle || !trackAlbumTitle || trackAlbumTitle !== albumTitle) return false;
      if (!albumArtist || !trackArtist) return true;
      return trackArtist.includes(albumArtist) || albumArtist.includes(trackArtist);
    });

    return this.imageValue(match);
  }

  async findAlbumCover(album, relatedTracks = []) {
    const value = this.albumImageValue(album, relatedTracks);
    if (!value) return { ok: false, reason: 'geen image-pad', value: '' };

    const result = await this.findWorkingImage(value);
    if (result && result.ok) return { ...result, value };
    return { ok: false, reason: 'geen werkende cover-url', value };
  }

  async decorateAlbumCovers(albums = [], relatedTracks = [], rootEl, logCallback = () => {}) {
    if (!rootEl || !albums.length) return;

    const cards = [...rootEl.querySelectorAll('[data-album-index]')];
    let loaded = 0;
    let failed = 0;

    for (const card of cards) {
      const index = Number(card.dataset.albumIndex);
      const album = albums[index];
      if (!album) continue;

      const coverEl = card.querySelector('.album-cover');
      const debugEl = card.querySelector('.item-debug');
      if (debugEl) debugEl.textContent = 'cover laden...';

      const cover = await this.findAlbumCover(album, relatedTracks);
      if (cover.ok) {
        loaded += 1;
        card.classList.add('cover-loaded');
        if (coverEl) coverEl.innerHTML = `<img src="${escapeHtml(cover.url)}" loading="lazy" alt="">`;
        if (debugEl) debugEl.textContent = `cover OK ${cover.width || ''}×${cover.height || ''}`.trim();
      } else {
        failed += 1;
        card.classList.add('cover-missing');
        if (debugEl) debugEl.textContent = cover.value ? `cover fout: ${cover.reason}` : 'geen image-pad';
      }
    }

    logCallback(`Albumhoezen: ${loaded} geladen, ${failed} zonder hoes`);
  }

  genericImageUrl(item) {
    const value = this.imageValue(item);
    if (!value) return '';
    const urls = this.candidateUrls(value);
    return urls[0] || '';
  }

  norm(value) {
    return String(value || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  }
}
