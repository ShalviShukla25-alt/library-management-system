/* PageTurn — Library Management System
 * Uses the Open Library Search API. No API key is required.
 * Keep API and storage helpers separate so they can be tested.
 */
(() => {
  'use strict';

  const API_BASE = 'https://openlibrary.org/search.json';
  const MAX_QUERY_LENGTH = 100;
  const PAGE_SIZE = 12;
  const MAX_SAVED_BOOKS = 100;
  const STORAGE_KEY = 'pageturn_library_v1';

  // Allow the pure data helpers to be imported by Node.js tests without a browser DOM.
  if (typeof document === 'undefined') {
    module.exports = { isValidQuery, normalizeBook, fetchBooks, escapeHTML };
    return;
  }

  const state = {
    query: '',
    page: 1,
    total: 0,
    results: [],
    library: loadLibrary(),
    filter: 'all',
    sort: 'relevance',
    requestController: null
  };

  const el = {
    form: document.getElementById('searchForm'),
    input: document.getElementById('searchInput'),
    clearSearch: document.getElementById('clearSearch'),
    searchButton: document.getElementById('searchButton'),
    status: document.getElementById('statusLine'),
    resultsTitle: document.getElementById('resultsTitle'),
    resultsGrid: document.getElementById('resultsGrid'),
    loading: document.getElementById('loadingState'),
    empty: document.getElementById('emptyState'),
    error: document.getElementById('errorState'),
    errorText: document.getElementById('errorText'),
    retry: document.getElementById('retryButton'),
    loadMore: document.getElementById('loadMore'),
    sort: document.getElementById('sortSelect'),
    libraryGrid: document.getElementById('libraryGrid'),
    libraryEmpty: document.getElementById('libraryEmpty'),
    shelfCount: document.getElementById('shelfCount'),
    navCount: document.getElementById('navCount'),
    clearLibrary: document.getElementById('clearLibrary'),
    toast: document.getElementById('toast')
  };

  function isValidQuery(value) {
    return typeof value === 'string' &&
      value.trim().length > 0 &&
      value.trim().length <= MAX_QUERY_LENGTH;
  }

  function normalizeBook(doc) {
    if (!doc || typeof doc !== 'object' || Array.isArray(doc)) return null;
    const key = typeof doc.key === 'string' ? doc.key : '';
    const title = typeof doc.title === 'string' ? doc.title.trim() : '';
    if (!key || !title) return null;
    const authors = Array.isArray(doc.author_name)
      ? doc.author_name.filter(name => typeof name === 'string').slice(0, 3)
      : [];
    const year = Number.isInteger(doc.first_publish_year) ? doc.first_publish_year : null;
    const coverId = Number.isInteger(doc.cover_i) ? doc.cover_i : null;
    return {
      id: key,
      title: title.slice(0, 180),
      authors,
      year,
      coverId,
      status: 'reading'
    };
  }

  async function fetchBooks(query, page = 1, signal) {
    if (!isValidQuery(query)) {
      throw new TypeError('Enter a search term between 1 and 100 characters.');
    }
    if (!Number.isInteger(page) || page < 1 || page > 1000) {
      throw new TypeError('Page must be a whole number between 1 and 1000.');
    }

    const url = new URL(API_BASE);
    url.searchParams.set('q', query.trim());
    url.searchParams.set('page', String(page));
    url.searchParams.set('limit', String(PAGE_SIZE));
    url.searchParams.set('fields', 'key,title,author_name,first_publish_year,cover_i');

    const response = await fetch(url.toString(), {
      method: 'GET',
      headers: { 'Accept': 'application/json' },
      signal
    });
    if (!response || !response.ok) {
      const status = response && Number.isInteger(response.status) ? response.status : 'unknown';
      throw new Error(`Book service returned an error (${status}).`);
    }

    const data = await response.json();
    if (!data || typeof data !== 'object' || Array.isArray(data) || !Array.isArray(data.docs)) {
      throw new Error('The book service returned an unexpected response. Please try again.');
    }

    const books = data.docs.map(normalizeBook).filter(Boolean);
    const total = Number.isFinite(data.numFound) && data.numFound >= 0
      ? Math.floor(data.numFound)
      : books.length;
    return { books, total };
  }

  function loadLibrary() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.slice(0, MAX_SAVED_BOOKS).filter(book =>
        book && typeof book === 'object' &&
        typeof book.id === 'string' && typeof book.title === 'string' &&
        ['reading', 'finished'].includes(book.status)
      );
    } catch {
      return [];
    }
  }

  function saveLibrary() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.library.slice(0, MAX_SAVED_BOOKS)));
      return true;
    } catch {
      showToast('Browser storage is unavailable. Your change may not persist.');
      return false;
    }
  }

  function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, char => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[char]);
  }

  function coverMarkup(book) {
    if (book.coverId) {
      const src = `https://covers.openlibrary.org/b/id/${book.coverId}-M.jpg`;
      return `<img class="book-cover" src="${src}" alt="Cover of ${escapeHTML(book.title)}" loading="lazy" onerror="this.replaceWith(Object.assign(document.createElement('div'),{className:'cover-placeholder',innerHTML:'<b>${escapeHTML(book.title.slice(0,45))}</b><small>PAGE TURN COLLECTION</small>'}))">`;
    }
    return `<div class="cover-placeholder"><b>${escapeHTML(book.title.slice(0,45))}</b><small>PAGE TURN COLLECTION</small></div>`;
  }

  function bookCard(book, inLibrary = false) {
    const saved = state.library.some(item => item.id === book.id);
    const author = book.authors.length ? book.authors.join(', ') : 'Author not listed';
    const year = book.year || 'Publication year unavailable';
    let action = '';
    if (inLibrary) {
      action = `<button class="card-button" data-action="toggle-status" data-id="${escapeHTML(book.id)}">${book.status === 'finished' ? 'Mark reading' : 'Mark finished'}</button><button class="card-button remove" data-action="remove" data-id="${escapeHTML(book.id)}">Remove</button>`;
    } else {
      action = `<button class="card-button primary" data-action="add" data-id="${escapeHTML(book.id)}" ${saved ? 'disabled' : ''}>${saved ? '✓ Added' : '+ Add to library'}</button>`;
    }
    return `<article class="book-card">
      <div class="cover-wrap">${coverMarkup(book)}${inLibrary ? `<span class="saved-tag">${book.status === 'finished' ? 'Finished' : 'Reading'}</span>` : ''}</div>
      <div class="book-info"><h4 class="book-title">${escapeHTML(book.title)}</h4>
      <p class="book-author">${escapeHTML(author)}</p><p class="book-year">${escapeHTML(year)}</p>
      <div class="card-actions">${action}</div></div>
    </article>`;
  }

  function showToast(message) {
    el.toast.textContent = message;
    el.toast.classList.add('show');
    window.clearTimeout(showToast.timer);
    showToast.timer = window.setTimeout(() => el.toast.classList.remove('show'), 2400);
  }

  function setLoading(loading) {
    el.loading.hidden = !loading;
    el.searchButton.disabled = loading;
    el.searchButton.textContent = loading ? 'Searching...' : 'Search books →';
  }

  function renderResults() {
    let books = [...state.results];
    if (state.sort === 'title') books.sort((a, b) => a.title.localeCompare(b.title));
    if (state.sort === 'year') books.sort((a, b) => (b.year || 0) - (a.year || 0));
    el.resultsGrid.innerHTML = books.map(book => bookCard(book)).join('');
    el.loadMore.hidden = !books.length || state.results.length >= state.total || state.results.length < PAGE_SIZE;
    el.empty.hidden = books.length > 0;
  }

  function renderLibrary() {
    const filtered = state.library.filter(book =>
      state.filter === 'all' || book.status === state.filter
    );
    el.shelfCount.textContent = String(state.library.length);
    el.navCount.textContent = String(state.library.length);
    el.clearLibrary.hidden = state.library.length === 0;
    el.libraryEmpty.hidden = filtered.length > 0;
    el.libraryGrid.innerHTML = filtered.map(book => bookCard(book, true)).join('');
  }

  async function searchBooks(query, append = false) {
    if (!isValidQuery(query)) {
      el.status.textContent = 'Please enter a search term (1–100 characters).';
      el.input.focus();
      return;
    }
    if (state.requestController) state.requestController.abort();
    const controller = new AbortController();
    state.requestController = controller;
    state.query = query.trim();
    if (!append) {
      state.page = 1;
      state.results = [];
      el.resultsGrid.innerHTML = '';
      el.error.hidden = true;
      el.empty.hidden = true;
    }
    const requestedPage = append ? state.page + 1 : 1;
    setLoading(true);
    el.status.textContent = `Searching for “${state.query}”...`;
    el.resultsTitle.textContent = `Results for “${state.query}”`;

    try {
      const result = await fetchBooks(state.query, requestedPage, controller.signal);
      if (controller.signal.aborted) return;
      state.page = requestedPage;
      state.total = result.total;
      state.results = append ? state.results.concat(result.books) : result.books;
      renderResults();
      el.status.textContent = state.results.length
        ? `Showing ${state.results.length} of ${state.total.toLocaleString()} matching books.`
        : 'No matching books were found.';
    } catch (error) {
      if (error.name === 'AbortError') return;
      if (!append) {
        el.resultsGrid.innerHTML = '';
        el.empty.hidden = true;
        el.error.hidden = false;
        el.errorText.textContent = error instanceof TypeError
          ? error.message
          : 'The book service may be unavailable. Check your internet connection and try again.';
      } else {
        showToast('Could not load more books. Please try again.');
      }
      el.status.textContent = 'Search could not be completed.';
    } finally {
      if (state.requestController === controller) {
        state.requestController = null;
        setLoading(false);
      }
    }
  }

  function addBook(id) {
    const book = state.results.find(item => item.id === id);
    if (!book || state.library.some(item => item.id === id)) return;
    if (state.library.length >= MAX_SAVED_BOOKS) {
      showToast(`Your shelf is full (maximum ${MAX_SAVED_BOOKS} books).`);
      return;
    }
    state.library.unshift({ ...book, status: 'reading' });
    saveLibrary();
    renderLibrary();
    renderResults();
    showToast('Book added to your library.');
  }

  function handleLibraryAction(action, id) {
    const index = state.library.findIndex(book => book.id === id);
    if (index < 0) return;
    if (action === 'remove') {
      state.library.splice(index, 1);
      showToast('Book removed from your library.');
    } else if (action === 'toggle-status') {
      state.library[index].status = state.library[index].status === 'finished' ? 'reading' : 'finished';
      showToast('Reading status updated.');
    }
    saveLibrary();
    renderLibrary();
    renderResults();
  }

  el.form.addEventListener('submit', event => {
    event.preventDefault();
    searchBooks(el.input.value);
  });
  el.input.addEventListener('input', () => { el.clearSearch.hidden = !el.input.value; });
  el.clearSearch.addEventListener('click', () => {
    el.input.value = '';
    el.clearSearch.hidden = true;
    el.input.focus();
  });
  el.retry.addEventListener('click', () => searchBooks(state.query));
  el.loadMore.addEventListener('click', () => searchBooks(state.query, true));
  el.sort.addEventListener('change', () => { state.sort = el.sort.value; renderResults(); });

  document.getElementById('topicChips').addEventListener('click', event => {
    const button = event.target.closest('[data-query]');
    if (!button) return;
    el.input.value = button.dataset.query;
    el.clearSearch.hidden = false;
    searchBooks(button.dataset.query);
  });

  el.resultsGrid.addEventListener('click', event => {
    const button = event.target.closest('[data-action="add"]');
    if (button) addBook(button.dataset.id);
  });
  el.libraryGrid.addEventListener('click', event => {
    const button = event.target.closest('[data-action]');
    if (button) handleLibraryAction(button.dataset.action, button.dataset.id);
  });
  document.querySelectorAll('.library-tab').forEach(button => {
    button.addEventListener('click', () => {
      document.querySelectorAll('.library-tab').forEach(tab => tab.classList.toggle('active', tab === button));
      state.filter = button.dataset.filter;
      renderLibrary();
    });
  });
  el.clearLibrary.addEventListener('click', () => {
    if (!state.library.length) return;
    if (!window.confirm('Remove all books from your library?')) return;
    state.library = [];
    saveLibrary();
    renderLibrary();
    renderResults();
    showToast('Your library has been cleared.');
  });

  renderLibrary();

  // Expose pure helpers only when loaded in a test environment.
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { isValidQuery, normalizeBook, fetchBooks, escapeHTML };
  }
})();
