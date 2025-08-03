import json
import sys
from collections import defaultdict
from jsonschema import validate, Draft202012Validator
from jsonschema.exceptions import ValidationError

# Load schema and data
with open("schema.json", "r") as f:
    schema = json.load(f)

with open("textSources.json", "r") as f:
    data = json.load(f)

# Validate each item against the schema
print("Validating entries against JSON schema...")
validator = Draft202012Validator(schema)
errors = sorted(validator.iter_errors(data), key=lambda e: e.path)

if errors:
    print("\nSchema validation errors:")
    for err in errors:
        path = ".".join([str(p) for p in err.path])
        print(f"- {path}: {err.message}")
    sys.exit(1)
else:
    print("✔ All entries conform to the JSON schema.")

# Check book_total_chapters consistency
print("\nChecking book chapter consistency...")
book_chapter_counts = defaultdict(set)
for entry in data:
    if entry.get("type") == "book_chapter":
        book_id = entry.get("source", {}).get("title")
        chapter_count = entry.get("book_total_chapters")
        if book_id and chapter_count:
            book_chapter_counts[book_id].add(chapter_count)

conflicts = {book: counts for book, counts in book_chapter_counts.items() if len(counts) > 1}
if conflicts:
    print("\nInconsistent chapter count(s) found:")
    for book, counts in conflicts.items():
        print(f"- '{book}' has conflicting chapter counts: {sorted(counts)}")
    sys.exit(2)
else:
    print("✔ All book chapters use consistent 'book_total_chapters' values.")

# Check for bidirectional reference integrity
print("\nChecking for bidirectional reference integrity...")
all_slugs = {entry['slug'] for entry in data}
ref_errors = []

for entry in data:
    slug = entry['slug']
    # Check forward references
    for ref in entry.get("references", []):
        target_slug = ref['slug']
        if target_slug not in all_slugs:
            ref_errors.append(f"- In '{slug}', reference to non-existent slug '{target_slug}' found.")
            continue

        # Find the target entry and check for a back-reference
        target_entry = next((e for e in data if e['slug'] == target_slug), None)
        if target_entry:
            back_refs = {r['slug'] for r in target_entry.get("references", [])}
            if slug not in back_refs:
                ref_errors.append(f"- Missing back-reference: '{slug}' links to '{target_slug}', but not vice-versa.")

if ref_errors:
    print("\nReference integrity errors found:")
    for error in ref_errors:
        print(error)
    sys.exit(3)
else:
    print("✔ All references are valid and bidirectional.")

print("\n✅ Validation successful.")
