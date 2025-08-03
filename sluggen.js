// Slug Generator Logic

const formFields = {
    book_chapter: [
        { id: 'book-title', label: 'Book Title', required: true },
        { id: 'chapter', label: 'Chapter Number', required: true, type: 'number' },
        { id: 'author', label: 'Author (optional)', required: false },
        { id: 'year', label: 'Year (optional)', required: false, type: 'number' }
    ],
    magazine_article: [
        { id: 'magazine-title', label: 'Magazine Title', required: true },
        { id: 'article-title', label: 'Article Title', required: true },
        { id: 'year', label: 'Year (strongly recommended)', required: false, type: 'number' },
        { id: 'issue', label: 'Issue Number (optional)', required: false, type: 'number' }
    ],
    blog_post: [
        { id: 'blog-title', label: 'Blog Title', required: true },
        { id: 'post-title', label: 'Post Title', required: true },
        { id: 'year', label: 'Year (strongly recommended)', required: false, type: 'number' }
    ],
    snippet: [
        { id: 'descriptive-title', label: 'Descriptive Title', required: true }
    ]
};

function renderFormFields(contentType) {
    const formFieldsContainer = document.getElementById('form-fields');
    const fields = formFields[contentType];
    
    formFieldsContainer.innerHTML = '';
    
    fields.forEach(field => {
        const fieldDiv = document.createElement('div');
        fieldDiv.className = 'form-field';
        
        const label = document.createElement('label');
        label.htmlFor = field.id;
        label.textContent = field.label;
        if (field.required) {
            label.textContent += ' *';
        }
        
        const input = document.createElement('input');
        input.type = field.type || 'text';
        input.id = field.id;
        input.required = field.required;
        
        fieldDiv.appendChild(label);
        fieldDiv.appendChild(input);
        formFieldsContainer.appendChild(fieldDiv);
    });
}

function normalizeSlug(text) {
    if (!text) return '';
    
    // Convert to lowercase
    let slug = text.toLowerCase();
    
    // Transliterate diacritics (basic implementation)
    const diacritics = {
        'é': 'e', 'è': 'e', 'ê': 'e', 'ë': 'e',
        'à': 'a', 'á': 'a', 'â': 'a', 'ã': 'a', 'ä': 'a',
        'ì': 'i', 'í': 'i', 'î': 'i', 'ï': 'i',
        'ò': 'o', 'ó': 'o', 'ô': 'o', 'õ': 'o', 'ö': 'o',
        'ù': 'u', 'ú': 'u', 'û': 'u', 'ü': 'u',
        'ñ': 'n', 'ç': 'c'
    };
    
    for (const [diacritic, replacement] of Object.entries(diacritics)) {
        slug = slug.replace(new RegExp(diacritic, 'g'), replacement);
    }
    
    // Remove non-ASCII characters
    slug = slug.replace(/[^\x00-\x7F]/g, '');
    
    // Replace non-alphanumeric sequences with single dash
    slug = slug.replace(/[^a-z0-9]+/g, '-');
    
    // Collapse multiple dashes and trim leading/trailing dashes
    slug = slug.replace(/-+/g, '-').replace(/^-|-$/g, '');
    
    // Keep slug concise (≈ 60 chars max)
    if (slug.length > 60) {
        slug = slug.substring(0, 60).replace(/-[^-]*$/, '');
    }
    
    return slug;
}

function validateFields(contentType) {
    const fields = formFields[contentType];
    const errors = [];
    
    fields.forEach(field => {
        if (field.required) {
            const input = document.getElementById(field.id);
            if (!input || !input.value.trim()) {
                errors.push(`${field.label} is required`);
            }
        }
    });
    
    return errors;
}

function updateValidationDisplay(errors) {
    let validationDiv = document.getElementById('validation-errors');
    if (!validationDiv) {
        validationDiv = document.createElement('div');
        validationDiv.id = 'validation-errors';
        validationDiv.className = 'validation-errors';
        document.getElementById('slug-output').insertBefore(validationDiv, document.getElementById('generated-slug'));
    }
    
    if (errors.length > 0) {
        validationDiv.innerHTML = '<p class="error">Please fill in all required fields:</p><ul>' + 
            errors.map(error => `<li>${error}</li>`).join('') + '</ul>';
        validationDiv.style.display = 'block';
    } else {
        validationDiv.style.display = 'none';
    }
}

function generateSlug() {
    const contentType = document.getElementById('content-type').value;
    const fields = formFields[contentType];
    const values = {};
    
    // Collect field values
    fields.forEach(field => {
        const input = document.getElementById(field.id);
        values[field.id] = input ? input.value : '';
    });
    
    // Validate required fields
    const errors = validateFields(contentType);
    updateValidationDisplay(errors);
    
    let slug = '';
    let preview = '';
    
    switch (contentType) {
        case 'book_chapter':
            const bookTitle = normalizeSlug(values['book-title']);
            const chapter = values['chapter'];
            const chapterPadded = chapter ? chapter.padStart(2, '0') : '';
            slug = `${bookTitle}-ch${chapterPadded}`;
            preview = `Format: {book-title}-ch{chapter}`;
            break;
            
        case 'magazine_article':
            const magazineTitle = normalizeSlug(values['magazine-title']);
            const articleTitle = normalizeSlug(values['article-title']);
            const year = values['year'];
            slug = `magazine-${magazineTitle}-${articleTitle}`;
            if (year) slug += `-${year}`;
            preview = `Format: magazine-{magazine-title}-{article-title}-{year}`;
            break;
            
        case 'blog_post':
            const blogTitle = normalizeSlug(values['blog-title']);
            const postTitle = normalizeSlug(values['post-title']);
            const blogYear = values['year'];
            slug = `blog-${blogTitle}-${postTitle}`;
            if (blogYear) slug += `-${blogYear}`;
            preview = `Format: blog-{blog-title}-{post-title}-{year}`;
            break;
            
        case 'snippet':
            const descriptiveTitle = normalizeSlug(values['descriptive-title']);
            slug = `snippet-${descriptiveTitle}`;
            preview = `Format: snippet-{descriptive-title}`;
            break;
    }
    
    document.getElementById('generated-slug').value = slug;
    
    // Update preview
    let previewDiv = document.getElementById('slug-preview');
    if (!previewDiv) {
        previewDiv = document.createElement('div');
        previewDiv.id = 'slug-preview';
        previewDiv.className = 'slug-preview';
        document.getElementById('slug-output').insertBefore(previewDiv, document.getElementById('generated-slug'));
    }
    previewDiv.textContent = preview;
}

function copySlug() {
    const slugInput = document.getElementById('generated-slug');
    const errors = validateFields(document.getElementById('content-type').value);
    
    if (errors.length > 0) {
        alert('Please fill in all required fields before copying the slug.');
        return;
    }
    
    slugInput.select();
    document.execCommand('copy');
    
    // Visual feedback
    const copyButton = document.getElementById('copy-slug');
    const originalText = copyButton.textContent;
    copyButton.textContent = 'Copied!';
    setTimeout(() => {
        copyButton.textContent = originalText;
    }, 1000);
}

// Event listeners
document.addEventListener('DOMContentLoaded', function() {
    // Initial form fields
    renderFormFields('book_chapter');
    
    // Content type change
    document.getElementById('content-type').addEventListener('change', function() {
        renderFormFields(this.value);
        generateSlug();
    });
    
    // Input changes
    document.addEventListener('input', function(e) {
        if (e.target.tagName === 'INPUT') {
            generateSlug();
        }
    });
    
    // Copy button
    document.getElementById('copy-slug').addEventListener('click', copySlug);
}); 