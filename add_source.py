import json
import os
import re
import sys
from collections import defaultdict

import google.generativeai as genai
import questionary

TEXT_SOURCES_FILE = "textSources.json"
SCHEMA_FILE = "schema.json"


def load_data():
    """Loads the text sources from the JSON file."""
    try:
        with open(TEXT_SOURCES_FILE, "r") as f:
            return json.load(f)
    except FileNotFoundError:
        print(f"Error: '{TEXT_SOURCES_FILE}' not found.")
        return []
    except json.JSONDecodeError:
        print(f"Error: Could not decode JSON from '{TEXT_SOURCES_FILE}'.")
        return []


def save_data(data):
    """Saves the data back to the JSON file with pretty-printing."""
    with open(TEXT_SOURCES_FILE, "w") as f:
        json.dump(data, f, indent=2)
    print(f"✅ New source saved to '{TEXT_SOURCES_FILE}'.")


def get_long_text_input():
    """Gets multiline text input from the user."""
    print("📋 Paste the full text content below. Press 'ESC' then 'Enter' to submit.")
    return questionary.text(">", multiline=True).ask()


def generate_slug(parts, existing_slugs):
    """Generates a unique, clean slug from a list of parts."""
    slug = "-".join(filter(None, parts))
    clean_slug = re.sub(r'[^a-z0-9]+', '-', slug.lower()).strip('-')
    
    base_slug = clean_slug
    counter = 1
    while clean_slug in existing_slugs:
        clean_slug = f"{base_slug}-{counter}"
        counter += 1
    return clean_slug


def call_gemini_for_insights(content, all_sources):
    """
    Calls the Gemini API to generate insights and suggest references.
    Provides the entire knowledge base for context.
    """
    api_key = os.environ.get("GOOGLE_API_KEY")
    if not api_key:
        print("❌ Error: GOOGLE_API_KEY environment variable not set.")
        sys.exit(1)

    genai.configure(api_key=api_key)
    model = genai.GenerativeModel('gemini-1.5-flash')

    knowledge_base = []
    for source in all_sources:
        entry = {
            "slug": source['slug'],
            "title": source['title'],
            "type": source['type'],
            "insights": source.get('insights', []),
            "references": source.get('references', [])
        }
        if 'source' in source:
            entry['source'] = source['source']
        if source['type'] == 'book_chapter' and 'book_total_chapters' in source:
            entry['book_total_chapters'] = source['book_total_chapters']
        knowledge_base.append(entry)

    knowledge_base_text = json.dumps(knowledge_base, indent=2)

    prompt = f"""
    You are an expert learning assistant. Your task is to analyze a given text and extract key insights and identify relevant connections to existing knowledge.

    Here is the text to analyze:
    ---
    {content}
    ---

    Here is the complete knowledge base with all insights and connections:
    ---
    {knowledge_base_text}
    ---

    Based on the text provided, please perform the following two tasks:

    1.  **Generate Insights**: Create a JSON list of 3 to 5 key, standalone insights from the text. Each insight should be a concise, self-contained sentence.
        Example: ["Insight one.", "Insight two."]

    2.  **Suggest References**: Identify 0 to 3 relevant documents from the existing knowledge base that connect to the provided text. For each suggestion, provide the slug and a brief, one-sentence justification for the connection. Return this as a JSON list of objects.
        Example: [{{"slug": "slug-name-1", "reason": "This document also discusses concept X."}}]

    Please return ONLY a single, valid JSON object with two keys: "insights" and "references".
    
    Example output:
    {{
        "insights": [
            "System 1 thinking is fast and automatic.",
            "System 2 thinking is slow and deliberate."
        ],
        "references": [
            {{
                "slug": "rationality-ch05",
                "reason": "This chapter provides a foundational overview of logical reasoning, which complements the discussion of System 2."
            }}
        ]
    }}
    """
    print("🧠 Calling Gemini API to generate insights and references...")
    try:
        response = model.generate_content(prompt)
        cleaned_response = response.text.strip().lstrip("```json").rstrip("```")
        result = json.loads(cleaned_response)
        print("✨ Insights and references generated successfully.")
        return result
    except Exception as e:
        print(f"❌ Error calling Gemini API: {e}")
        return {"insights": [], "references": []}


def confirm_and_save_source(new_source, all_sources):
    """
    Handles the confirmation and saving process, including bidirectional references.
    """
    if not questionary.confirm("Do you want to add this new source and update all references?", default=True).ask():
        print("Aborted.")
        return

    # Add the new source to the dataset
    all_sources.append(new_source)
    
    # Create bidirectional links
    newly_added_slug = new_source['slug']
    for ref in new_source.get("references", []):
        target_slug = ref['slug']
        reason = ref['reason']
        
        # Find the referenced source
        target_source = next((s for s in all_sources if s['slug'] == target_slug), None)
        if target_source:
            # Add back-reference if it doesn't exist
            if 'references' not in target_source:
                target_source['references'] = []
            
            existing_back_refs = {r['slug'] for r in target_source['references']}
            if newly_added_slug not in existing_back_refs:
                target_source['references'].append({"slug": newly_added_slug, "reason": reason})
                print(f"🔗 Added back-reference from '{target_slug}' to '{newly_added_slug}'.")

    save_data(all_sources)
    print(f"New slug: {new_source['slug']}")

def process_ai_suggestions(content, all_sources):
    """
    Gets AI suggestions and prompts user to select insights and references.
    """
    ai_result = call_gemini_for_insights(content, all_sources)
    suggested_insights = ai_result.get("insights", [])
    suggested_refs = ai_result.get("references", [])

    # Let user select insights
    selected_insights = []
    if suggested_insights:
        selected_insights = questionary.checkbox(
            "Select the insights to include:",
            choices=suggested_insights
        ).ask()

    # Let user select references and provide reasons
    selected_references = []
    if suggested_refs:
        reference_choices = [f"{ref['slug']}: {ref['reason']}" for ref in suggested_refs]
        chosen_refs_text = questionary.checkbox(
            "Select references to add:",
            choices=reference_choices
        ).ask()
        
        # Match chosen text back to original ref objects
        for choice_text in chosen_refs_text:
            slug = choice_text.split(':')[0]
            original_ref = next((ref for ref in suggested_refs if ref['slug'] == slug), None)
            if original_ref:
                reason = questionary.text(
                    f"Refining reason for '{slug}':",
                    default=original_ref['reason']
                ).ask()
                selected_references.append({"slug": slug, "reason": reason})

    return selected_insights, selected_references


def handle_book_chapter(all_sources, existing_slugs):
    """Interactive flow for adding a new book chapter."""
    books = defaultdict(lambda: {"author": "", "total_chapters": 0, "slug_base": ""})
    for source in all_sources:
        if source['type'] == 'book_chapter' and 'source' in source and 'title' in source['source']:
            book_title = source['source']['title']
            books[book_title]['author'] = source['source'].get('author', '')
            books[book_title]['total_chapters'] = source.get('book_total_chapters', 0)
            books[book_title]['slug_base'] = re.sub(r'[^a-z0-9]+', '-', book_title.lower()).strip('-')

    book_choices = list(books.keys()) + ["-- Add a New Book --"]
    chosen_book = questionary.select("Which book?", choices=book_choices).ask()

    if chosen_book == "-- Add a New Book --":
        book_title = questionary.text("New book title:").ask()
        author = questionary.text("Author:").ask()
        total_chapters = int(questionary.text("Total chapters in book:").ask())
        slug_base = re.sub(r'[^a-z0-9]+', '-', book_title.lower()).strip('-')
    else:
        book_title = chosen_book
        author = books[book_title]['author']
        total_chapters = books[book_title]['total_chapters']
        slug_base = books[book_title]['slug_base']
        print(f"📘 Selected '{book_title}' by {author} ({total_chapters} chapters).")

    chapter_num_str = questionary.text("Chapter number:").ask()
    chapter_num = int(chapter_num_str)
    chapter_title = questionary.text("Chapter title:").ask()
    
    content = get_long_text_input()
    if not content:
        print("❌ Content cannot be empty. Aborting.")
        return

    insights, references = process_ai_suggestions(content, all_sources)
    
    slug = generate_slug([slug_base, f"ch{chapter_num:02d}"], existing_slugs)
    
    new_source = {
        "slug": slug,
        "title": f"Chapter {chapter_num}: {chapter_title}",
        "type": "book_chapter",
        "source": {
            "author": author,
            "title": book_title,
        },
        "insights": insights,
        "references": references,
        "version": 1,
        "book_total_chapters": total_chapters
    }
    
    confirm_and_save_source(new_source, all_sources)


def handle_generic_source(source_type, all_sources, existing_slugs):
    """Interactive flow for adding non-book sources."""
    print(f"Adding a new {source_type}. Please provide the details.")
    
    title = questionary.text("Title:").ask()
    author = questionary.text("Author (optional):").ask()
    year_str = questionary.text("Year (optional):").ask()
    year = int(year_str) if year_str.isdigit() else None

    slug_parts = [source_type]
    source_details = {"author": author, "year": year}

    if source_type == 'magazine_article':
        magazine_title = questionary.text("Magazine Title:").ask()
        slug_parts.extend([magazine_title, title, str(year) if year else None])
        source_details["title"] = magazine_title
    elif source_type == 'blog_post':
        blog_title = questionary.text("Blog Title:").ask()
        slug_parts.extend([blog_title, title, str(year) if year else None])
        source_details["title"] = blog_title
    elif source_type == 'snippet':
        slug_parts.append(title)
        source_details = {} 
    elif source_type == 'miscellaneous_text_snippet':
        slug_parts.insert(0, 'misc')
        slug_parts.append(title)
        source_details = {}

    content = get_long_text_input()
    if not content:
        print("❌ Content cannot be empty. Aborting.")
        return

    insights, references = process_ai_suggestions(content, all_sources)
    
    slug = generate_slug(slug_parts, existing_slugs)

    new_source = {
        "slug": slug,
        "title": title,
        "type": source_type,
        "insights": insights,
        "references": references,
        "version": 1
    }

    if source_details:
        new_source["source"] = source_details

    confirm_and_save_source(new_source, all_sources)


def main():
    """Main function to run the interactive script."""
    all_sources = load_data()
    if not all_sources:
        print("Starting with an empty dataset.")
    
    existing_slugs = {source['slug'] for source in all_sources}

    source_type = questionary.select(
        "What type of source are you adding?",
        choices=["book_chapter", "magazine_article", "blog_post", "snippet", "miscellaneous_text_snippet", "exit"]
    ).ask()

    if source_type == "exit" or source_type is None:
        print("Exiting.")
        return

    if source_type == "book_chapter":
        handle_book_chapter(all_sources, existing_slugs)
    else:
        handle_generic_source(source_type, all_sources, existing_slugs)


if __name__ == "__main__":
    main()
