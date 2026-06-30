class MusicApi {
  constructor(config) {
    this.host = config.host;
    this.token = config.token;
    this.ws = null;
    this.pending = new Map();
    this.connected = false;
    this.events = new EventTarget();
  }

  async info() {
    const response = await fetch(`http://${this.host}/info`);
    if (!response.ok) throw new Error(`/info gaf status ${response.status}`);
    return response.json();
  }

  connect() {
    if (this.connected && this.ws) return Promise.resolve(true);
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(`ws://${this.host}/ws`);
      this.ws = ws;
      const authId = `auth-${Date.now()}`;
      const timer = setTimeout(() => reject(new Error('Timeout bij verbinden')), 15000);

      ws.onopen = () => {
        ws.send(JSON.stringify({ message_id: authId, command: 'auth', args: { token: this.token } }));
      };

      ws.onmessage = (event) => {
        const data = JSON.parse(event.data);

        if (data.message_id === authId) {
          clearTimeout(timer);
          if (data.result && data.result.authenticated) {
            this.connected = true;
            resolve(true);
          } else {
            reject(new Error('Authenticatie mislukt'));
          }
          return;
        }

        if (data.message_id && this.pending.has(data.message_id)) {
          const { resolve, reject, timer } = this.pending.get(data.message_id);
          clearTimeout(timer);
          this.pending.delete(data.message_id);
          if (data.error || data.error_code) reject(new Error(data.details || JSON.stringify(data)));
          else resolve(data.result);
          return;
        }

        if (data.event) {
          this.events.dispatchEvent(new CustomEvent(data.event, { detail: data.data }));
        }
      };

      ws.onerror = () => reject(new Error('WebSocket fout'));
      ws.onclose = () => { this.connected = false; };
    });
  }

  async command(command, args = {}) {
    await this.connect();
    const messageId = `cmd-${Date.now()}-${Math.random().toString(16).slice(2)}`;
    const payload = { message_id: messageId, command, args };

    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(messageId);
        reject(new Error(`Timeout bij ${command}`));
      }, 20000);
      this.pending.set(messageId, { resolve, reject, timer });
      this.ws.send(JSON.stringify(payload));
    });
  }

  search(query, limit = 30) {
    return this.command('music/search', { search_query: query, limit });
  }

  searchAlbumsForArtist(artistName, limit = 500) {
    return this.command('music/search', {
      search_query: artistName,
      media_types: ['album'],
      artist: artistName,
      limit
    });
  }

  players() {
    return this.command('players/all', {});
  }

  queues() {
    return this.command('player_queues/all', {});
  }


  albumTracks(album) {
    const itemId = this.albumItemId(album);
    const provider = album?.provider || album?.provider_instance_id_or_domain || 'library';
    if (!itemId) return Promise.resolve([]);
    return this.command('music/albums/album_tracks', {
      item_id: itemId,
      provider_instance_id_or_domain: provider,
      in_library_only: true
    });
  }

  albumItemId(album) {
    if (!album) return null;
    if (album.item_id) return String(album.item_id);
    if (album.uri) {
      const match = String(album.uri).match(/album\/(.+)$/);
      if (match) return decodeURIComponent(match[1]);
    }
    return null;
  }

  playMedia(queueId, uri) {
    return this.command('player_queues/play_media', { queue_id: queueId, media: [uri] });
  }

  playPause(queueId) {
    return this.command('player_queues/play_pause', { queue_id: queueId });
  }

  next(queueId) {
    return this.command('player_queues/next', { queue_id: queueId });
  }

  previous(queueId) {
    return this.command('player_queues/previous', { queue_id: queueId });
  }

  close() {
    if (this.ws) this.ws.close();
  }
}
