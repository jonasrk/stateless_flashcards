window.addEventListener('DOMContentLoaded', async () => {
    try {
        const response = await fetch('./textSources.json');
        window.sources = await response.json();
        console.log(`Loaded ${window.sources.length} sources`);

        // Initialize session state per slug
        window.sessionState = {}; // { slug: { correct, total } }
        window.currentQueueIndex = 0;

        // Function to get ordered queue based on spaced repetition
        function getQueue() {
            return window.sources.slice().sort((a, b) => {
                const aState = window.sessionState[a.slug] || { correct: 0, total: 0 };
                const bState = window.sessionState[b.slug] || { correct: 0, total: 0 };

                // First sort by fewest correct
                if (aState.correct !== bState.correct) {
                    return aState.correct - bState.correct;
                }

                // Then by fewest total
                return aState.total - bState.total;
            });
        }

        // Initialize queue and current source
        window.queue = getQueue();
        window.currentSource = window.queue[window.currentQueueIndex];

        // Initialize session state for current source
        if (!window.sessionState[window.currentSource.slug]) {
            window.sessionState[window.currentSource.slug] = { correct: 0, total: 0 };
        }

        // Inject source-title paragraph into #app
        const app = document.getElementById('app');
        const sourceTitle = document.createElement('p');
        sourceTitle.id = 'source-title';
        sourceTitle.textContent = window.currentSource.title;
        app.appendChild(sourceTitle);

        // Create study counter display
        const studyCounter = document.createElement('div');
        studyCounter.id = 'study-counter';
        studyCounter.className = 'study-counter';
        app.appendChild(studyCounter);

        // Create flashcard container
        const card = document.createElement('div');
        card.id = 'card';

        // Prompt shows metadata instead of just title
        const prompt = document.createElement('div');
        prompt.id = 'prompt';
        prompt.className = 'hidden';

        const showButton = document.createElement('button');
        showButton.id = 'show';
        showButton.textContent = 'Show Answer';

        // Answer shows all insights and references
        const answer = document.createElement('div');
        answer.id = 'answer';
        answer.className = 'hidden';

        // Build answer content
        const answerContent = document.createElement('div');
        answer.appendChild(answerContent);
        
        // Grading buttons
        const btnYes = document.createElement('button');
        btnYes.id = 'btnYes';
        btnYes.textContent = 'Correct';
        btnYes.className = 'hidden';

        const btnNo = document.createElement('button');
        btnNo.id = 'btnNo';
        btnNo.textContent = 'Incorrect';
        btnNo.className = 'hidden';

        card.appendChild(prompt);
        card.appendChild(showButton);
        card.appendChild(answer);
        card.appendChild(btnYes);
        card.appendChild(btnNo);
        app.appendChild(card);

        // Function to render metadata for a given source
        function renderMetadata(source, container) {
            container.innerHTML = '';

            // --- Static Fields ---
            const title = document.createElement('h2');
            title.textContent = source.title;
            container.appendChild(title);

            // --- Dynamic Fields ---
            const handledKeys = ['title', 'insights', 'references', 'source'];

            // 1. Handle all top-level properties
            Object.keys(source).forEach(key => {
                if (handledKeys.includes(key)) {
                    return;
                }

                const value = source[key];
                // Check for non-empty values
                if (value !== undefined && value !== null && value !== '') {
                    const p = document.createElement('p');
                    // Format key for display (e.g., 'book_total_chapters' -> 'Book Total Chapters')
                    const keyName = key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
                    p.innerHTML = `<strong>${keyName}:</strong> ${value}`;
                    container.appendChild(p);
                }
            });

            // 2. Handle nested source object properties
            if (source.source && Object.keys(source.source).length > 0) {
                const sourceInfo = document.createElement('div');
                sourceInfo.className = 'source-info';

                const sourceHeader = document.createElement('h3');
                sourceHeader.textContent = 'Source Details';
                sourceInfo.appendChild(sourceHeader);

                Object.keys(source.source).forEach(key => {
                    const value = source.source[key];
                    if (value !== undefined && value !== null && value !== '') {
                        const p = document.createElement('p');
                        const keyName = key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
                        p.innerHTML = `<strong>${keyName}:</strong> ${value}`;
                        sourceInfo.appendChild(p);
                    }
                });
                container.appendChild(sourceInfo);
            }
        }

        // Function to update study counter display
        function updateStudyCounter(slug) {
            const state = window.sessionState[slug] || { correct: 0, total: 0 };
            studyCounter.innerHTML = `
                <div class="counter-info">
                    <span class="counter-label">Study Progress:</span>
                    <span class="counter-value">${state.correct}/${state.total}</span>
                    <span class="counter-percentage">(${state.total > 0 ? Math.round((state.correct / state.total) * 100) : 0}%)</span>
                </div>
            `;
        }

        // Function to jump to a specific source by slug
        function jumpToSource(targetSlug) {
            // Find source in the main queue
            const sourceIndex = window.queue.findIndex(s => s.slug === targetSlug);
            let source;
            
            if (sourceIndex !== -1) {
                window.currentQueueIndex = sourceIndex;
                window.currentSource = window.queue[sourceIndex];
                source = window.currentSource;
            } else {
                // Find source in all sources and add to queue
                source = window.sources.find(s => s.slug === targetSlug);
                if (source) {
                    window.queue.unshift(source);
                    window.currentQueueIndex = 0;
                    window.currentSource = source;
                } else {
                    console.error('Source not found:', targetSlug);
                    return;
                }
            }

            // Initialize session state for the selected source if not exists
            if (!window.sessionState[source.slug]) {
                window.sessionState[source.slug] = { correct: 0, total: 0 };
            }
            
            // Update display
            sourceTitle.textContent = source.title;
            renderMetadata(source, prompt);
            updateStudyCounter(source.slug);

            // Re-render answer content
            renderAnswer(source, answerContent);

            // Reset hidden states
            prompt.classList.add('hidden');
            answer.classList.add('hidden');
            btnYes.classList.add('hidden');
            btnNo.classList.add('hidden');
            showButton.classList.remove('hidden');
        }

        // Show Answer click handler
        showButton.addEventListener('click', () => {
            answer.classList.remove('hidden');
            showButton.classList.add('hidden');
            btnYes.classList.remove('hidden');
            btnNo.classList.remove('hidden');
        });

        // Grading button handlers
        btnYes.addEventListener('click', () => {
            window.sessionState[window.currentSource.slug].correct++;
            window.sessionState[window.currentSource.slug].total++;
            console.log('Session state:', window.sessionState);
            nextSource();
        });

        btnNo.addEventListener('click', () => {
            window.sessionState[window.currentSource.slug].total++;
            console.log('Session state:', window.sessionState);
            nextSource();
        });

        // Function to render the answer content for a given source
        function renderAnswer(source, container) {
            container.innerHTML = '';

            // Add insights section
            if (source.insights && source.insights.length > 0) {
                const insightsTitle = document.createElement('h3');
                insightsTitle.textContent = 'Key Insights:';
                container.appendChild(insightsTitle);

                const insightsList = document.createElement('ul');
                source.insights.forEach(insight => {
                    const li = document.createElement('li');
                    li.textContent = insight;
                    insightsList.appendChild(li);
                });
                container.appendChild(insightsList);
            }

            // Add references section if any
            if (source.references && source.references.length > 0) {
                const refsTitle = document.createElement('h3');
                refsTitle.textContent = 'Related Sources:';
                container.appendChild(refsTitle);

                const refsList = document.createElement('ul');
                source.references.forEach(ref => {
                    const li = document.createElement('li');
                    
                    // Create clickable reference
                    const refLink = document.createElement('a');
                    refLink.href = '#';
                    refLink.textContent = ref.slug;
                    refLink.className = 'reference-link';
                    refLink.addEventListener('click', (e) => {
                        e.preventDefault();
                        jumpToSource(ref.slug);
                    });
                    
                    li.appendChild(refLink);
                    li.appendChild(document.createTextNode(`: ${ref.reason}`));
                    refsList.appendChild(li);
                });
                container.appendChild(refsList);
            }
        }

        // Function to update the entire card display
        function updateCard(source) {
            // Update title, metadata, and study counter
            sourceTitle.textContent = source.title;
            renderMetadata(source, prompt);
            updateStudyCounter(source.slug);
            renderAnswer(source, answerContent);

            // Control visibility
            prompt.classList.remove('hidden');
            answer.classList.add('hidden');
            showButton.classList.remove('hidden');
            btnYes.classList.add('hidden');
            btnNo.classList.add('hidden');
        }
        
        // Initial render
        updateCard(window.currentSource);

        // Function to move to next source
        function nextSource() {
            // Move to next source in the queue
            window.currentQueueIndex++;

            // If we've finished a round, re-sort the queue and start from the beginning
            if (window.currentQueueIndex >= window.queue.length) {
                window.queue = getQueue();
                window.currentQueueIndex = 0;
            }

            window.currentSource = window.queue[window.currentQueueIndex];

            // Initialize session state for new source
            if (!window.sessionState[window.currentSource.slug]) {
                window.sessionState[window.currentSource.slug] = { correct: 0, total: 0 };
            }

            // Update display
            updateCard(window.currentSource);
        }
        
        // Tools Modal Functionality
        const toolsLink = document.getElementById('tools-link');
        const toolsModal = document.getElementById('tools-modal');
        const closeModal = document.getElementById('close-modal');
        const exportTextarea = document.getElementById('export');
        const copyExport = document.getElementById('copy-export');
        const importTextarea = document.getElementById('import');
        const loadImport = document.getElementById('load-import');
        
        // Source Browser Modal Functionality
        const sourceBrowserLink = document.getElementById('source-browser-link');
        const sourceBrowserModal = document.getElementById('source-browser-modal');
        const closeSourceBrowser = document.getElementById('close-source-browser');
        const sourceList = document.getElementById('source-list');

        // Function to populate source browser
        function populateSourceBrowser() {
            sourceList.innerHTML = '';

            // Group chapters by book to compute progress
            const bookProgress = {};

            // First pass: identify books and their total chapters
            window.sources.forEach(source => {
                if (source.type === 'book_chapter' && source.source && source.source.title && source.book_total_chapters) {
                    const bookKey = source.source.title;
                    if (!bookProgress[bookKey]) {
                        bookProgress[bookKey] = {
                            totalChapters: source.book_total_chapters,
                            addedChapters: 0
                        };
                    }
                }
            });

            // Second pass: count chapters added to database for each book
            window.sources.forEach(source => {
                if (source.type === 'book_chapter' && source.source && source.source.title) {
                    const bookKey = source.source.title;
                    if (bookProgress[bookKey]) {
                        // Count this chapter as added to the database
                        bookProgress[bookKey].addedChapters++;
                    }
                }
            });

            window.sources.forEach(source => {
                const sourceButton = document.createElement('button');
                let buttonText = `${source.title} (${source.type})`;

                // Add progress for book chapters
                if (source.type === 'book_chapter' && source.source && source.source.title && source.book_total_chapters) {
                    const bookKey = source.source.title;
                    const progress = bookProgress[bookKey];
                    if (progress) {
                        const percentage = Math.round((progress.addedChapters / progress.totalChapters) * 100);
                        buttonText += ` - ${progress.addedChapters} / ${progress.totalChapters} (${percentage}%)`;
                    }
                }

                sourceButton.textContent = buttonText;
                sourceButton.setAttribute('data-slug', source.slug);
                sourceButton.className = 'source-item';

                sourceButton.addEventListener('click', () => {
                    console.log(`--- Source Browser: Click event for slug: ${source.slug} ---`);
                    console.log('Source object from closure:', source);

                    // Jump to selected source
                    console.log('Calling jumpToSource with slug:', source.slug);
                    jumpToSource(source.slug);
                    console.log('Returned from jumpToSource.');

                    sourceBrowserModal.classList.add('hidden');
                    console.log('Source browser modal hidden.');
                    console.log('--- Click event processing complete ---');
                });

                sourceList.appendChild(sourceButton);
            });
        }

        // Show source browser
        sourceBrowserLink.addEventListener('click', () => {
            populateSourceBrowser();
            sourceBrowserModal.classList.remove('hidden');
        });

        // Close source browser
        closeSourceBrowser.addEventListener('click', () => {
            sourceBrowserModal.classList.add('hidden');
        });

        // Function to generate export string
        function generateExportString() {
            const entries = [];
            for (const [slug, state] of Object.entries(window.sessionState)) {
                if (state.total > 0) { // Only include sources that have been reviewed
                    entries.push(`${slug}:${state.correct}/${state.total}`);
                }
            }
            return entries.join(';');
        }

        // Show modal
        toolsLink.addEventListener('click', (e) => {
            e.preventDefault();
            exportTextarea.value = generateExportString();
            toolsModal.classList.remove('hidden');
        });

        // Close modal
        closeModal.addEventListener('click', () => {
            toolsModal.classList.add('hidden');
        });

        // Copy export string
        copyExport.addEventListener('click', () => {
            exportTextarea.select();
            document.execCommand('copy');
        });

        // Function to parse import string
        function parseImportString(importString) {
            const newState = {};
            const entries = importString.split(';');

            for (const entry of entries) {
                const [slug, counts] = entry.split(':');
                if (slug && counts) {
                    const [correct, total] = counts.split('/').map(Number);
                    if (!isNaN(correct) && !isNaN(total) && total >= correct && correct >= 0) {
                        newState[slug] = { correct, total };
                    }
                }
            }

            return newState;
        }

        // Load import string
        loadImport.addEventListener('click', () => {
            const importString = importTextarea.value.trim();
            if (importString) {
                const importedState = parseImportString(importString);

                // Merge imported state into session state (overwrite counts)
                Object.assign(window.sessionState, importedState);

                // Re-sort queue based on new state and reset to the beginning
                window.queue = getQueue();
                window.currentQueueIndex = 0;
                window.currentSource = window.queue[window.currentQueueIndex];
                
                // Initialize state for the potentially new source at the top of the queue
                if (!window.sessionState[window.currentSource.slug]) {
                    window.sessionState[window.currentSource.slug] = { correct: 0, total: 0 };
                }

                // Update display
                sourceTitle.textContent = window.currentSource.title;
                renderMetadata(window.currentSource, prompt);
                updateStudyCounter(window.currentSource.slug);
                
                renderAnswer(window.currentSource, answerContent);

                // Reset hidden states
                prompt.classList.add('hidden');
                answer.classList.add('hidden');
                btnYes.classList.add('hidden');
                btnNo.classList.add('hidden');
                showButton.classList.remove('hidden');

                console.log('Imported state:', importedState);
                console.log('Updated session state:', window.sessionState);

                // Clear import textarea
                importTextarea.value = '';
            }
        });

    } catch (error) {
        console.error('Failed to load textSources.json:', error);
    }
});