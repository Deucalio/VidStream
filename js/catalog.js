/**
 * VidStream Pro - TMDB API Client & Catalog Service
 */

class TMDBService {
  constructor() {
    this.apiKey = '94b77b2f5be51b794ccfd399f60fa173';
    this.readToken = 'eyJhbGciOiJIUzI1NiJ9.eyJhdWQiOiI5NGI3N2IyZjViZTUxYjc5NGNjZmQzOTlmNjBmYTE3MyIsIm5iZiI6MTc4NzUzNjcwNy45MDYsInN1YiI6IjZhOGJhNTQzMGQyNGNlZTAzOWMwZWE1YSIsInNjb3BlcyI6WyJhcGlfcmVhZCJdLCJ2ZXJzaW9uIjoxfQ.pRSYS5G-KfDd8CKGyrNhd62mUo5WI83nLFN7cJEslG0';
    this.baseUrl = 'https://api.themoviedb.org/3';
    this.imageBase = 'https://image.tmdb.org/t/p';
    
    // Genre maps for rapid lookup
    this.genresMap = {
      28: "Action", 12: "Adventure", 16: "Animation", 35: "Comedy", 80: "Crime",
      99: "Documentary", 18: "Drama", 10751: "Family", 14: "Fantasy", 36: "History",
      27: "Horror", 10402: "Music", 9648: "Mystery", 10749: "Romance", 878: "Sci-Fi",
      10770: "TV Movie", 53: "Thriller", 10752: "War", 37: "Western",
      10759: "Action & Adventure", 10762: "Kids", 10763: "News", 10764: "Reality",
      10765: "Sci-Fi & Fantasy", 10766: "Soap", 10767: "Talk", 10768: "War & Politics"
    };

    this.genreNameToId = {
      "Action": 28,
      "Adventure": 12,
      "Animation": 16,
      "Comedy": 35,
      "Crime": 80,
      "Drama": 18,
      "Fantasy": 14,
      "Horror": 27,
      "Romance": 10749,
      "Sci-Fi": 878,
      "Thriller": 53
    };
  }

  async request(endpoint, params = {}) {
    const query = new URLSearchParams({
      api_key: this.apiKey,
      language: 'en-US',
      ...params
    });

    const url = `${this.baseUrl}${endpoint}?${query.toString()}`;
    try {
      const res = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${this.readToken}`,
          'Content-Type': 'application/json'
        }
      });
      if (!res.ok) throw new Error(`TMDB HTTP Error: ${res.status}`);
      return await res.json();
    } catch (err) {
      console.warn(`TMDB API request failed for ${endpoint}:`, err);
      return null;
    }
  }

  getImageUrl(path, size = 'w500') {
    if (!path) return 'https://images.unsplash.com/photo-1534447677768-be436bb09401?w=600&auto=format&fit=crop&q=80';
    return `${this.imageBase}/${size}${path}`;
  }

  getBackdropUrl(path, size = 'original') {
    if (!path) return 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=1600&auto=format&fit=crop&q=80';
    return `${this.imageBase}/${size}${path}`;
  }

  formatMediaItem(item, explicitType = null) {
    const type = explicitType || item.media_type || (item.title ? 'movie' : 'tv');
    const isMovie = type === 'movie';
    const releaseDate = isMovie ? item.release_date : item.first_air_date;
    const year = releaseDate ? releaseDate.split('-')[0] : 'N/A';
    
    // Map genre IDs to names
    const genres = (item.genre_ids || []).map(id => this.genresMap[id] || "General").filter(Boolean);
    if (genres.length === 0 && item.genres) {
      genres.push(...item.genres.map(g => g.name));
    }
    if (genres.length === 0) genres.push(isMovie ? "Movie" : "TV Series");

    return {
      id: String(item.id),
      tmdb: String(item.id),
      imdb: item.imdb_id || null,
      type: type,
      title: item.title || item.name || "Untitled",
      year: year,
      rating: item.vote_average ? item.vote_average.toFixed(1) : 'N/A',
      votes: item.vote_count || 0,
      duration: isMovie ? (item.runtime ? `${item.runtime}m` : 'HD') : (item.number_of_seasons ? `${item.number_of_seasons} Seasons` : 'Series'),
      seasons: item.number_of_seasons || (isMovie ? null : 1),
      genres: genres,
      poster: this.getImageUrl(item.poster_path, 'w500'),
      backdrop: this.getBackdropUrl(item.backdrop_path, 'original'),
      synopsis: item.overview || "No description available.",
      popularity: item.popularity || 0
    };
  }

  // 1. Trending Items (for Hero Banner & Spotlight)
  async getTrending(timeWindow = 'day') {
    const data = await this.request(`/trending/all/${timeWindow}`);
    if (data && data.results) {
      return data.results
        .filter(i => i.poster_path && i.backdrop_path && (i.title || i.name))
        .map(i => this.formatMediaItem(i));
    }
    return [];
  }

  // 2. Discover Movies (with optional genre filtering)
  async getMovies(genre = 'All', page = 1) {
    const params = {
      sort_by: 'popularity.desc',
      page: page,
      'vote_count.gte': 50,
      include_adult: false
    };

    if (genre !== 'All' && this.genreNameToId[genre]) {
      params.with_genres = this.genreNameToId[genre];
    }

    const data = await this.request('/discover/movie', params);
    if (data && data.results) {
      return data.results.filter(i => i.poster_path).map(i => this.formatMediaItem(i, 'movie'));
    }
    return [];
  }

  // 3. Discover TV Shows (with optional genre filtering)
  async getShows(genre = 'All', page = 1) {
    const params = {
      sort_by: 'popularity.desc',
      page: page,
      'vote_count.gte': 30,
      include_adult: false
    };

    if (genre !== 'All' && this.genreNameToId[genre]) {
      params.with_genres = this.genreNameToId[genre];
    }

    const data = await this.request('/discover/tv', params);
    if (data && data.results) {
      return data.results.filter(i => i.poster_path).map(i => this.formatMediaItem(i, 'tv'));
    }
    return [];
  }

  // 4. Live Multi Search (Movies & TV)
  async searchMulti(query, page = 1) {
    if (!query || !query.trim()) return [];
    const data = await this.request('/search/multi', {
      query: query.trim(),
      page: page,
      include_adult: false
    });

    if (data && data.results) {
      return data.results
        .filter(item => (item.media_type === 'movie' || item.media_type === 'tv') && item.poster_path)
        .map(item => this.formatMediaItem(item));
    }
    return [];
  }

  // 5. Detailed Show Data (Seasons and Episodes count)
  async getShowDetails(tvId) {
    const data = await this.request(`/tv/${tvId}`);
    if (!data) return null;
    
    return {
      id: String(data.id),
      tmdb: String(data.id),
      title: data.name,
      seasonsCount: data.number_of_seasons || 1,
      seasons: data.seasons ? data.seasons.filter(s => s.season_number > 0) : [],
      poster: this.getImageUrl(data.poster_path),
      backdrop: this.getBackdropUrl(data.backdrop_path),
      synopsis: data.overview,
      rating: data.vote_average ? data.vote_average.toFixed(1) : 'N/A'
    };
  }

  // 6. Season Episodes Data
  async getSeasonEpisodes(tvId, seasonNumber) {
    const data = await this.request(`/tv/${tvId}/season/${seasonNumber}`);
    if (data && data.episodes) {
      return data.episodes.map(ep => ({
        episodeNumber: ep.episode_number,
        title: ep.name || `Episode ${ep.episode_number}`,
        overview: ep.overview,
        still: this.getImageUrl(ep.still_path, 'w300'),
        runtime: ep.runtime ? `${ep.runtime}m` : '',
        rating: ep.vote_average ? ep.vote_average.toFixed(1) : ''
      }));
    }
    return [];
  }
}

// Global TMDB instance
window.tmdb = new TMDBService();
