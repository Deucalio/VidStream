/**
 * VidStream Pro - Application Controller & TMDB Live Integration
 */

class VidStreamApp {
  constructor() {
    // Default Settings
    this.settings = {
      domain: localStorage.getItem('vid_domain') || 'https://vidsrcme.ru',
      autoplay: localStorage.getItem('vid_autoplay') === 'true',
      autonext: localStorage.getItem('vid_autonext') !== 'false',
      defaultLang: localStorage.getItem('vid_ds_lang') || 'en',
      customSubUrl: localStorage.getItem('vid_sub_url') || '',
      customSubLang: localStorage.getItem('vid_sub_lang') || 'en',
      customSubLabel: localStorage.getItem('vid_sub_label') || 'Custom Track',
      autoResume: localStorage.getItem('vid_auto_resume') !== 'false'
    };

    // App State
    this.activeMedia = null;
    this.currentMediaType = 'movie'; // 'movie' | 'tv'
    this.currentSeason = 1;
    this.currentEpisode = 1;
    this.activeGenre = 'All';
    this.heroIndex = 0;
    this.heroItems = [];
    this.searchDebounceTimer = null;
    this.isSearching = false;

    // Continue Watching Storage
    this.continueWatching = JSON.parse(localStorage.getItem('vid_continue_watching') || '[]');

    this.genresList = [
      "All", "Action", "Adventure", "Sci-Fi", "Drama", "Comedy", 
      "Crime", "Animation", "Fantasy", "Horror", "Thriller"
    ];

    this.init();
  }

  async init() {
    this.bindDOM();
    this.bindEvents();
    this.renderGenrePills();
    this.renderContinueWatching();
    this.setupPostMessageListener();

    // Load Live Content from TMDB
    await this.loadInitialData();
  }

  bindDOM() {
    // Header
    this.siteHeader = document.querySelector('.site-header');
    this.searchInput = document.getElementById('catalogSearch');
    this.btnSearchClear = document.getElementById('btnSearchClear');
    this.btnSettings = document.getElementById('btnSettings');

    // Hero
    this.heroSection = document.getElementById('heroSection');
    this.heroBackdrop = document.getElementById('heroBackdrop');
    this.heroTitle = document.getElementById('heroTitle');
    this.heroDesc = document.getElementById('heroDesc');
    this.heroRating = document.getElementById('heroRating');
    this.heroYear = document.getElementById('heroYear');
    this.heroDuration = document.getElementById('heroDuration');
    this.heroGenre = document.getElementById('heroGenre');
    this.btnHeroPlay = document.getElementById('btnHeroPlay');
    this.btnHeroInfo = document.getElementById('btnHeroInfo');

    // Quick Stream Tool
    this.quickTypeMovie = document.getElementById('quickTypeMovie');
    this.quickTypeTv = document.getElementById('quickTypeTv');
    this.quickIdInput = document.getElementById('quickIdInput');
    this.quickSeasonGroup = document.getElementById('quickSeasonGroup');
    this.quickEpisodeGroup = document.getElementById('quickEpisodeGroup');
    this.quickSeasonInput = document.getElementById('quickSeasonInput');
    this.quickEpisodeInput = document.getElementById('quickEpisodeInput');
    this.quickStartAtInput = document.getElementById('quickStartAtInput');
    this.btnQuickStream = document.getElementById('btnQuickStream');

    // Shelves & Search Sections
    this.genrePillsContainer = document.getElementById('genrePills');
    this.searchSection = document.getElementById('searchSection');
    this.searchQueryDisplay = document.getElementById('searchQueryDisplay');
    this.searchGrid = document.getElementById('searchGrid');
    this.continueWatchingSection = document.getElementById('continueWatchingSection');
    this.continueWatchingGrid = document.getElementById('continueWatchingGrid');
    this.moviesSection = document.getElementById('moviesSection');
    this.showsSection = document.getElementById('showsSection');
    this.moviesGrid = document.getElementById('moviesGrid');
    this.showsGrid = document.getElementById('showsGrid');

    // Player Modal
    this.playerModal = document.getElementById('playerModal');
    this.playerIframe = document.getElementById('playerIframe');
    this.playerMediaTitle = document.getElementById('playerMediaTitle');
    this.playerStatusBadge = document.getElementById('playerStatusBadge');
    this.playerStatusText = document.getElementById('playerStatusText');
    this.btnClosePlayer = document.getElementById('btnClosePlayer');
    this.btnFullscreen = document.getElementById('btnFullscreen');
    this.btnPlayerSettings = document.getElementById('btnPlayerSettings');
    
    // Player HUD & Episode Drawer
    this.hudCurrentTime = document.getElementById('hudCurrentTime');
    this.hudTotalTime = document.getElementById('hudTotalTime');
    this.hudProgressFill = document.getElementById('hudProgressFill');
    this.episodeDrawer = document.getElementById('episodeDrawer');
    this.seasonPills = document.getElementById('seasonPills');
    this.episodesGrid = document.getElementById('episodesGrid');

    // Settings Modal
    this.settingsModal = document.getElementById('settingsModal');
    this.btnCloseSettings = document.getElementById('btnCloseSettings');
    this.settingDomain = document.getElementById('settingDomain');
    this.settingAutoplay = document.getElementById('settingAutoplay');
    this.settingAutonext = document.getElementById('settingAutonext');
    this.settingLang = document.getElementById('settingLang');
    this.settingSubUrl = document.getElementById('settingSubUrl');
    this.settingSubLabel = document.getElementById('settingSubLabel');
    this.settingAutoResume = document.getElementById('settingAutoResume');
    this.btnSaveSettings = document.getElementById('btnSaveSettings');
    this.btnResetSettings = document.getElementById('btnResetSettings');

    // Toast Container
    this.toastContainer = document.getElementById('toastContainer');
  }

  bindEvents() {
    // Header scroll background
    window.addEventListener('scroll', () => {
      if (window.scrollY > 40) {
        this.siteHeader.classList.add('scrolled');
      } else {
        this.siteHeader.classList.remove('scrolled');
      }
    });

    // Quick Stream Type Switcher
    this.quickTypeMovie.addEventListener('click', () => {
      this.quickTypeMovie.classList.add('active');
      this.quickTypeTv.classList.remove('active');
      this.quickSeasonGroup.style.display = 'none';
      this.quickEpisodeGroup.style.display = 'none';
    });

    this.quickTypeTv.addEventListener('click', () => {
      this.quickTypeTv.classList.add('active');
      this.quickTypeMovie.classList.remove('active');
      this.quickSeasonGroup.style.display = 'block';
      this.quickEpisodeGroup.style.display = 'block';
    });

    // Quick Stream Submit
    this.btnQuickStream.addEventListener('click', (e) => {
      e.preventDefault();
      this.handleQuickStream();
    });

    // Preset Chips
    document.querySelectorAll('.quick-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        const id = chip.dataset.id;
        const type = chip.dataset.type;
        const season = chip.dataset.season || 1;
        const episode = chip.dataset.episode || 1;

        if (type === 'tv') {
          this.quickTypeTv.click();
          this.quickIdInput.value = id;
          this.quickSeasonInput.value = season;
          this.quickEpisodeInput.value = episode;
        } else {
          this.quickTypeMovie.click();
          this.quickIdInput.value = id;
        }
        this.handleQuickStream();
      });
    });

    // Live TMDB Search Input
    this.searchInput.addEventListener('input', (e) => {
      const query = e.target.value.trim();
      if (this.btnSearchClear) {
        this.btnSearchClear.style.display = query ? 'flex' : 'none';
      }

      clearTimeout(this.searchDebounceTimer);
      if (!query) {
        this.clearSearch();
        return;
      }

      this.searchDebounceTimer = setTimeout(() => {
        this.performSearch(query);
      }, 350);
    });

    if (this.btnSearchClear) {
      this.btnSearchClear.addEventListener('click', () => {
        this.searchInput.value = '';
        this.btnSearchClear.style.display = 'none';
        this.clearSearch();
      });
    }

    // Player & Settings Modals
    this.btnClosePlayer.addEventListener('click', () => this.closePlayer());
    this.btnFullscreen.addEventListener('click', () => this.toggleFullscreen());
    this.btnSettings.addEventListener('click', () => this.openSettings());
    this.btnPlayerSettings.addEventListener('click', () => this.openSettings());
    this.btnCloseSettings.addEventListener('click', () => this.closeSettings());
    this.btnSaveSettings.addEventListener('click', () => this.saveSettings());
    this.btnResetSettings.addEventListener('click', () => this.resetSettings());

    // Keydown shortcuts
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (this.playerModal.classList.contains('active')) this.closePlayer();
        if (this.settingsModal.classList.contains('active')) this.closeSettings();
        if (this.isSearching) {
          this.searchInput.value = '';
          this.clearSearch();
        }
      }
    });

    // Close on backdrop click
    document.querySelector('.player-backdrop-blur').addEventListener('click', () => {
      this.closePlayer();
    });
  }

  // ==========================================
  // Data Loading (TMDB API)
  // ==========================================
  async loadInitialData() {
    this.showToast('Connecting to TMDB API...', 'info');

    try {
      // 1. Fetch Trending Items for Hero
      const trending = await window.tmdb.getTrending('day');
      if (trending && trending.length > 0) {
        this.heroItems = trending;
        this.initHeroCarousel();
      }

      // 2. Fetch Initial Popular Movies & TV Series
      await this.loadCatalogByGenre(this.activeGenre);

      this.showToast('TMDB Movies & Series Loaded', 'success');
    } catch (err) {
      console.error('Failed to load TMDB initial data:', err);
      this.showToast('Could not load TMDB data. Please check network/key.', 'info');
    }
  }

  async loadCatalogByGenre(genre) {
    this.moviesGrid.innerHTML = `<div style="grid-column: 1/-1; text-align: center; padding: 2rem; color: var(--text-muted);"><span class="status-dot"></span> Loading TMDB ${genre} Movies...</div>`;
    this.showsGrid.innerHTML = `<div style="grid-column: 1/-1; text-align: center; padding: 2rem; color: var(--text-muted);"><span class="status-dot"></span> Loading TMDB ${genre} Series...</div>`;

    const [movies, shows] = await Promise.all([
      window.tmdb.getMovies(genre),
      window.tmdb.getShows(genre)
    ]);

    this.renderCards(movies, this.moviesGrid, 'movie');
    this.renderCards(shows, this.showsGrid, 'tv');
  }

  // ==========================================
  // Hero Showcase
  // ==========================================
  initHeroCarousel() {
    if (!this.heroItems || this.heroItems.length === 0) return;
    this.heroIndex = 0;
    this.updateHeroSlide(this.heroIndex);

    // Auto rotate every 12 seconds
    if (this.heroTimer) clearInterval(this.heroTimer);
    this.heroTimer = setInterval(() => {
      this.heroIndex = (this.heroIndex + 1) % this.heroItems.length;
      this.updateHeroSlide(this.heroIndex);
    }, 12000);

    this.btnHeroPlay.onclick = () => {
      const item = this.heroItems[this.heroIndex];
      this.openPlayer(item, item.type || 'movie', 1, 1);
    };

    this.btnHeroInfo.onclick = () => {
      const item = this.heroItems[this.heroIndex];
      this.showToast(`Selected "${item.title}" (${item.year}) • TMDB ID: ${item.id}`, 'info');
    };
  }

  updateHeroSlide(index) {
    const item = this.heroItems[index];
    if (!item) return;

    this.heroBackdrop.style.opacity = '0';
    setTimeout(() => {
      this.heroBackdrop.style.backgroundImage = `url('${item.backdrop || item.poster}')`;
      this.heroBackdrop.style.opacity = '1';
    }, 300);

    this.heroTitle.textContent = item.title;
    this.heroDesc.textContent = item.synopsis;
    this.heroRating.textContent = `★ ${item.rating}`;
    this.heroYear.textContent = item.year;
    this.heroDuration.textContent = item.duration;
    this.heroGenre.textContent = item.genres[0] || 'Featured';
  }

  // ==========================================
  // Genre Filter Pills
  // ==========================================
  renderGenrePills() {
    this.genrePillsContainer.innerHTML = '';
    this.genresList.forEach(genre => {
      const pill = document.createElement('button');
      pill.className = `genre-pill ${genre === this.activeGenre ? 'active' : ''}`;
      pill.textContent = genre;
      pill.addEventListener('click', async () => {
        if (this.activeGenre === genre) return;
        this.activeGenre = genre;
        document.querySelectorAll('.genre-pill').forEach(p => p.classList.remove('active'));
        pill.classList.add('active');

        // If in search mode, exit search mode
        if (this.isSearching) {
          this.searchInput.value = '';
          this.clearSearch();
        }

        await this.loadCatalogByGenre(genre);
      });
      this.genrePillsContainer.appendChild(pill);
    });
  }

  // ==========================================
  // Live TMDB Search
  // ==========================================
  async performSearch(query) {
    this.isSearching = true;
    this.searchSection.style.display = 'block';
    this.searchQueryDisplay.textContent = `"${query}"`;
    this.searchGrid.innerHTML = `<div style="grid-column: 1/-1; text-align: center; padding: 2rem; color: var(--text-muted);"><span class="status-dot"></span> Searching TMDB across Movies & TV Shows...</div>`;

    // Hide standard shelves to focus on search results
    this.moviesSection.style.display = 'none';
    this.showsSection.style.display = 'none';
    this.continueWatchingSection.style.display = 'none';

    const results = await window.tmdb.searchMulti(query);
    if (!results || results.length === 0) {
      this.searchGrid.innerHTML = `
        <div style="grid-column: 1/-1; text-align: center; padding: 3rem; color: var(--text-dim);">
          <div style="font-size: 2.5rem; margin-bottom: 0.5rem;">🔍</div>
          <h3>No matches found on TMDB for "${query}"</h3>
          <p style="margin-top: 0.5rem; font-size: 0.9rem;">Check the spelling or try searching by actor, franchise, or exact title.</p>
        </div>
      `;
      return;
    }

    this.renderCards(results, this.searchGrid, 'mixed');
  }

  clearSearch() {
    this.isSearching = false;
    this.searchSection.style.display = 'none';
    this.searchGrid.innerHTML = '';
    this.moviesSection.style.display = 'block';
    this.showsSection.style.display = 'block';
    this.renderContinueWatching();
  }

  // ==========================================
  // Card Grid Rendering
  // ==========================================
  renderCards(items, container, defaultType = 'movie') {
    container.innerHTML = '';
    if (!items || items.length === 0) {
      container.innerHTML = `<div style="grid-column: 1/-1; color: var(--text-dim); text-align: center; padding: 2rem;">No titles found in this section.</div>`;
      return;
    }

    items.forEach(item => {
      const type = defaultType === 'mixed' ? item.type : defaultType;
      const isTv = type === 'tv';
      const card = document.createElement('div');
      card.className = 'media-card';
      card.innerHTML = `
        <div class="card-poster-wrap">
          <img src="${item.poster}" alt="${item.title}" class="card-poster" loading="lazy" />
          <div class="card-badge-top">★ ${item.rating}</div>
          <div class="card-type-tag">${isTv ? 'TV Series' : 'Movie'}</div>
          <div class="card-overlay">
            <div class="play-action-btn">▶</div>
          </div>
        </div>
        <div class="card-body">
          <div class="card-title">${item.title}</div>
          <div class="card-meta">
            <span>${item.year}</span>
            <span>${item.genres[0] || (isTv ? 'Series' : 'Cinema')}</span>
          </div>
        </div>
      `;

      card.addEventListener('click', () => {
        this.openPlayer(item, type, 1, 1);
      });

      container.appendChild(card);
    });
  }

  // ==========================================
  // Continue Watching Logic
  // ==========================================
  renderContinueWatching() {
    if (this.isSearching) return;

    if (!this.continueWatching || this.continueWatching.length === 0) {
      this.continueWatchingSection.style.display = 'none';
      return;
    }

    this.continueWatchingSection.style.display = 'block';
    this.continueWatchingGrid.innerHTML = '';

    this.continueWatching.slice(0, 6).forEach(item => {
      const progressPercent = item.duration ? Math.min(100, Math.round((item.progress / item.duration) * 100)) : 25;
      const card = document.createElement('div');
      card.className = 'media-card';
      card.innerHTML = `
        <div class="card-poster-wrap">
          <img src="${item.poster || 'https://images.unsplash.com/photo-1534447677768-be436bb09401?w=600&auto=format&fit=crop&q=80'}" alt="${item.title}" class="card-poster" />
          <div class="card-badge-top">⏱ ${Math.round(item.progress / 60)}m</div>
          <div class="card-type-tag">${item.type === 'tv' ? `S${item.season} E${item.episode}` : 'Movie'}</div>
          <div class="card-overlay">
            <div class="play-action-btn">▶</div>
          </div>
          <div class="card-progress-bar">
            <div class="card-progress-fill" style="width: ${progressPercent}%;"></div>
          </div>
        </div>
        <div class="card-body">
          <div class="card-title">${item.title}</div>
          <div class="card-meta">
            <span>Resume ${this.formatTime(item.progress)}</span>
            <span style="color: var(--primary); font-weight: 600;">${progressPercent}%</span>
          </div>
        </div>
      `;

      card.addEventListener('click', () => {
        this.openPlayer(item, item.type, item.season || 1, item.episode || 1, item.progress);
      });

      this.continueWatchingGrid.appendChild(card);
    });
  }

  saveProgress(mediaInfo, progress, duration) {
    if (!mediaInfo || progress < 5) return;

    const id = mediaInfo.imdb || mediaInfo.tmdb || (this.activeMedia ? this.activeMedia.id : null);
    if (!id) return;

    localStorage.setItem(`progress_${id}`, Math.floor(progress));

    const title = this.activeMedia ? this.activeMedia.title : (mediaInfo.mediaType === 'tv' ? 'TV Episode' : 'Movie');
    const poster = this.activeMedia ? this.activeMedia.poster : '';

    const existingIndex = this.continueWatching.findIndex(i => i.id === id);
    const itemData = {
      id: id,
      imdb: mediaInfo.imdb,
      tmdb: mediaInfo.tmdb,
      title: title,
      poster: poster,
      type: mediaInfo.mediaType || this.currentMediaType,
      season: mediaInfo.season || this.currentSeason,
      episode: mediaInfo.episode || this.currentEpisode,
      progress: Math.floor(progress),
      duration: duration || 0,
      updatedAt: Date.now()
    };

    if (existingIndex > -1) {
      this.continueWatching[existingIndex] = itemData;
    } else {
      this.continueWatching.unshift(itemData);
    }

    this.continueWatching = this.continueWatching.slice(0, 12);
    localStorage.setItem('vid_continue_watching', JSON.stringify(this.continueWatching));
    this.renderContinueWatching();
  }

  // ==========================================
  // VidSrc Embed URL Builder
  // ==========================================
  buildEmbedUrl(id, type = 'movie', season = 1, episode = 1, startAt = null) {
    const domain = this.settings.domain.replace(/\/+$/, '');
    let url = '';

    if (type === 'tv') {
      if (season && episode) {
        url = `${domain}/embed/tv/${id}/${season}/${episode}`;
      } else {
        url = `${domain}/embed/tv/${id}`;
      }
    } else {
      url = `${domain}/embed/movie/${id}`;
    }

    const params = new URLSearchParams();

    if (this.settings.autoplay) {
      params.append('autoplay', '1');
    }

    if (type === 'tv' && this.settings.autonext) {
      params.append('autonext', '1');
    }

    if (this.settings.defaultLang) {
      params.append('ds_lang', this.settings.defaultLang);
    }

    if (startAt && startAt > 10) {
      params.append('startAt', Math.floor(startAt));
    } else if (this.settings.autoResume) {
      const savedProgress = localStorage.getItem(`progress_${id}`);
      if (savedProgress && parseInt(savedProgress, 10) > 10) {
        params.append('startAt', savedProgress);
      }
    }

    if (this.settings.customSubUrl) {
      params.append('sub_url', this.settings.customSubUrl);
      if (this.settings.customSubLabel) params.append('sub_label', this.settings.customSubLabel);
      if (this.settings.customSubLang) params.append('sub_lang', this.settings.customSubLang);
    }

    const queryString = params.toString();
    return queryString ? `${url}?${queryString}` : url;
  }

  // ==========================================
  // Player Management & Episode Selector
  // ==========================================
  async openPlayer(mediaItem, type = 'movie', season = 1, episode = 1, resumeTime = null) {
    this.activeMedia = mediaItem;
    this.currentMediaType = type;
    this.currentSeason = parseInt(season, 10) || 1;
    this.currentEpisode = parseInt(episode, 10) || 1;

    const id = mediaItem.id || mediaItem.tmdb || mediaItem.imdb;
    const embedUrl = this.buildEmbedUrl(id, type, this.currentSeason, this.currentEpisode, resumeTime);

    let titleStr = mediaItem.title || 'Now Playing';
    if (type === 'tv') {
      titleStr += ` • S${this.currentSeason}:E${this.currentEpisode}`;
      this.episodeDrawer.style.display = 'block';
      this.setupLiveEpisodeDrawer(mediaItem);
    } else {
      this.episodeDrawer.style.display = 'none';
    }

    this.playerMediaTitle.textContent = titleStr;
    this.playerStatusBadge.innerHTML = `<span class="status-dot"></span> <span id="playerStatusText">Connecting...</span>`;
    this.hudProgressFill.style.width = '0%';
    this.hudCurrentTime.textContent = '00:00';
    this.hudTotalTime.textContent = '--:--';

    // Set Iframe Source
    this.playerIframe.src = embedUrl;

    // Show Modal
    this.playerModal.classList.add('active');
    document.body.style.overflow = 'hidden';

    this.showToast(`Streaming "${titleStr}"`, 'info');
  }

  closePlayer() {
    this.playerModal.classList.remove('active');
    this.playerIframe.src = 'about:blank';
    document.body.style.overflow = 'auto';
  }

  async setupLiveEpisodeDrawer(mediaItem) {
    this.seasonPills.innerHTML = '<span style="font-size: 0.8rem; color: var(--text-dim);">Loading seasons...</span>';
    this.episodesGrid.innerHTML = '';

    const tvId = mediaItem.id || mediaItem.tmdb;
    const details = await window.tmdb.getShowDetails(tvId);

    if (!details || !details.seasons || details.seasons.length === 0) {
      // Fallback
      this.renderFallbackEpisodes(mediaItem.seasons || 1);
      return;
    }

    // Render Real TMDB Seasons
    this.seasonPills.innerHTML = '';
    details.seasons.forEach((seasonObj) => {
      const sNum = seasonObj.season_number;
      const btn = document.createElement('button');
      btn.className = `season-btn ${sNum === this.currentSeason ? 'active' : ''}`;
      btn.textContent = seasonObj.name || `Season ${sNum}`;
      btn.addEventListener('click', async () => {
        this.currentSeason = sNum;
        document.querySelectorAll('.season-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        await this.loadSeasonEpisodes(tvId, sNum, seasonObj.episode_count);
      });
      this.seasonPills.appendChild(btn);
    });

    // Load initial season episodes
    const currentSeasonObj = details.seasons.find(s => s.season_number === this.currentSeason) || details.seasons[0];
    await this.loadSeasonEpisodes(tvId, currentSeasonObj.season_number, currentSeasonObj.episode_count);
  }

  async loadSeasonEpisodes(tvId, seasonNum, expectedCount) {
    this.episodesGrid.innerHTML = '<span style="font-size: 0.8rem; color: var(--text-dim);">Loading episodes...</span>';
    const episodes = await window.tmdb.getSeasonEpisodes(tvId, seasonNum);

    this.episodesGrid.innerHTML = '';
    if (!episodes || episodes.length === 0) {
      // Render simple numbered buttons based on count
      for (let e = 1; e <= (expectedCount || 10); e++) {
        this.renderEpisodeButton(e, `Episode ${e}`);
      }
      return;
    }

    episodes.forEach(ep => {
      this.renderEpisodeButton(ep.episodeNumber, ep.title);
    });
  }

  renderEpisodeButton(epNum, title) {
    const epBtn = document.createElement('button');
    epBtn.className = `ep-btn ${epNum === this.currentEpisode ? 'active' : ''}`;
    epBtn.title = title;
    epBtn.innerHTML = `<span>EP ${epNum}</span>`;
    epBtn.addEventListener('click', () => {
      this.currentEpisode = epNum;
      this.openPlayer(this.activeMedia, 'tv', this.currentSeason, this.currentEpisode);
    });
    this.episodesGrid.appendChild(epBtn);
  }

  renderFallbackEpisodes(seasonsCount) {
    this.seasonPills.innerHTML = '';
    for (let s = 1; s <= seasonsCount; s++) {
      const btn = document.createElement('button');
      btn.className = `season-btn ${s === this.currentSeason ? 'active' : ''}`;
      btn.textContent = `Season ${s}`;
      btn.addEventListener('click', () => {
        this.currentSeason = s;
        document.querySelectorAll('.season-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.renderFallbackEpisodeGrid(10);
      });
      this.seasonPills.appendChild(btn);
    }
    this.renderFallbackEpisodeGrid(10);
  }

  renderFallbackEpisodeGrid(count) {
    this.episodesGrid.innerHTML = '';
    for (let e = 1; e <= count; e++) {
      this.renderEpisodeButton(e, `Episode ${e}`);
    }
  }

  // ==========================================
  // VidSrc postMessage Player Events Listener
  // ==========================================
  setupPostMessageListener() {
    window.addEventListener('message', (event) => {
      if (!event.data || event.data.type !== 'PLAYER_EVENT') return;

      const { player_info, player_status, player_progress, player_duration } = event.data.data;
      if (!player_info) return;

      // Update HUD status text
      const statusText = document.getElementById('playerStatusText');
      if (statusText) {
        statusText.textContent = player_status.toUpperCase();
      }

      // Update progress bar
      if (player_duration && player_progress !== undefined) {
        const percent = Math.min(100, (player_progress / player_duration) * 100);
        this.hudProgressFill.style.width = `${percent}%`;
        this.hudCurrentTime.textContent = this.formatTime(player_progress);
        this.hudTotalTime.textContent = this.formatTime(player_duration);
      }

      switch (player_status) {
        case 'playing':
        case 'paused':
        case 'seeked':
          this.saveProgress(player_info, player_progress, player_duration);
          break;

        case 'completed':
          this.showToast('Playback Completed!', 'success');
          if (this.currentMediaType === 'tv' && this.settings.autonext) {
            const nextEp = parseInt(this.currentEpisode, 10) + 1;
            this.showToast(`Auto-advancing to S${this.currentSeason} E${nextEp}`, 'info');
            setTimeout(() => {
              this.openPlayer(this.activeMedia, 'tv', this.currentSeason, nextEp);
            }, 2500);
          }
          break;
      }
    });
  }

  // ==========================================
  // Quick Stream Input Handler
  // ==========================================
  handleQuickStream() {
    const id = this.quickIdInput.value.trim();
    if (!id) {
      this.showToast('Please enter an IMDb ID (tt...) or TMDb ID', 'info');
      this.quickIdInput.focus();
      return;
    }

    const isTv = this.quickTypeTv.classList.contains('active');
    const season = parseInt(this.quickSeasonInput.value, 10) || 1;
    const episode = parseInt(this.quickEpisodeInput.value, 10) || 1;
    const startAt = parseFloat(this.quickStartAtInput.value) || null;

    const dummyMedia = {
      id: id,
      tmdb: id,
      imdb: id.startsWith('tt') ? id : null,
      title: isTv ? `Series (${id})` : `Movie (${id})`,
      rating: 'HD',
      genres: ['Stream'],
      poster: 'https://images.unsplash.com/photo-1534447677768-be436bb09401?w=600&auto=format&fit=crop&q=80',
      synopsis: `Streaming directly from VidSrc ID: ${id}`
    };

    this.openPlayer(dummyMedia, isTv ? 'tv' : 'movie', season, episode, startAt);
  }

  // ==========================================
  // Settings Modal Handlers
  // ==========================================
  openSettings() {
    this.settingDomain.value = this.settings.domain;
    this.settingAutoplay.checked = this.settings.autoplay;
    this.settingAutonext.checked = this.settings.autonext;
    this.settingLang.value = this.settings.defaultLang;
    this.settingSubUrl.value = this.settings.customSubUrl;
    this.settingSubLabel.value = this.settings.customSubLabel;
    this.settingAutoResume.checked = this.settings.autoResume;

    this.settingsModal.classList.add('active');
  }

  closeSettings() {
    this.settingsModal.classList.remove('active');
  }

  saveSettings() {
    this.settings.domain = this.settingDomain.value.trim() || 'https://vidsrcme.ru';
    this.settings.autoplay = this.settingAutoplay.checked;
    this.settings.autonext = this.settingAutonext.checked;
    this.settings.defaultLang = this.settingLang.value.trim() || 'en';
    this.settings.customSubUrl = this.settingSubUrl.value.trim();
    this.settings.customSubLabel = this.settingSubLabel.value.trim();
    this.settings.autoResume = this.settingAutoResume.checked;

    localStorage.setItem('vid_domain', this.settings.domain);
    localStorage.setItem('vid_autoplay', this.settings.autoplay);
    localStorage.setItem('vid_autonext', this.settings.autonext);
    localStorage.setItem('vid_ds_lang', this.settings.defaultLang);
    localStorage.setItem('vid_sub_url', this.settings.customSubUrl);
    localStorage.setItem('vid_sub_label', this.settings.customSubLabel);
    localStorage.setItem('vid_auto_resume', this.settings.autoResume);

    this.closeSettings();
    this.showToast('Settings saved successfully!', 'success');
  }

  resetSettings() {
    localStorage.removeItem('vid_domain');
    localStorage.removeItem('vid_autoplay');
    localStorage.removeItem('vid_autonext');
    localStorage.removeItem('vid_ds_lang');
    localStorage.removeItem('vid_sub_url');
    localStorage.removeItem('vid_sub_label');
    localStorage.removeItem('vid_auto_resume');

    this.settings = {
      domain: 'https://vidsrcme.ru',
      autoplay: false,
      autonext: true,
      defaultLang: 'en',
      customSubUrl: '',
      customSubLang: 'en',
      customSubLabel: 'Custom Track',
      autoResume: true
    };

    this.openSettings();
    this.showToast('Reset to default settings.', 'info');
  }

  toggleFullscreen() {
    const elem = this.playerModal.querySelector('.player-container');
    if (!document.fullscreenElement) {
      if (elem.requestFullscreen) elem.requestFullscreen();
      else if (elem.webkitRequestFullscreen) elem.webkitRequestFullscreen();
    } else {
      if (document.exitFullscreen) document.exitFullscreen();
    }
  }

  formatTime(seconds) {
    if (!seconds || isNaN(seconds)) return '00:00';
    const s = Math.floor(seconds);
    const m = Math.floor(s / 60);
    const formattedM = m < 10 ? `0${m}` : m;
    const formattedS = s % 60 < 10 ? `0${s % 60}` : s % 60;
    return `${formattedM}:${formattedS}`;
  }

  showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    const icon = type === 'success' ? '✓' : '⚡';
    toast.innerHTML = `<span style="font-weight:bold">${icon}</span> <span>${message}</span>`;

    this.toastContainer.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateX(50px)';
      toast.style.transition = 'all 0.3s ease';
      setTimeout(() => toast.remove(), 300);
    }, 3500);
  }
}

// Start application
document.addEventListener('DOMContentLoaded', () => {
  window.app = new VidStreamApp();
});
