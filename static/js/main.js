document.addEventListener('DOMContentLoaded', () => {
    // DOM Elements
    const refreshBtn = document.getElementById('refresh-btn');
    const spinner = document.getElementById('spinner');
    const searchInput = document.getElementById('search-input');
    const timelineList = document.getElementById('timeline-list');
    const statusContainer = document.getElementById('status-container');
    const statusCard = document.getElementById('status-card');
    const statusIcon = document.getElementById('status-icon');
    const statusText = document.getElementById('status-text');
    
    // Filter Buttons
    const filterButtons = document.querySelectorAll('.filter-btn');
    
    // Tweet Drawer Elements
    const tweetDrawer = document.getElementById('tweet-drawer');
    const closeDrawerBtn = document.getElementById('close-drawer');
    const previewTypeBadge = document.getElementById('preview-type-badge');
    const previewContentText = document.getElementById('preview-content-text');
    const customTweetPrefix = document.getElementById('custom-tweet-prefix');
    const finalTweetText = document.getElementById('final-tweet-text');
    const charCounter = document.getElementById('char-counter');
    const tweetSubmitBtn = document.getElementById('tweet-submit-btn');

    // App State
    let releasesData = [];
    let currentFilter = 'all';
    let currentSearchQuery = '';
    let selectedUpdate = null;

    // Initialize Page
    fetchReleases();

    // Event Listeners
    refreshBtn.addEventListener('click', fetchReleases);
    
    searchInput.addEventListener('input', (e) => {
        currentSearchQuery = e.target.value.toLowerCase().strip();
        renderTimeline();
    });

    filterButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            filterButtons.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            currentFilter = btn.dataset.type;
            renderTimeline();
        });
    });

    closeDrawerBtn.addEventListener('click', () => {
        tweetDrawer.classList.remove('open');
        selectedUpdate = null;
        // Reset inputs
        customTweetPrefix.value = '';
        updateTweetPreview();
        // Reset card selection styling
        document.querySelectorAll('.tweet-action-btn').forEach(b => b.classList.remove('selected'));
    });

    customTweetPrefix.addEventListener('input', updateTweetPreview);

    tweetSubmitBtn.addEventListener('click', () => {
        if (!selectedUpdate) return;
        const text = finalTweetText.innerText;
        const twitterUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
        window.open(twitterUrl, '_blank');
    });

    // Helper functions
    // String strip polyfill
    String.prototype.strip = function() {
        return this.replace(/^\s+|\s+$/g, '');
    };

    function showStatus(message, type = 'info') {
        statusContainer.classList.remove('hidden');
        statusCard.className = `status-card ${type}`;
        statusText.innerText = message;
        
        statusIcon.className = 'fa-solid';
        if (type === 'info') {
            statusIcon.classList.add('fa-circle-info', 'fa-spin');
        } else if (type === 'error') {
            statusIcon.classList.add('fa-circle-xmark');
        } else if (type === 'success') {
            statusIcon.classList.add('fa-circle-check');
            // Hide success message after 3 seconds
            setTimeout(() => {
                statusContainer.classList.add('hidden');
            }, 3000);
        }
    }

    function hideStatus() {
        statusContainer.classList.add('hidden');
    }

    async function fetchReleases() {
        showStatus('Fetching BigQuery release notes...', 'info');
        spinner.classList.add('rotating');
        refreshBtn.disabled = true;

        try {
            const response = await fetch('/api/releases');
            const data = await response.json();
            
            if (!response.ok) {
                throw new Error(data.error || 'Failed to fetch release notes.');
            }
            
            releasesData = data.releases || [];
            showStatus(`Successfully loaded ${releasesData.length} updates!`, 'success');
            renderTimeline();
        } catch (error) {
            console.error('Error fetching releases:', error);
            showStatus(error.message || 'An error occurred while fetching releases.', 'error');
            timelineList.innerHTML = `
                <div class="empty-state">
                    <i class="fa-solid fa-triangle-exclamation"></i>
                    <h3>Failed to Load Data</h3>
                    <p>${error.message || 'Please verify your internet connection and try again.'}</p>
                </div>
            `;
        } finally {
            spinner.classList.remove('rotating');
            refreshBtn.disabled = false;
        }
    }

    function getIconForType(type) {
        switch(type.toLowerCase()) {
            case 'feature': return 'fa-circle-plus';
            case 'issue': return 'fa-bug-slash';
            case 'change': return 'fa-circle-notch';
            case 'announcement': return 'fa-bullhorn';
            case 'breaking': return 'fa-triangle-exclamation';
            default: return 'fa-circle-info';
        }
    }

    function renderTimeline() {
        // Filter and Search the data
        const filtered = releasesData.filter(item => {
            const matchesFilter = (currentFilter === 'all' || item.type.toLowerCase() === currentFilter);
            const matchesSearch = (
                item.date.toLowerCase().includes(currentSearchQuery) ||
                item.type.toLowerCase().includes(currentSearchQuery) ||
                item.content_text.toLowerCase().includes(currentSearchQuery)
            );
            return matchesFilter && matchesSearch;
        });

        if (filtered.length === 0) {
            timelineList.innerHTML = `
                <div class="empty-state">
                    <i class="fa-solid fa-magnifying-glass"></i>
                    <h3>No Updates Found</h3>
                    <p>Try adjusting your filters or search query to find matches.</p>
                </div>
            `;
            return;
        }

        // Group by Date
        const grouped = {};
        filtered.forEach(item => {
            if (!grouped[item.date]) {
                grouped[item.date] = [];
            }
            grouped[item.date].push(item);
        });

        // Generate HTML
        let html = '';
        Object.keys(grouped).forEach(date => {
            const updates = grouped[date];
            
            html += `
                <div class="timeline-group">
                    <div class="timeline-header">
                        <div class="timeline-badge">
                            <i class="fa-solid fa-calendar-day"></i>
                        </div>
                        <div class="timeline-date">${date}</div>
                    </div>
                    <div class="update-list">
            `;

            updates.forEach(update => {
                const isSelected = selectedUpdate && selectedUpdate.id === update.id;
                const typeClass = update.type.toLowerCase();
                const typeIcon = getIconForType(update.type);
                
                html += `
                    <div class="update-card ${typeClass}" id="card-${update.id}">
                        <div class="card-indicator"></div>
                        <div class="card-header">
                            <span class="type-badge">
                                <i class="fa-solid ${typeIcon} style="margin-right: 4px;"></i> ${update.type}
                            </span>
                            <div class="card-meta" style="font-size: 0.8rem; color: var(--text-muted);">
                                <i class="fa-solid fa-tag"></i> BigQuery
                            </div>
                        </div>
                        <div class="card-body">
                            ${update.content_html}
                        </div>
                        <div class="card-actions">
                            <button class="tweet-action-btn ${isSelected ? 'selected' : ''}" 
                                    data-id="${update.id}"
                                    title="Compose a tweet about this update">
                                <i class="fa-brands fa-x-twitter"></i> 
                                ${isSelected ? 'Selected' : 'Select to Tweet'}
                            </button>
                        </div>
                    </div>
                `;
            });

            html += `
                    </div>
                </div>
            `;
        });

        timelineList.innerHTML = html;

        // Attach event listeners to card buttons
        document.querySelectorAll('.tweet-action-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const id = btn.dataset.id;
                const update = releasesData.find(item => item.id === id);
                if (update) {
                    selectUpdateForTweet(update, btn);
                }
            });
        });
    }

    function selectUpdateForTweet(update, btnElement) {
        // Toggle if clicked again
        if (selectedUpdate && selectedUpdate.id === update.id) {
            tweetDrawer.classList.remove('open');
            selectedUpdate = null;
            btnElement.classList.remove('selected');
            customTweetPrefix.value = '';
            updateTweetPreview();
            return;
        }

        // Highlight selected button, reset others
        document.querySelectorAll('.tweet-action-btn').forEach(btn => btn.classList.remove('selected'));
        btnElement.classList.add('selected');

        selectedUpdate = update;
        
        // Show drawer
        tweetDrawer.classList.add('open');
        
        // Set preview content
        previewTypeBadge.className = `preview-badge type-${update.type.toLowerCase()}`;
        previewTypeBadge.innerText = update.type;
        previewTypeBadge.style.color = `var(--color-${update.type.toLowerCase()})`;
        previewContentText.innerText = update.content_text;
        
        // Update tweet outputs
        updateTweetPreview();
    }

    function updateTweetPreview() {
        if (!selectedUpdate) {
            finalTweetText.innerText = 'Select an update to start drafting your tweet.';
            charCounter.innerText = '0 / 280';
            charCounter.className = 'char-counter';
            tweetSubmitBtn.disabled = true;
            return;
        }

        const prefix = customTweetPrefix.value.strip();
        const type = selectedUpdate.type;
        
        // Truncate description if text is too long.
        // We have: prefix + newline + "[BigQuery Type] Description" + newline + Link
        // Twitter allows 280 chars. 
        // A link is count as 23 characters on Twitter automatically (t.co shortener).
        // Let's compute text lengths properly.
        const defaultLink = selectedUpdate.link || "https://docs.cloud.google.com/bigquery/docs/release-notes";
        
        // In twitter calculation: link is 23 chars. 
        // We'll show the actual text link in preview but compute character count with 23 for the URL.
        const header = `[BigQuery ${type}]`;
        
        // Assemble final preview text shown to user:
        let description = selectedUpdate.content_text;
        
        // If final tweet is too long, we will truncate the description.
        // Let's calculate budget:
        // 280 - (prefix length + newlines) - (header length + spaces) - 23 (link length)
        const newlineCount = (prefix ? 2 : 0) + 2; // gaps between parts
        const usedByOthers = (prefix ? prefix.length : 0) + newlineCount + header.length + 2 + 23; // +2 for space/newlines
        const descriptionBudget = 280 - usedByOthers;

        if (description.length > descriptionBudget) {
            description = description.slice(0, descriptionBudget - 3) + '...';
        }

        let tweetText = '';
        if (prefix) {
            tweetText += `${prefix}\n\n`;
        }
        tweetText += `${header} ${description}\n\n${defaultLink}`;

        finalTweetText.innerText = tweetText;

        // Calculate actual character count for validation (treating URL as 23 chars)
        const cleanDescription = description;
        const actualLength = (prefix ? prefix.length : 0) + (prefix ? 2 : 0) + header.length + 1 + cleanDescription.length + 2 + 23;
        
        charCounter.innerText = `${actualLength} / 280`;

        // Style counter based on limit
        charCounter.className = 'char-counter';
        if (actualLength > 280) {
            charCounter.classList.add('danger');
            tweetSubmitBtn.disabled = true;
        } else if (actualLength > 250) {
            charCounter.classList.add('warning');
            tweetSubmitBtn.disabled = false;
        } else {
            tweetSubmitBtn.disabled = false;
        }
    }
});
