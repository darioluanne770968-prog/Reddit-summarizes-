// Reddit AI Assistant - Content Script
// Extracts data from Reddit pages

class RedditExtractor {
  constructor() {
    this.isNewReddit = window.location.hostname === 'www.reddit.com';
    this.isOldReddit = window.location.hostname === 'old.reddit.com';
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
    // New Reddit
    let title = document.querySelector('h1[slot="title"]')?.textContent;
    if (title) return title.trim();

    // Shreddit (newest Reddit)
    title = document.querySelector('shreddit-post')?.getAttribute('post-title');
    if (title) return title.trim();

    // Old Reddit
    title = document.querySelector('.top-matter .title a.title')?.textContent;
    if (title) return title.trim();

    // Fallback
    title = document.querySelector('[data-testid="post-container"] h1')?.textContent;
    if (title) return title.trim();

    // Another fallback for new Reddit
    title = document.querySelector('div[data-test-id="post-content"] h1')?.textContent;
    if (title) return title.trim();

    return document.title.split(' : ')[0] || 'Unknown Title';
  }

  // Get post content/body
  getPostContent() {
    // New Reddit - shreddit
    let content = document.querySelector('shreddit-post div[slot="text-body"]')?.textContent;
    if (content) return content.trim();

    // New Reddit
    content = document.querySelector('[data-testid="post-container"] [data-click-id="text"]')?.textContent;
    if (content) return content.trim();

    // Old Reddit
    content = document.querySelector('.usertext-body .md')?.textContent;
    if (content) return content.trim();

    // Post with just a link
    content = document.querySelector('[data-testid="outbound-link"]')?.href;
    if (content) return `[链接帖子] ${content}`;

    return '';
  }

  // Get subreddit name
  getSubreddit() {
    // From URL
    const match = window.location.pathname.match(/\/r\/([^\/]+)/);
    if (match) return match[1];

    // From page element
    const subredditEl = document.querySelector('a[data-testid="subreddit-name"]');
    if (subredditEl) return subredditEl.textContent.replace('r/', '');

    return 'unknown';
  }

  // Get post score
  getPostScore() {
    // Shreddit
    let score = document.querySelector('shreddit-post')?.getAttribute('score');
    if (score) return parseInt(score, 10);

    // New Reddit
    const scoreEl = document.querySelector('[data-testid="post-container"] [id^="vote-arrows"] div');
    if (scoreEl) {
      const text = scoreEl.textContent.trim();
      return this.parseScore(text);
    }

    // Old Reddit
    const oldScoreEl = document.querySelector('.score.unvoted');
    if (oldScoreEl) {
      return this.parseScore(oldScoreEl.textContent);
    }

    return 0;
  }

  // Parse score text (handles "1.5k", "10.2k" formats)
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

  // Get all comments
  getComments() {
    const comments = [];

    // Try shreddit comments first (newest Reddit)
    const shredditComments = document.querySelectorAll('shreddit-comment');
    if (shredditComments.length > 0) {
      shredditComments.forEach(comment => {
        const text = comment.querySelector('div[slot="comment"]')?.textContent?.trim();
        const scoreAttr = comment.getAttribute('score');
        const score = scoreAttr ? parseInt(scoreAttr, 10) : 0;
        const author = comment.getAttribute('author') || 'unknown';

        if (text && text.length > 0) {
          comments.push({ text, score, author });
        }
      });
      return comments;
    }

    // New Reddit comments
    const newRedditComments = document.querySelectorAll('[data-testid="comment"]');
    if (newRedditComments.length > 0) {
      newRedditComments.forEach(comment => {
        const textEl = comment.querySelector('[data-testid="comment"] > div:last-child');
        const text = textEl?.textContent?.trim();

        const scoreEl = comment.querySelector('[id^="vote-arrows"]');
        const scoreText = scoreEl?.textContent?.trim();
        const score = this.parseScore(scoreText);

        const authorEl = comment.querySelector('a[href^="/user/"]');
        const author = authorEl?.textContent?.trim() || 'unknown';

        if (text && text.length > 0) {
          comments.push({ text, score, author });
        }
      });
      return comments;
    }

    // Old Reddit comments
    const oldRedditComments = document.querySelectorAll('.comment .entry');
    oldRedditComments.forEach(comment => {
      const textEl = comment.querySelector('.usertext-body .md');
      const text = textEl?.textContent?.trim();

      const scoreEl = comment.querySelector('.score.unvoted');
      const score = this.parseScore(scoreEl?.textContent);

      const authorEl = comment.querySelector('.author');
      const author = authorEl?.textContent?.trim() || 'unknown';

      if (text && text.length > 0) {
        comments.push({ text, score, author });
      }
    });

    // Alternative selectors for new Reddit
    if (comments.length === 0) {
      const altComments = document.querySelectorAll('div[id^="t1_"]');
      altComments.forEach(comment => {
        const textEl = comment.querySelector('div[data-testid="comment"]');
        const text = textEl?.textContent?.trim();

        if (text && text.length > 0) {
          comments.push({
            text,
            score: 0,
            author: 'unknown'
          });
        }
      });
    }

    return comments;
  }
}

// Initialize extractor
const extractor = new RedditExtractor();

// Listen for messages from popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'getPageData') {
    const data = extractor.getPageData();
    if (data) {
      sendResponse({ success: true, data: data });
    } else {
      sendResponse({ success: false, error: 'Failed to extract page data' });
    }
  }
  return true; // Keep message channel open for async response
});

// Log that content script is loaded
console.log('Reddit AI Assistant: Content script loaded');
