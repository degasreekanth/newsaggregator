// Enhanced News Aggregator with Advanced Features
class NewsAggregator {
  constructor() {
    this.apiKey = "29f8e42efe874ee2be23f0d1edb6844b";
    this.sources = {
      newsapi: {
        name: "NewsAPI",
        url: (category, pageSize) =>
          `https://newsapi.org/v2/top-headlines?country=us&category=${category}&pageSize=${pageSize}&apiKey=${this.apiKey}`,
        parseResponse: (data) => data.articles || [],
        failures: 0,
        circuitBreakerUntil: null,
      },
      // Mock additional sources for demonstration
      guardian: {
        name: "Guardian",
        url: (category, pageSize) =>
          `https://newsapi.org/v2/everything?domains=theguardian.com&q=${category}&pageSize=${pageSize}&apiKey=${this.apiKey}`,
        parseResponse: (data) => data.articles || [],
        failures: 0,
        circuitBreakerUntil: null,
      },
      nytimes: {
        name: "NY Times",
        url: (category, pageSize) =>
          `https://newsapi.org/v2/everything?domains=nytimes.com&q=${category}&pageSize=${pageSize}&apiKey=${this.apiKey}`,
        parseResponse: (data) => data.articles || [],
        failures: 0,
        circuitBreakerUntil: null,
      },
    };

    this.currentCategory = "general";
    this.maxConcurrentRequests = 3;
    this.maxRetries = 2;
    this.timeoutMs = 3000;
    this.circuitBreakerThreshold = 3;
    this.circuitBreakerResetMs = 30000;

    this.cache = new Map();
    this.isOnline = navigator.onLine;

    this.initializeEventListeners();
    this.registerServiceWorker();
    this.loadInitialNews();
  }

  initializeEventListeners() {
    // Refresh button
    document.getElementById("refreshBtn").addEventListener("click", () => {
      this.refreshNews();
    });

    // Category filter buttons
    document.querySelectorAll(".filter-btn").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        this.switchCategory(e.target.dataset.category);
      });
    });

    // Online/offline detection
    window.addEventListener("online", () => {
      this.isOnline = true;
      this.hideOfflineIndicator();
      this.refreshNews();
    });

    window.addEventListener("offline", () => {
      this.isOnline = false;
      this.showOfflineIndicator();
      this.loadCachedNews();
    });
  }

  async registerServiceWorker() {
    if ("serviceWorker" in navigator) {
      try {
        await navigator.serviceWorker.register("./sw.js");
        console.log("Service Worker registered successfully");
      } catch (error) {
        console.log("Service Worker registration failed:", error);
      }
    }
  }

  showLoading() {
    document.getElementById("loadingSpinner").classList.add("show");
    document.getElementById("refreshBtn").disabled = true;
  }

  hideLoading() {
    document.getElementById("loadingSpinner").classList.remove("show");
    document.getElementById("refreshBtn").disabled = false;
  }

  showOfflineIndicator() {
    document.getElementById("offlineIndicator").classList.add("show");
  }

  hideOfflineIndicator() {
    document.getElementById("offlineIndicator").classList.remove("show");
  }

  showError(message, type = "error") {
    const errorContainer = document.getElementById("errorContainer");
    const errorDiv = document.createElement("div");
    errorDiv.className = `error-message ${type}`;
    errorDiv.innerHTML = `
      <i class="fa-solid fa-exclamation-triangle"></i>
      <span>${message}</span>
      <button class="close-btn" onclick="this.parentElement.remove()">
        <i class="fa-solid fa-times"></i>
      </button>
    `;
    errorContainer.appendChild(errorDiv);

    // Auto-remove after 5 seconds
    setTimeout(() => {
      if (errorDiv.parentNode) {
        errorDiv.remove();
      }
    }, 5000);
  }

  updateSourceStatus(sourceName, status) {
    const indicator = document.querySelector(`[data-source="${sourceName}"]`);
    if (indicator) {
      indicator.className = `source-status ${status}`;
    }
  }

  // Timeout wrapper for API calls
  withTimeout(promise, ms) {
    const timeout = new Promise((_, reject) => {
      setTimeout(() => reject(new Error("Request timeout")), ms);
    });
    return Promise.race([promise, timeout]);
  }

  // Retry mechanism with exponential backoff
  async withRetry(fn, maxRetries = this.maxRetries) {
    let lastError;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        return await fn();
      } catch (error) {
        lastError = error;
        if (attempt < maxRetries) {
          const delay = Math.pow(2, attempt) * 1000; // Exponential backoff
          await new Promise((resolve) => setTimeout(resolve, delay));
        }
      }
    }
    throw lastError;
  }

  // Circuit breaker pattern
  isCircuitBreakerOpen(source) {
    return (
      source.circuitBreakerUntil && Date.now() < source.circuitBreakerUntil
    );
  }

  openCircuitBreaker(sourceKey) {
    const source = this.sources[sourceKey];
    source.failures++;
    if (source.failures >= this.circuitBreakerThreshold) {
      source.circuitBreakerUntil = Date.now() + this.circuitBreakerResetMs;
      this.updateSourceStatus(sourceKey, "circuit-breaker");
      this.showError(
        `${source.name} temporarily disabled due to repeated failures`,
        "warning"
      );
    }
  }

  resetCircuitBreaker(sourceKey) {
    const source = this.sources[sourceKey];
    source.failures = 0;
    source.circuitBreakerUntil = null;
  }

  // Promise Pool for concurrency limiting
  async promisePool(tasks, concurrency) {
    const results = [];
    const executing = [];

    for (const task of tasks) {
      const promise = Promise.resolve()
        .then(() => task())
        .then((result) => {
          executing.splice(executing.indexOf(promise), 1);
          return result;
        });

      results.push(promise);
      executing.push(promise);

      if (executing.length >= concurrency) {
        await Promise.race(executing);
      }
    }

    return Promise.allSettled(results);
  }

  // Fetch from single source with all error handling
  async fetchFromSource(sourceKey, category, pageSize = 5) {
    const source = this.sources[sourceKey];

    if (this.isCircuitBreakerOpen(source)) {
      throw new Error(`Circuit breaker open for ${source.name}`);
    }

    this.updateSourceStatus(sourceKey, "loading");

    try {
      const result = await this.withRetry(async () => {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), this.timeoutMs);

        try {
          const response = await fetch(source.url(category, pageSize), {
            signal: controller.signal,
          });
          clearTimeout(timeoutId);

          if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
          }

          const data = await response.json();
          return source.parseResponse(data);
        } catch (error) {
          clearTimeout(timeoutId);
          throw error;
        }
      });

      this.resetCircuitBreaker(sourceKey);
      this.updateSourceStatus(sourceKey, "success");
      return { sourceKey, articles: result };
    } catch (error) {
      this.openCircuitBreaker(sourceKey);
      this.updateSourceStatus(sourceKey, "error");
      throw { sourceKey, error: error.message };
    }
  }

  // Fetch from multiple sources in parallel
  async fetchAllSources(category, pageSize = 5) {
    if (!this.isOnline) {
      return this.loadCachedNews();
    }

    this.showLoading();

    try {
      const tasks = Object.keys(this.sources).map(
        (sourceKey) => () => this.fetchFromSource(sourceKey, category, pageSize)
      );

      const results = await this.promisePool(tasks, this.maxConcurrentRequests);

      const successful = [];
      const failed = [];

      results.forEach((result) => {
        if (result.status === "fulfilled") {
          successful.push(result.value);
        } else {
          failed.push(result.reason);
        }
      });

      // Show errors for failed sources
      failed.forEach((failure) => {
        this.showError(
          `Failed to fetch from ${
            this.sources[failure.sourceKey]?.name || failure.sourceKey
          }: ${failure.error}`,
          "warning"
        );
      });

      if (successful.length === 0) {
        throw new Error("All news sources failed");
      }

      const allArticles = this.mergeAndDeduplicateArticles(successful);
      this.cacheNews(category, allArticles);
      this.updateStats(successful.length, allArticles.length);

      return allArticles;
    } catch (error) {
      this.showError("Failed to fetch news from all sources");
      return this.loadCachedNews();
    } finally {
      this.hideLoading();
    }
  }

  // Merge articles from multiple sources and remove duplicates
  mergeAndDeduplicateArticles(sources) {
    const allArticles = [];
    const seenTitles = new Set();

    sources.forEach(({ sourceKey, articles }) => {
      articles.forEach((article) => {
        // Simple deduplication by title
        if (
          !seenTitles.has(article.title) &&
          article.title &&
          article.urlToImage
        ) {
          seenTitles.add(article.title);
          allArticles.push({
            ...article,
            sourceKey,
            sourceName: this.sources[sourceKey].name,
          });
        }
      });
    });

    // Sort by published date (newest first)
    return allArticles.sort(
      (a, b) => new Date(b.publishedAt) - new Date(a.publishedAt)
    );
  }

  // Cache management
  cacheNews(category, articles) {
    const cacheKey = `news_${category}`;
    const cacheData = {
      articles,
      timestamp: Date.now(),
      category,
    };

    this.cache.set(cacheKey, cacheData);

    // Store in localStorage for persistence
    try {
      localStorage.setItem(cacheKey, JSON.stringify(cacheData));
    } catch (error) {
      console.warn("Failed to cache news in localStorage:", error);
    }
  }

  loadCachedNews() {
    const cacheKey = `news_${this.currentCategory}`;
    let cached = this.cache.get(cacheKey);

    if (!cached) {
      try {
        const stored = localStorage.getItem(cacheKey);
        if (stored) {
          cached = JSON.parse(stored);
          this.cache.set(cacheKey, cached);
        }
      } catch (error) {
        console.warn("Failed to load cached news:", error);
      }
    }

    if (cached) {
      this.showError("Showing cached news (offline mode)", "warning");
      this.displayNews(cached.articles);
      return cached.articles;
    } else {
      this.showError("No cached news available");
      return [];
    }
  }

  // UI Methods
  updateStats(activeSources, totalArticles) {
    document.getElementById(
      "activeSources"
    ).textContent = `${activeSources} sources`;
    document.getElementById(
      "totalArticles"
    ).textContent = `${totalArticles} articles`;

    // Update source breakdown
    const breakdown = document.getElementById("sourceBreakdown");
    const sourceStats = Object.keys(this.sources)
      .map((key) => {
        const count = document.querySelectorAll(
          `[data-source-key="${key}"]`
        ).length;
        return `<span class="source-count">${this.sources[key].name}: ${count}</span>`;
      })
      .join("");
    breakdown.innerHTML = sourceStats;
  }

  displayNews(articles) {
    this.displayBreakingNews(articles);
    this.displayTopNews(articles);
    this.displayAggregatedNews(articles);
  }

  displayBreakingNews(articles) {
    if (articles.length === 0) return;

    const breakingArticle = articles[0];
    const breakingImg = document.querySelector("#breakingImg");
    const breakingTitle = document.querySelector("#breakingNews .title");
    const breakingDesc = document.querySelector("#breakingNews .description");
    const sourceInfo = document.querySelector("#breakingNews .source-info");

    breakingImg.innerHTML = `<img src="${breakingArticle.urlToImage}" alt="Breaking news image">`;
    breakingTitle.innerHTML = `<a href="${breakingArticle.url}" target="_blank"><h2>${breakingArticle.title}</h2></a>`;
    breakingDesc.innerHTML = breakingArticle.description || "";
    sourceInfo.innerHTML = `<small>Source: ${
      breakingArticle.sourceName
    } • ${this.formatDate(breakingArticle.publishedAt)}</small>`;
  }

  displayTopNews(articles) {
    const topNews = document.querySelector(".topNews");
    const topArticles = articles.slice(0, 20);

    const html = topArticles
      .map((article) => {
        const title =
          article.title.length > 100
            ? article.title.slice(0, 100) + "..."
            : article.title;
        return `
        <div class="news" data-source-key="${article.sourceKey}">
          <div class="img">
            <img src="${article.urlToImage}" alt="${article.title}">
            <div class="source-badge">${article.sourceName}</div>
          </div>
          <div class="text">
            <div class="title">
              <a href="${article.url}" target="_blank"><p>${title}</p></a>
            </div>
            <div class="published-date">${this.formatDate(
              article.publishedAt
            )}</div>
          </div>
        </div>
      `;
      })
      .join("");

    topNews.innerHTML = html;
  }

  displayAggregatedNews(articles) {
    const newsBox = document.getElementById("aggregatedNews");
    const limitedArticles = articles.slice(0, 30); // Show max 30 articles

    const html = limitedArticles
      .map((article) => {
        const title =
          article.title.length > 100
            ? article.title.slice(0, 100) + "..."
            : article.title;
        return `
        <div class="newsCard" data-source-key="${article.sourceKey}">
          <div class="img">
            <img src="${article.urlToImage}" alt="${article.title}">
            <div class="source-badge">${article.sourceName}</div>
          </div>
          <div class="text">
            <div class="title">
              <a href="${article.url}" target="_blank"><p>${title}</p></a>
            </div>
            <div class="published-date">${this.formatDate(
              article.publishedAt
            )}</div>
          </div>
        </div>
      `;
      })
      .join("");

    newsBox.innerHTML = html;
  }

  formatDate(dateString) {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now - date;
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));

    if (diffHours < 1) {
      const diffMinutes = Math.floor(diffMs / (1000 * 60));
      return `${diffMinutes}m ago`;
    } else if (diffHours < 24) {
      return `${diffHours}h ago`;
    } else {
      return date.toLocaleDateString();
    }
  }

  // Category switching
  async switchCategory(category) {
    this.currentCategory = category;

    // Update active filter button
    document.querySelectorAll(".filter-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.category === category);
    });

    // Show/hide relevant sections
    document.getElementById("allNews").style.display =
      category === "general" ? "block" : "none";
    document.getElementById("sportsNews").style.display =
      category === "sports" ? "block" : "none";
    document.getElementById("businessNews").style.display =
      category === "business" ? "block" : "none";
    document.getElementById("techNews").style.display =
      category === "technology" ? "block" : "none";

    await this.loadNews(category);
  }

  async refreshNews() {
    await this.loadNews(this.currentCategory);
  }

  async loadNews(category = this.currentCategory) {
    const articles = await this.fetchAllSources(category);
    this.displayNews(articles);
  }

  async loadInitialNews() {
    // Check if offline on startup
    if (!this.isOnline) {
      this.showOfflineIndicator();
      this.loadCachedNews();
    } else {
      await this.loadNews();
    }
  }
}

// Initialize the News Aggregator
const newsAggregator = new NewsAggregator();
