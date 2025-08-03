# README.md — Project Overview & Design Document

This file serves as both the **README** and the **design document** for the project. It describes the purpose, requirements, data formats, implementation constraints, and developer guidelines.

---

## 📘 Project Summary

A front-end-only flashcard-style web app designed for personal use. It helps the user study insights from articles, book chapters, and other short texts. The data is stored in a single JSON file. The study state is maintained only during a session and can be manually exported and imported as a compact string. The entire app works offline and uses no backend.

---

## ✅ Feature Requirements

### Core

* Study insights from one text source at a time (flashcard-style)
* Text sources include articles, blog posts, book chapters, and snippets
* Prompts show title (and optionally a hint), then allow user to self-recall insights
* After viewing the answer, user marks as correct or incorrect

### Spaced Repetition Logic

* Tracks how many times each card was reviewed and how many were correct
* Orders cards by fewest correct reviews, then by fewest total reviews
* Maintains study state in a compact string format: `slug:correct/total;...`
* Supports manual export/import of study state (copy/paste text field)

### Data & Structure

* All content lives in a single file: `textSources.json`
* Each entry (a `TextSource`) is a standalone unit (e.g., chapter, article)
* Entries reference each other by `slug`
* Entries may contain 0 or more insights

### Text Source Browser

* User-accessible from a top-level tools menu
* Shows a simple list of all entries (one line each)
* Clicking an entry jumps to that flashcard

### Book Chapter Progress

* `book_chapter` entries include a field `book_total_chapters`
* Shows database completion percentage per book (how many chapters have been added to the database)
* Displayed next to each chapter in the source browser

### Slug Generator

* Accessible from the main tools menu
* Generates slugs live from fields like author, title, chapter, year, etc.
* Normalizes input (lowercase, ASCII alphanumeric, dashes)
* Outputs copyable result

#### Slug Generation Guidelines

The purpose of a slug is to provide a short, ASCII-only identifier that is easy to type, share and remains unique across the entire database.

**General Rules (apply to every slug)**  
1. Convert to **lower-case**.  
2. Transliterate diacritics (é → e) and remove any remaining **non-ASCII** characters.  
3. Replace any sequence of characters other than `[a-z0-9]` with a single dash `-`.  
4. Collapse multiple dashes and trim leading / trailing dashes.  
5. Keep the slug concise (≈ 60 chars max).  
6. Guarantee **global uniqueness** – if a collision occurs append an extra descriptor such as author last-name or an incremental counter.

---

**Book Chapters** (`book_chapter`)  
Required: Book Title, Chapter Number (zero-padded two digits).  
Optional: Author last-name or Year (only if needed for disambiguation).  
Format: `{book-title}-ch{chapter}`  
Example: `rationality-ch05`  

**Magazine Articles** (`magazine_article`)  
Required: Magazine Title, Article Title  
Optional: Year (strongly recommended), Issue Number  
Format: `magazine-{magazine-title}-{article-title}-{year}`  
Example: `magazine-nature-ai-and-human-reasoning-2023`  

**Blog Posts** (`blog_post`)  
Required: Blog Title, Post Title  
Optional: Year (strongly recommended)  
Format: `blog-{blog-title}-{post-title}-{year}`  
Example: `blog-cognitive-clarity-understanding-cognitive-bias-2020`  

**Text Snippets** (`snippet`)  
Required: Descriptive Title  
Format: `snippet-{descriptive-title}`  
Example: `snippet-inductive-fallacy`  

Additional notes:  
- The `magazine-` and `blog-` prefixes visually distinguish periodical content; book chapters rely on the trailing `-ch##` for clarity.  
- Always zero-pad chapter numbers so lexical order matches numeric order (`ch01`, `ch02`, … `ch10`).  
- For multi-part articles or blog series append `-ptN` to the end (e.g. `blog-machine-learning-pt2-2024`).  
- When a title is overly long, abbreviate to a meaningful fragment rather than including the whole sentence.

### Offline & Minimal

* All assets loaded from local HTML/JS/CSS
* No libraries unless absolutely necessary
* No server, no backend, no login, no sensitive data

### Validation Tools

* Python script to validate `textSources.json` against a strict schema
  * Run with: `uv run --with jsonschema validate_data.py`
* Python script to add new text sources interactively
  * Run with: `uv run --with questionary --with google-generativeai add_source.py`
* GitHub Action that automatically validates the database on every push/PR
  * Runs schema validation, checks for duplicate slugs, and verifies JSON syntax

---

## 📄 JSON Schema

The data lives in `textSources.json`, formatted as an array of `TextSource` objects.

### Example Entry

```json
{
  "slug": "rationality-ch05",
  "title": "Chapter 5: Rationality and Logic",
  "type": "book_chapter",
  "source": {
    "author": "Steven Pinker",
    "title": "Rationality",
    "year": 2021
  },
  "insights": [
    "Insight 1 text.",
    "Insight 2 text."
  ],
  "references": ["rationality-ch04"],
  "version": 1,
  "book_total_chapters": 12
}
```

### Field Details

| Field                 | Type      | Required | Description                                                        |
| --------------------- | --------- | -------- | ------------------------------------------------------------------ |
| `slug`                | string    | ✅        | Unique identifier for this text source                             |
| `title`               | string    | ✅        | Displayed title of the source                                      |
| `type`                | enum      | ✅        | One of: `book_chapter`, `magazine_article`, `blog_post`, `snippet` |
| `source`              | object    | ❌        | Contains optional metadata: `author`, `title`, `year`              |
| `insights`            | string\[] | ❌        | Array of key insight strings                                       |
| `references`          | string\[] | ❌        | Slugs of related `TextSource` entries                              |
| `version`             | integer   | ✅        | Schema version number                                              |
| `book_total_chapters` | integer   | ❌        | Required for `book_chapter` entries to show progress               |

### Validation Notes

* `slug` must be unique across all entries
* For each `source.title`, if `book_total_chapters` is provided, all entries with that book title must agree on its value

---

## 🧪 State String Format

```
slug1:correct/total;slug2:correct/total;...
```

* Example: `rationality-ch05:3/5;rationality-ch06:0/2`
* Parsed and stored in-memory during a session
* Exported and imported via a simple text field
* Only human-readable; no encoding or compression

---

## 🛠 Coding Guidelines

### Language & Frameworks

* Use **vanilla JavaScript**, **HTML**, and **CSS** only
* Avoid frameworks like React, Vue, or Angular
* Avoid CSS frameworks like Bootstrap or Tailwind
* Prefer **zero dependencies** unless absolutely required

### Implementation Principles

* Write **minimal code** to achieve the desired functionality
* Use **simple DOM manipulation**, not virtual DOMs or shadow DOMs
* Keep state in plain JS objects (no reactive frameworks)
* Write modular JS but avoid build tools — no bundlers
* Prioritize **offline-first** behavior
* Design for readability and simplicity over cleverness

### Folder Layout

```
stateless_flashcards/
├── .cursor/                # Cursor IDE configuration
│   └── rules
├── .github/                # GitHub configuration
│   └── workflows/
├── index.html              # Main app (flashcard view)
├── app.js                  # Flashcard logic
├── textSources.json        # Static content data
├── style.css               # Optional light styling
├── slug-generator.html     # Slug tool
├── sluggen.js              # JS logic for slug generator
├── validate_data.py        # JSON schema validator
├── schema.json             # JSON Schema file
├── todo.md                 # Development notes
├── add_source.py           # Source addition utility
└── README.md               # You are here
```

### Continuous Integration

The project includes a GitHub Action that automatically validates the database on every push and pull request:

* **Schema Validation**: Ensures all entries conform to the JSON schema
* **Duplicate Detection**: Checks for unique slugs across all entries
