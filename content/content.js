// Reddit AI Assistant Pro - Content Script
// Enhanced with in-page features

class RedditExtractor {
  constructor() {
    this.isNewReddit = window.location.hostname === 'www.reddit.com';
    this.isOldReddit = window.location.hostname === 'old.reddit.com';
    this.apiKey = null;
    this.userLabels = {};
    this.emotionColors = {
      positive: '#10b981',
      negative: '#ef4444',
      neutral: '#f59e0b',
      angry: '#dc2626',
      sad: '#6366f1',
      excited: '#8b5cf6'
    };
    this.readingProgressEnabled = false;
    this.tldrHoverEnabled = false;
    this.anonymousMode = false;
  }

  // Main method to get all page data
  getPageData() {
    try {
      const data = {
        title: this.getTitle(),
        content: this.getPostContent(),
        subreddit: this.getSubreddit(),
        score: this.getPostScore(),
        comments: this.getComments(),
        url: window.location.href,
        timestamp: new Date().toISOString()
      };
      return data;
    } catch (error) {
      console.error('Reddit AI: Error extracting page data', error);
      return null;
    }
  }

  // Get post title
  getTitle() {
    let title = document.querySelector('h1[slot="title"]')?.textContent;
    if (title) return title.trim();

    title = document.querySelector('shreddit-post')?.getAttribute('post-title');
    if (title) return title.trim();

    title = document.querySelector('.top-matter .title a.title')?.textContent;
    if (title) return title.trim();

    title = document.querySelector('[data-testid="post-container"] h1')?.textContent;
    if (title) return title.trim();

    title = document.querySelector('div[data-test-id="post-content"] h1')?.textContent;
    if (title) return title.trim();

    return document.title.split(' : ')[0] || 'Unknown Title';
  }

  // Get post content/body
  getPostContent() {
    let content = document.querySelector('shreddit-post div[slot="text-body"]')?.textContent;
    if (content) return content.trim();

    content = document.querySelector('[data-testid="post-container"] [data-click-id="text"]')?.textContent;
    if (content) return content.trim();

    content = document.querySelector('.usertext-body .md')?.textContent;
    if (content) return content.trim();

    content = document.querySelector('[data-testid="outbound-link"]')?.href;
    if (content) return `[Link Post] ${content}`;

    return '';
  }

  // Get subreddit name
  getSubreddit() {
    const match = window.location.pathname.match(/\/r\/([^\/]+)/);
    if (match) return match[1];

    const subredditEl = document.querySelector('a[data-testid="subreddit-name"]');
    if (subredditEl) return subredditEl.textContent.replace('r/', '');

    return 'unknown';
  }

  // Get post score
  getPostScore() {
    let score = document.querySelector('shreddit-post')?.getAttribute('score');
    if (score) return parseInt(score, 10);

    const scoreEl = document.querySelector('[data-testid="post-container"] [id^="vote-arrows"] div');
    if (scoreEl) {
      const text = scoreEl.textContent.trim();
      return this.parseScore(text);
    }

    const oldScoreEl = document.querySelector('.score.unvoted');
    if (oldScoreEl) {
      return this.parseScore(oldScoreEl.textContent);
    }

    return 0;
  }

  parseScore(text) {
    if (!text) return 0;
    text = text.toLowerCase().trim();
    if (text.includes('k')) {
      return Math.round(parseFloat(text) * 1000);
    }
    if (text.includes('m')) {
      return Math.round(parseFloat(text) * 1000000);
    }
    return parseInt(text, 10) || 0;
  }

  // Get all comments with enhanced data
  getComments() {
    const comments = [];

    // Shreddit comments (newest Reddit)
    const shredditComments = document.querySelectorAll('shreddit-comment');
    if (shredditComments.length > 0) {
      shredditComments.forEach((comment, index) => {
        const text = comment.querySelector('div[slot="comment"]')?.textContent?.trim();
        const scoreAttr = comment.getAttribute('score');
        const score = scoreAttr ? parseInt(scoreAttr, 10) : 0;
        const author = comment.getAttribute('author') || 'unknown';
        const depth = parseInt(comment.getAttribute('depth') || '0', 10);

        if (text && text.length > 0) {
          comments.push({ text, score, author, depth, index, element: comment });
        }
      });
      return comments;
    }

    // New Reddit comments
    const newRedditComments = document.querySelectorAll('[data-testid="comment"]');
    if (newRedditComments.length > 0) {
      newRedditComments.forEach((comment, index) => {
        const textEl = comment.querySelector('[data-testid="comment"] > div:last-child');
        const text = textEl?.textContent?.trim();

        const scoreEl = comment.querySelector('[id^="vote-arrows"]');
        const scoreText = scoreEl?.textContent?.trim();
        const score = this.parseScore(scoreText);

        const authorEl = comment.querySelector('a[href^="/user/"]');
        const author = authorEl?.textContent?.trim() || 'unknown';

        if (text && text.length > 0) {
          comments.push({ text, score, author, depth: 0, index, element: comment });
        }
      });
      return comments;
    }

    // Old Reddit comments
    const oldRedditComments = document.querySelectorAll('.comment .entry');
    oldRedditComments.forEach((comment, index) => {
      const textEl = comment.querySelector('.usertext-body .md');
      const text = textEl?.textContent?.trim();

      const scoreEl = comment.querySelector('.score.unvoted');
      const score = this.parseScore(scoreEl?.textContent);

      const authorEl = comment.querySelector('.author');
      const author = authorEl?.textContent?.trim() || 'unknown';

      if (text && text.length > 0) {
        comments.push({ text, score, author, depth: 0, index, element: comment });
      }
    });

    return comments;
  }

  // ============ IN-PAGE FEATURES ============

  // Apply smart read mode
  applySmartRead(data) {
    if (!data) return;

    const comments = this.getComments();

    // Highlight important comments
    if (data.important) {
      data.important.forEach(item => {
        const comment = comments[item.index];
        if (comment && comment.element) {
          comment.element.classList.add('reddit-ai-important');
          this.addTooltip(comment.element, `Important: ${item.reason}`);
        }
      });
    }

    // Collapse low quality comments
    if (data.lowQuality) {
      data.lowQuality.forEach(item => {
        const comment = comments[item.index];
        if (comment && comment.element) {
          comment.element.classList.add('reddit-ai-low-quality');
          this.collapseComment(comment.element, item.reason);
        }
      });
    }

    // Highlight key sentences in the page
    if (data.highlights) {
      data.highlights.forEach(sentence => {
        this.highlightText(sentence);
      });
    }
  }

  // Apply emotion highlighting
  applyEmotionHighlight(data) {
    if (!data || !data.emotions) return;

    const comments = this.getComments();

    data.emotions.forEach(item => {
      const comment = comments[item.index];
      if (comment && comment.element) {
        const color = this.emotionColors[item.emotion] || this.emotionColors.neutral;
        comment.element.style.borderLeft = `4px solid ${color}`;
        comment.element.style.paddingLeft = '8px';
        comment.element.classList.add(`reddit-ai-emotion-${item.emotion}`);

        // Add emotion badge
        const badge = document.createElement('span');
        badge.className = 'reddit-ai-emotion-badge';
        badge.textContent = `${item.emotion} (${item.intensity}%)`;
        badge.style.cssText = `
          background: ${color};
          color: white;
          padding: 2px 6px;
          border-radius: 4px;
          font-size: 10px;
          margin-left: 8px;
        `;

        const authorEl = comment.element.querySelector('a[href^="/user/"], .author');
        if (authorEl) {
          authorEl.parentNode.insertBefore(badge, authorEl.nextSibling);
        }
      }
    });
  }

  // Show reading progress bar
  showReadingProgress(data) {
    if (this.readingProgressEnabled) return;
    this.readingProgressEnabled = true;

    // Create progress container
    const progressContainer = document.createElement('div');
    progressContainer.id = 'reddit-ai-progress';
    progressContainer.innerHTML = `
      <div class="progress-bar">
        <div class="progress-fill"></div>
      </div>
      <div class="progress-info">
        <span class="progress-percent">0%</span>
        <span class="progress-time">~${data.estimatedTime} min read</span>
      </div>
    `;
    progressContainer.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      z-index: 10000;
      background: rgba(0, 0, 0, 0.9);
      padding: 8px 16px;
      display: flex;
      align-items: center;
      gap: 16px;
    `;

    const style = document.createElement('style');
    style.textContent = `
      #reddit-ai-progress .progress-bar {
        flex: 1;
        height: 6px;
        background: #333;
        border-radius: 3px;
        overflow: hidden;
      }
      #reddit-ai-progress .progress-fill {
        height: 100%;
        background: linear-gradient(90deg, #667eea, #764ba2);
        width: 0%;
        transition: width 0.3s;
      }
      #reddit-ai-progress .progress-info {
        color: white;
        font-size: 12px;
        display: flex;
        gap: 16px;
      }
    `;

    document.head.appendChild(style);
    document.body.appendChild(progressContainer);

    // Update progress on scroll
    const updateProgress = () => {
      const scrollHeight = document.documentElement.scrollHeight - window.innerHeight;
      const scrolled = window.scrollY;
      const percent = Math.min(100, Math.round((scrolled / scrollHeight) * 100));

      progressContainer.querySelector('.progress-fill').style.width = `${percent}%`;
      progressContainer.querySelector('.progress-percent').textContent = `${percent}%`;
    };

    window.addEventListener('scroll', updateProgress);
    updateProgress();
  }

  // Enable TL;DR hover cards
  enableTldrHover(apiKey) {
    if (this.tldrHoverEnabled) return;
    this.tldrHoverEnabled = true;
    this.apiKey = apiKey;

    const comments = document.querySelectorAll('shreddit-comment, [data-testid="comment"], .comment .entry');

    comments.forEach(comment => {
      const textEl = comment.querySelector('div[slot="comment"], [data-testid="comment"] > div:last-child, .usertext-body .md');
      if (!textEl) return;

      const text = textEl.textContent?.trim();
      if (!text || text.length < 200) return; // Only for long comments

      comment.addEventListener('mouseenter', async (e) => {
        if (comment.querySelector('.reddit-ai-tldr-card')) return;

        const card = document.createElement('div');
        card.className = 'reddit-ai-tldr-card';
        card.innerHTML = '<p>Summarizing...</p>';
        card.style.cssText = `
          position: absolute;
          background: #1a1a2e;
          color: white;
          padding: 12px;
          border-radius: 8px;
          max-width: 300px;
          font-size: 13px;
          z-index: 10001;
          box-shadow: 0 4px 12px rgba(0,0,0,0.3);
        `;

        comment.style.position = 'relative';
        comment.appendChild(card);

        try {
          const summary = await this.summarizeText(text);
          card.innerHTML = `<strong>TL;DR:</strong> ${summary}`;
        } catch (e) {
          card.innerHTML = `<p>${text.slice(0, 100)}...</p>`;
        }
      });

      comment.addEventListener('mouseleave', () => {
        const card = comment.querySelector('.reddit-ai-tldr-card');
        if (card) card.remove();
      });
    });
  }

  async summarizeText(text) {
    if (!this.apiKey) return text.slice(0, 100) + '...';

    try {
      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.apiKey}`
        },
        body: JSON.stringify({
          model: 'gpt-3.5-turbo',
          messages: [
            { role: 'system', content: 'Summarize in 1-2 sentences.' },
            { role: 'user', content: text.slice(0, 1000) }
          ],
          max_tokens: 100
        })
      });

      const data = await response.json();
      return data.choices[0].message.content;
    } catch (e) {
      return text.slice(0, 100) + '...';
    }
  }

  // Apply user labels
  applyUserLabels(labels) {
    this.userLabels = labels;

    Object.entries(labels).forEach(([username, data]) => {
      const userLinks = document.querySelectorAll(`a[href*="/user/${username}"], a[href*="/u/${username}"]`);

      userLinks.forEach(link => {
        if (link.querySelector('.reddit-ai-user-label')) return;

        const label = document.createElement('span');
        label.className = 'reddit-ai-user-label';
        label.textContent = data.label;
        label.style.cssText = `
          background: ${this.getLabelColor(data.color)};
          color: white;
          padding: 1px 6px;
          border-radius: 3px;
          font-size: 10px;
          margin-left: 4px;
        `;
        link.appendChild(label);
      });
    });
  }

  getLabelColor(color) {
    const colors = {
      blue: '#3b82f6',
      green: '#10b981',
      red: '#ef4444',
      yellow: '#f59e0b',
      purple: '#8b5cf6'
    };
    return colors[color] || colors.blue;
  }

  // Toggle anonymous mode
  setAnonymousMode(enabled) {
    this.anonymousMode = enabled;

    if (enabled) {
      // Hide username
      const userMenu = document.querySelector('[id^="USER_DROPDOWN"]');
      if (userMenu) userMenu.style.visibility = 'hidden';

      // Hide karma
      const karma = document.querySelectorAll('[class*="karma"]');
      karma.forEach(el => el.style.visibility = 'hidden');

      // Add indicator
      const indicator = document.createElement('div');
      indicator.id = 'reddit-ai-anon-indicator';
      indicator.textContent = 'Anonymous Mode Active';
      indicator.style.cssText = `
        position: fixed;
        bottom: 16px;
        right: 16px;
        background: #333;
        color: white;
        padding: 8px 16px;
        border-radius: 8px;
        font-size: 12px;
        z-index: 10000;
      `;
      document.body.appendChild(indicator);
    } else {
      // Restore visibility
      const userMenu = document.querySelector('[id^="USER_DROPDOWN"]');
      if (userMenu) userMenu.style.visibility = 'visible';

      const karma = document.querySelectorAll('[class*="karma"]');
      karma.forEach(el => el.style.visibility = 'visible');

      // Remove indicator
      const indicator = document.getElementById('reddit-ai-anon-indicator');
      if (indicator) indicator.remove();
    }
  }

  // Helper methods
  addTooltip(element, text) {
    element.title = text;
  }

  collapseComment(element, reason) {
    const content = element.querySelector('div[slot="comment"], .usertext-body');
    if (!content) return;

    const original = content.innerHTML;
    content.innerHTML = `
      <div class="reddit-ai-collapsed">
        <span>Low quality comment (${reason})</span>
        <button class="reddit-ai-expand">Show</button>
      </div>
    `;
    content.style.cssText = 'opacity: 0.5; padding: 8px; background: #f0f0f0; border-radius: 4px;';

    content.querySelector('.reddit-ai-expand')?.addEventListener('click', () => {
      content.innerHTML = original;
      content.style.cssText = '';
    });
  }

  highlightText(sentence) {
    const walker = document.createTreeWalker(
      document.body,
      NodeFilter.SHOW_TEXT,
      null,
      false
    );

    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (node.textContent.includes(sentence)) {
        const parent = node.parentNode;
        const html = parent.innerHTML.replace(
          sentence,
          `<mark class="reddit-ai-highlight">${sentence}</mark>`
        );
        parent.innerHTML = html;
        break;
      }
    }
  }
}

// Initialize extractor
const extractor = new RedditExtractor();

// Listen for messages from popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  switch (request.action) {
    case 'getPageData':
      const data = extractor.getPageData();
      if (data) {
        // Remove element references before sending
        data.comments = data.comments.map(c => ({
          text: c.text,
          score: c.score,
          author: c.author,
          depth: c.depth,
          index: c.index
        }));
        sendResponse({ success: true, data: data });
      } else {
        sendResponse({ success: false, error: 'Failed to extract page data' });
      }
      break;

    case 'applySmartRead':
      extractor.applySmartRead(request.data);
      sendResponse({ success: true });
      break;

    case 'applyEmotionHighlight':
      extractor.applyEmotionHighlight(request.data);
      sendResponse({ success: true });
      break;

    case 'showReadingProgress':
      extractor.showReadingProgress(request.data);
      sendResponse({ success: true });
      break;

    case 'enableTldrHover':
      extractor.enableTldrHover(request.apiKey);
      sendResponse({ success: true });
      break;

    case 'applyUserLabels':
      extractor.applyUserLabels(request.labels);
      sendResponse({ success: true });
      break;

    case 'setAnonymousMode':
      extractor.setAnonymousMode(request.enabled);
      sendResponse({ success: true });
      break;

    default:
      sendResponse({ success: false, error: 'Unknown action' });
  }

  return true;
});

// Load user labels on page load
chrome.storage.local.get(['userLabels'], (result) => {
  if (result.userLabels) {
    extractor.applyUserLabels(result.userLabels);
  }
});

// Add styles
const styleSheet = document.createElement('style');
styleSheet.textContent = `
  .reddit-ai-important {
    background: linear-gradient(90deg, rgba(16, 185, 129, 0.1), transparent) !important;
    border-left: 3px solid #10b981 !important;
  }

  .reddit-ai-low-quality {
    opacity: 0.5;
  }

  .reddit-ai-highlight {
    background: linear-gradient(120deg, #fef08a 0%, #fde047 100%);
    padding: 2px 4px;
    border-radius: 2px;
  }

  .reddit-ai-emotion-positive { border-left-color: #10b981 !important; }
  .reddit-ai-emotion-negative { border-left-color: #ef4444 !important; }
  .reddit-ai-emotion-neutral { border-left-color: #f59e0b !important; }
  .reddit-ai-emotion-angry { border-left-color: #dc2626 !important; }
  .reddit-ai-emotion-sad { border-left-color: #6366f1 !important; }
  .reddit-ai-emotion-excited { border-left-color: #8b5cf6 !important; }

  .reddit-ai-collapsed {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .reddit-ai-expand {
    background: #667eea;
    color: white;
    border: none;
    padding: 4px 8px;
    border-radius: 4px;
    cursor: pointer;
    font-size: 11px;
  }

  .reddit-ai-expand:hover {
    background: #5a67d8;
  }
`;
document.head.appendChild(styleSheet);

console.log('Reddit AI Assistant Pro: Content script loaded with enhanced features');
