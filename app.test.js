const test = require('node:test');
const assert = require('node:assert/strict');
const { isValidQuery, normalizeBook, fetchBooks, escapeHTML } = require('../script.js');

test('rejects empty and whitespace-only search terms', async () => {
  assert.equal(isValidQuery(''), false);
  assert.equal(isValidQuery('    '), false);
  await assert.rejects(fetchBooks('', 1), /search term/i);
});

test('rejects wrong-type input', async () => {
  for (const value of [null, undefined, 42, {}, [], true]) {
    assert.equal(isValidQuery(value), false);
  }
  await assert.rejects(fetchBooks(123, 1), /search term/i);
});

test('accepts normal query and rejects overlong query', async () => {
  assert.equal(isValidQuery('The Hobbit'), true);
  assert.equal(isValidQuery('a'.repeat(100)), true);
  assert.equal(isValidQuery('a'.repeat(101)), false);
  await assert.rejects(fetchBooks('a'.repeat(10000), 1), /search term/i);
});

test('rejects invalid page types and out-of-range pages', async () => {
  await assert.rejects(fetchBooks('books', '1'), /Page must/);
  await assert.rejects(fetchBooks('books', 0), /Page must/);
  await assert.rejects(fetchBooks('books', 1001), /Page must/);
});

test('normalizes valid API book and safely handles malformed book', () => {
  const book = normalizeBook({
    key: '/works/OL123W',
    title: 'Example Book',
    author_name: ['A. Author', 5, 'B. Writer'],
    first_publish_year: 2001,
    cover_i: 123
  });
  assert.deepEqual(book, {
    id: '/works/OL123W',
    title: 'Example Book',
    authors: ['A. Author', 'B. Writer'],
    year: 2001,
    coverId: 123,
    status: 'reading'
  });
  assert.equal(normalizeBook(null), null);
  assert.equal(normalizeBook([]), null);
  assert.equal(normalizeBook({ key: '/works/1' }), null);
  assert.equal(normalizeBook({ key: 10, title: 'Wrong key type' }), null);
});

test('escapes HTML special characters', () => {
  assert.equal(escapeHTML('<script>"x"&</script>'), '&lt;script&gt;&quot;x&quot;&amp;&lt;/script&gt;');
});

test('fetchBooks handles successful response and filters malformed docs', async () => {
  const originalFetch = global.fetch;
  global.fetch = async (url, options) => {
    assert.match(String(url), /search\.json/);
    assert.equal(options.method, 'GET');
    return {
      ok: true,
      status: 200,
      json: async () => ({
        numFound: 2,
        docs: [
          { key: '/works/OL1W', title: 'A Book', author_name: ['Writer'], first_publish_year: 2020 },
          { key: '/works/OL2W' }
        ]
      })
    };
  };
  try {
    const result = await fetchBooks('test books', 1);
    assert.equal(result.total, 2);
    assert.equal(result.books.length, 1);
    assert.equal(result.books[0].title, 'A Book');
  } finally {
    global.fetch = originalFetch;
  }
});

test('fetchBooks handles HTTP and malformed API responses', async () => {
  const originalFetch = global.fetch;
  try {
    global.fetch = async () => ({ ok: false, status: 503 });
    await assert.rejects(fetchBooks('books'), /503/);

    global.fetch = async () => ({ ok: true, status: 200, json: async () => ({ docs: 'not an array' }) });
    await assert.rejects(fetchBooks('books'), /unexpected response/i);

    global.fetch = async () => ({ ok: true, status: 200, json: async () => { throw new Error('bad JSON'); } });
    await assert.rejects(fetchBooks('books'), /bad JSON/);
  } finally {
    global.fetch = originalFetch;
  }
});
