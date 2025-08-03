TODO — Implementation Roadmap

Goal: Build the flashcard web-app incrementally. After every numbered Step below you should be able to reload index.html in a browser and observe the new behaviour. Keep commits tiny (ideally one per sub-step).

Notation
• Step — deliverable you can visually test
• Sub-steps — atomic edits inside a Step
• Test — quick manual check before moving on

⸻

Milestone 0 – Project Bootstrap

DONE Step 0.1 – Scaffold core files
	•	(b) Add empty index.html, app.js, style.css.
	•	(c) Place an HTML5 boilerplate in index.html with <script src="app.js" defer></script> and <link rel="stylesheet" href="style.css">.
	•	Test: Open index.html → blank page loads, no console errors.

DONE Step 0.2 – Static placeholder UI
	•	(a) Inside <body> add <main id="app"><h1>Flashcards App v0</h1></main>.
	•	Test: Heading renders in browser.

⸻

Milestone 1 – Data Loading

DONE Step 1.1 – Fetch textSources.json
	•	(a) In app.js, add window.addEventListener('DOMContentLoaded', … ).
	•	(b) Use fetch('./textSources.json').then(r => r.json()) and store result in window.sources.
	•	Log the number of sources to the console.
	•	Test: Reload page → console shows something like Loaded 5 sources.

DONE Step 1.2 – Select current source (first one)
	•	(a) Set window.currentSource = window.sources[0].
	•	(b) Inject <p id="source-title"></p> into #app.
	•	(c) Display currentSource.title inside that <p>.
	•	Test: Page shows title "Chapter 5: Rationality and Logic".

⸻

Milestone 2 – Basic Flashcard Loop

DONE Step 2.1 – Render first card prompt
	•	(a) Add <div id="card"><p id="prompt"></p><button id="show">Show Answer</button></div> under title.
	•	(b) Set prompt.textContent = currentSource.title (the chapter/article title).
	•	Test: Only Show Answer button visible, prompt shows chapter title.

DONE Step 2.2 – Reveal answer
	•	(a) Add <div id="answer" class="hidden"></div> after prompt.
	•	(b) On Show Answer click: unhide answer (showing all insights and references), hide Show Answer button, show grading buttons.
	•	Test: Click reveals all insights and references for the chapter.

DONE Step 2.3 – Grading buttons & next source
	•	(a) Add two buttons: Correct (btnYes) and Incorrect (btnNo), initially hidden.
	•	(b) Create sessionState = { slug: { correct, total } }.
	•	(c) On click, increment counts and move to next source, resetting hidden states.
	•	Test: You can click through all sources, grading each chapter/article.

⸻

Milestone 3 – Spaced-Repetition Ordering

DONE Step 3.1 – Session state per slug
	•	(a) Replace sessionState with object keyed by slug → { slug: { correct, total } }.
	•	(b) Record counts when grading.
	•	Test: Inspect object in console; counts update per source.

DONE Step 3.2 – Sort queue
	•	(a) Implement getQueue() that returns sources ordered by fewest correct, then fewest total.
	•	(b) Use queue instead of simple index.
	•	Test: After answering correctly, that source moves to end of queue.

⸻

Milestone 4 – Study State Export / Import

DONE Step 4.1 – Export string
	•	(a) Add Tools menu link in header.
	•	(b) Create modal with <textarea id="export" readonly> and Copy button.
	•	(c) Generate slug:correct/total;… string from sessionState.
	•	Test: Copy text, paste elsewhere, looks like example format.

DONE Step 4.2 – Import string
	•	(a) In modal add <textarea id="import"></textarea> and Load button.
	•	(b) Parse entered string, merge into sessionState (overwrite counts).
	•	Test: Enter rationality-ch05:3/5 → counts reflect import, queue re-sorts.

⸻

Milestone 5 – Text Source Browser

DONE Step 5.1 – List all sources
	•	(a) In Tools menu add link Source Browser.
	•	(b) Modal lists each entry: title (type) as <button data-slug="…">….
	•	Test: All 5 demo sources appear.

DONE Step 5.2 – Jump to selected source
	•	(a) On list button click, update currentSource, reset queue/state for that slug.
	•	Test: Selecting "Understanding Cognitive Bias" loads its insights as new flashcard.

⸻

Milestone 6 – Book Chapter Progress

DONE Step 6.1 – Compute % complete
	•	(a) While building Source list, for entries of same book_total_chapters, count how many chapters have been added to the db.
	•	(b) Display e.g. 3 / 12 (25%) next to each chapter.

⸻

Milestone 7 – Slug Generator Tool

DONE Step 7.1 – Build slug form interface
	•	(a) Add new standalone page slug-generator.html with content type selector (book_chapter, magazine_article, blog_post, snippet).
	•	(b) Add dynamic form fields based on content type (author, title, year, chapter, magazine title, article title, blog title, post title).
	•	(c) In sluggen.js listen for input changes and generate slug live.
	•	Test: Form shows appropriate fields for each content type.

DONE Step 7.2 – Implement slug normalization
	•	(a) Convert to lowercase and transliterate diacritics (é → e).
	•	(b) Remove non-ASCII characters.
	•	(c) Replace non-alphanumeric sequences with single dash.
	•	(d) Collapse multiple dashes and trim leading/trailing dashes.
	•	(e) Keep slug concise (≈ 60 chars max).
	•	Test: "Café & Co." → "cafe-co".

DONE Step 7.3 – Implement content-type specific slug formats
	•	(a) Book chapters: {book-title}-ch{chapter} (zero-padded chapter numbers).
	•	(b) Magazine articles: magazine-{magazine-title}-{article-title}-{year}.
	•	(c) Blog posts: blog-{blog-title}-{post-title}-{year}.
	•	(d) Text snippets: snippet-{descriptive-title}.
	•	Test: Each content type generates correct format (e.g., "Rationality" + "Chapter 5" → "rationality-ch05").

DONE Step 7.4 – Add copy functionality and validation
	•	(a) Add copy button for generated slug.
	•	(b) Validate required fields per content type.
	•	(c) Show preview of final slug format.
	•	Test: Copy button works, validation prevents incomplete slugs.

⸻

Milestone 8 – Polish

Step 8.1 – Light CSS
	•	(a) Style .hidden { display:none; }, center card, limit width, add gentle borders.
	•	Test: UI clean, responsive.


⸻

Milestone 9 – Data Validation & Automation

Step 9.1 – Validate on commit
	•	(a) .github action that always validates source data according to readme.
	•	(b) Document in README.
	•	Test: Introduce schema error deliberately → hook blocks commit.