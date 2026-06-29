class PlayerController {
  constructor(api, config) {
    this.api = api;
    this.config = config;
    this.player = null;
    this.onUpdate = () => {};
    this.pollTimer = null;
  }

  async loadPlayer() {
    const players = await this.api.players();
    this.player = players.find(p => p.player_id === this.config.playerId) || players.find(p => p.name === 'DMP-A6') || players[0];
    this.onUpdate(this.player);
    return this.player;
  }

  startPolling() {
    this.stopPolling();
    this.pollTimer = setInterval(() => this.loadPlayer().catch(() => {}), 5000);
  }

  stopPolling() {
    if (this.pollTimer) clearInterval(this.pollTimer);
  }

  async play(uri) {
    const player = this.player || await this.loadPlayer();
    await this.api.playMedia(player.player_id, uri);
    setTimeout(() => this.loadPlayer().catch(() => {}), 800);
  }

  async playPause() {
    const player = this.player || await this.loadPlayer();
    await this.api.playPause(player.player_id);
    setTimeout(() => this.loadPlayer().catch(() => {}), 600);
  }

  async next() {
    const player = this.player || await this.loadPlayer();
    await this.api.next(player.player_id);
    setTimeout(() => this.loadPlayer().catch(() => {}), 600);
  }

  async previous() {
    const player = this.player || await this.loadPlayer();
    await this.api.previous(player.player_id);
    setTimeout(() => this.loadPlayer().catch(() => {}), 600);
  }
}
