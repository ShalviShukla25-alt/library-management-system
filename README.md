# PageTurn — Library Management System

A responsive, front-end Library Management System built with HTML, CSS and vanilla JavaScript. It demonstrates asynchronous API requests with `fetch()` and `async/await`.

## Features
- Search the Open Library catalogue by title, author or topic.
- Render book cards with title, author, publication year and cover image.
- Load more search results with pagination.
- Add books to a personal library.
- Mark saved books as currently reading or finished.
- Remove individual books or clear the shelf.
- Filter the personal shelf by reading status.
- Save up to 100 books in browser local storage.
- Loading, empty, API error and retry states.
- Responsive mobile and desktop layout.
- Search validation for empty, wrong-type and overlong input.
- Tests for edge cases, malformed API records, HTTP errors and unexpected response shapes.

## Technology
- HTML5
- CSS3
- JavaScript (ES6+)
- Open Library Search API: `https://openlibrary.org/search.json`
- Node.js built-in test runner (`node:test`) for tests

## Run the project
1. Download or clone this repository.
2. Open `index.html` in a modern browser.
3. An internet connection is required for live book search and cover images.

No API key, package installation or build step is required.

## Run tests
Install Node.js, open a terminal in the project folder, and run:

```bash
node --test tests/app.test.js
```

The tests cover:
- Empty and whitespace-only query.
- Wrong-type input such as number, object, array, boolean and null.
- Very long query values.
- Invalid pagination values.
- Malformed book records.
- HTML escaping.
- Successful API response.
- HTTP failure and malformed API response.

## Design notes
- Dark navy interface with warm gold accents for a calm reading-focused experience.
- Responsive grid changes from four columns to three and then two on smaller screens.
- Semantic sections, labels, accessible status messages and keyboard-operable buttons.
- `prefers-reduced-motion` support.
- Search, API, rendering and local-library logic are separated into small functions.

## Error handling
- Invalid search values are rejected before a network request.
- Previous in-flight search is cancelled when a new search starts.
- HTTP errors and unexpected API response shapes are handled.
- Failed images fall back to a generated cover placeholder.
- Local storage read/write failures do not crash the application.
- Empty results and load-more failures show helpful feedback.

## GitHub Pages deployment
1. Create a repository named `library-management-system`.
2. Upload `index.html`, `style.css`, `script.js`, `README.md` and the `tests` folder.
3. Open **Settings → Pages**.
4. Under **Build and deployment**, select **Deploy from a branch**.
5. Select branch `main` and folder `/ (root)`, then save.
6. Wait for GitHub Pages to publish the site.

## Important note
This is a learning/demo project. The personal shelf is stored in the current browser only; it is not a multi-user library database. Open Library data and availability may vary. Do not use this demo as a production library circulation system without a secure backend, authentication, database, validation and privacy review.
