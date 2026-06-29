function debounce(fn, delay = 300) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, m => ({
    '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#039;'
  }[m]));
}

function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

function getMusicHost() {
  return normalizeMusicHost(window.MUSIC_BROWSER_CONFIG?.host || '');
}

function normalizeMusicHost(host) {
  host = String(host || '').trim();
  host = host.replace(/^https?:\/\//, '').replace(/^wss?:\/\//, '');
  return host.replace(/\/$/, '');
}

function getImageProvider() {
  return window.MUSIC_BROWSER_CONFIG?.imageProvider || 'filesystem_smb';
}

function buildImageProxyUrl(imagePath, options = {}) {
  const host = getMusicHost();
  const raw = String(imagePath || '').trim();
  if (!host || !raw) return '';

  if (raw.startsWith('http://') || raw.startsWith('https://') || raw.startsWith('data:')) return raw;
  if (raw.startsWith('/imageproxy')) return `http://${host}${raw}`;
  if (raw.startsWith('imageproxy')) return `http://${host}/${raw}`;

  const provider = options.provider || getImageProvider();
  const size = options.size || 512;
  const fmt = options.fmt || 'jpg';
  return `http://${host}/imageproxy?path=${encodeURIComponent(raw)}&provider=${encodeURIComponent(provider)}&size=${encodeURIComponent(size)}&fmt=${encodeURIComponent(fmt)}`;
}

function makeAbsoluteImageUrl(value) {
  if (!value) return '';

  if (typeof value === 'object') {
    value = value.url || value.path || value.image_url || value.thumb || value.thumbnail || value.uri || '';
  }

  value = String(value || '').trim();
  if (!value) return '';

  if (value.startsWith('http://') || value.startsWith('https://') || value.startsWith('data:')) return value;

  const host = getMusicHost();
  if (!host) return value;

  if (value.startsWith('/')) return `http://${host}${value}`;
  if (value.startsWith('imageproxy/')) return `http://${host}/${value}`;

  return value;
}

function getImage(item) {
  if (!item) return '';

  const candidates = [
    item.image_url,
    item.image,
    item.thumbnail,
    item.thumb,
    item.artwork,
    item.metadata?.image_url,
    item.metadata?.image,
    item.metadata?.thumbnail,
    item.album?.image_url,
    item.album?.image,
    item.album?.metadata?.image_url,
    item.album?.metadata?.image
  ];

  if (Array.isArray(item.images)) candidates.push(...item.images);
  if (Array.isArray(item.metadata?.images)) candidates.push(...item.metadata.images);
  if (Array.isArray(item.album?.images)) candidates.push(...item.album.images);
  if (Array.isArray(item.album?.metadata?.images)) candidates.push(...item.album.metadata.images);

  for (const candidate of candidates) {
    const url = makeAbsoluteImageUrl(candidate);
    if (url) return url;
  }

  return '';
}


function getAlbumCoverUrl(item) {
  if (!item) return '';

  const candidates = [
    item.image_url,
    item.image,
    item.thumbnail,
    item.thumb,
    item.artwork,
    item.metadata?.image_url,
    item.metadata?.image,
    item.metadata?.thumbnail,
    item.album?.image_url,
    item.album?.image,
    item.album?.metadata?.image_url,
    item.album?.metadata?.image
  ];

  if (Array.isArray(item.images)) candidates.push(...item.images);
  if (Array.isArray(item.metadata?.images)) candidates.push(...item.metadata.images);
  if (Array.isArray(item.album?.images)) candidates.push(...item.album.images);
  if (Array.isArray(item.album?.metadata?.images)) candidates.push(...item.album.metadata.images);

  for (let candidate of candidates) {
    if (!candidate) continue;
    if (typeof candidate === 'object') {
      candidate = candidate.url || candidate.path || candidate.image_url || candidate.thumb || candidate.thumbnail || candidate.uri || '';
    }
    const raw = String(candidate || '').trim();
    if (!raw) continue;

    // Music Assistant search geeft bij SMB-albums vaak een bibliotheekpad terug,
    // bijvoorbeeld G/Genesis/Abacab/cover.jpg of een trackbestand.
    // Dat werkt via /imageproxy met provider=filesystem_smb.
    return buildImageProxyUrl(raw);
  }

  return '';
}

function firstArtist(item) {
  if (!item) return '';
  if (item.artist) return item.artist;
  if (Array.isArray(item.artists)) return item.artists.map(a => a.name).filter(Boolean).join(', ');
  return '';
}

function itemTitle(item) {
  return item?.name || item?.title || 'Zonder titel';
}

function itemYear(item) {
  return item?.year || item?.metadata?.year || item?.album?.year || '';
}
