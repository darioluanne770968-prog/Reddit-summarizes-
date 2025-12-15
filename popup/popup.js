// Reddit AI Assistant - Popup Script

class RedditAI {
  constructor() {
    this.apiKey = '';
    this.currentFeature = null;
    this.init();
  }

  async init() {
    await this.loadApiKey();
    this.bindEvents();
    this.checkRedditPage();
  }

  async loadApiKey() {
    const result = await chrome.storage.local.get(['openai_api_key']);
    if (result.openai_api_key) {
      this.apiKey = result.openai_api_key;
      document.getElementById('api-key').value = '••••••••••••••••';
      this.updateKeyStatus('API Key 已保存', 'success');
    }
  }

  async saveApiKey() {
    const keyInput = document.getElementById('api-key');
    const key = keyInput.value.trim();

    if (!key || key === '••••••••••••••••') {
      this.updateKeyStatus('请输入有效的 API Key', 'error');
      return;
    }

    if (!key.startsWith('sk-')) {
      this.updateKeyStatus('API Key 格式不正确', 'error');
      return;
    }

    await chrome.storage.local.set({ openai_api_key: key });
    this.apiKey = key;
    keyInput.value = '••••••••••••••••';
    this.updateKeyStatus('API Key 保存成功！', 'success');
  }

  updateKeyStatus(message, type) {
    const status = document.getElementById('key-status');
    status.textContent = message;
    status.className = 'status-text ' + type;
  }

  bindEvents() {
    // Save API Key
    document.getElementById('save-key').addEventListener('click', () => this.saveApiKey());

    // Feature buttons
    document.querySelectorAll('.feature-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const feature = e.currentTarget.dataset.feature;
        this.executeFeature(feature);
      });
    });

    // Copy result
    document.getElementById('copy-result').addEventListener('click', () => this.copyResult());
  }

  async checkRedditPage() {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab.url.includes('reddit.com')) {
      this.showResult('提示', '<p class="placeholder-text">请在 Reddit 页面上使用此扩展</p>');
      document.querySelectorAll('.feature-btn').forEach(btn => btn.disabled = true);
    }
  }

  showLoading(show) {
    const overlay = document.getElementById('loading-overlay');
    overlay.classList.toggle('active', show);
  }

  async executeFeature(feature) {
    if (!this.apiKey) {
      this.showResult('错误', '<p class="placeholder-text">请先设置 OpenAI API Key</p>');
      return;
    }

    this.showLoading(true);
    this.currentFeature = feature;

    try {
      // Get page content from content script
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      const response = await chrome.tabs.sendMessage(tab.id, { action: 'getPageData' });

      if (!response || !response.success) {
        throw new Error('无法获取页面数据，请刷新页面后重试');
      }

      const pageData = response.data;
      let result;

      switch (feature) {
        case 'summarize':
          result = await this.summarizePost(pageData);
          break;
        case 'sentiment':
          result = await this.analyzeSentiment(pageData);
          break;
        case 'hotOpinions':
          result = await this.extractHotOpinions(pageData);
          break;
        case 'discussion':
          result = await this.summarizeDiscussion(pageData);
          break;
        case 'keywords':
          result = await this.extractKeywords(pageData);
          break;
        case 'stats':
          result = this.calculateStats(pageData);
          break;
        case 'translate':
          result = await this.translateComments(pageData);
          break;
        case 'controversy':
          result = await this.detectControversy(pageData);
          break;
        default:
          throw new Error('未知功能');
      }

      this.displayResult(feature, result);
    } catch (error) {
      this.showResult('错误', `<p class="placeholder-text">${error.message}</p>`);
    } finally {
      this.showLoading(false);
    }
  }

  // 1. Post Summarization
  async summarizePost(pageData) {
    const prompt = `请用中文总结以下 Reddit 帖子的主要内容。要求：
1. 简洁明了，不超过 200 字
2. 提取帖子的核心观点
3. 如果有重要数据或事实，请列出

帖子标题：${pageData.title}
帖子内容：${pageData.content || '无正文内容'}
Subreddit：${pageData.subreddit}`;

    const response = await this.callOpenAI(prompt);
    return { summary: response };
  }

  // 2. Sentiment Analysis
  async analyzeSentiment(pageData) {
    const commentsText = pageData.comments.slice(0, 30).map(c => c.text).join('\n---\n');

    const prompt = `分析以下 Reddit 评论的整体情感倾向。请返回 JSON 格式：
{
  "positive": 正面情感百分比(0-100),
  "neutral": 中性情感百分比(0-100),
  "negative": 负面情感百分比(0-100),
  "summary": "简短的情感总结(50字以内)"
}

评论内容：
${commentsText}`;

    const response = await this.callOpenAI(prompt, true);
    return response;
  }

  // 3. Hot Opinions Extraction
  async extractHotOpinions(pageData) {
    const topComments = pageData.comments
      .sort((a, b) => b.score - a.score)
      .slice(0, 10);

    const commentsText = topComments.map(c => `[${c.score}分] ${c.text}`).join('\n---\n');

    const prompt = `从以下高分 Reddit 评论中提取最有价值的 5 个观点。用中文总结每个观点，每个不超过 50 字。

返回 JSON 格式：
{
  "opinions": [
    {"votes": 分数, "text": "观点总结"}
  ]
}

评论：
${commentsText}`;

    const response = await this.callOpenAI(prompt, true);
    return response;
  }

  // 4. Discussion Summary
  async summarizeDiscussion(pageData) {
    const commentsText = pageData.comments.slice(0, 40).map(c => c.text).join('\n---\n');

    const prompt = `请用中文总结以下 Reddit 讨论的主要要点。要求：
1. 列出 3-5 个主要讨论点
2. 每个要点简洁明了，不超过 50 字
3. 标注讨论中的共识和分歧

返回 JSON 格式：
{
  "points": ["要点1", "要点2", ...],
  "consensus": "共识内容",
  "disagreement": "分歧内容"
}

帖子标题：${pageData.title}
评论内容：
${commentsText}`;

    const response = await this.callOpenAI(prompt, true);
    return response;
  }

  // 5. Keywords Extraction
  async extractKeywords(pageData) {
    const allText = `${pageData.title}\n${pageData.content || ''}\n${pageData.comments.slice(0, 20).map(c => c.text).join('\n')}`;

    const prompt = `从以下 Reddit 帖子和评论中提取 10-15 个关键词/短语。

返回 JSON 格式：
{
  "keywords": ["关键词1", "关键词2", ...]
}

内容：
${allText}`;

    const response = await this.callOpenAI(prompt, true);
    return response;
  }

  // 6. Comment Statistics (No API needed)
  calculateStats(pageData) {
    const comments = pageData.comments;
    const totalComments = comments.length;
    const totalScore = comments.reduce((sum, c) => sum + c.score, 0);
    const avgScore = totalComments > 0 ? (totalScore / totalComments).toFixed(1) : 0;
    const maxScore = Math.max(...comments.map(c => c.score), 0);
    const avgLength = totalComments > 0
      ? Math.round(comments.reduce((sum, c) => sum + c.text.length, 0) / totalComments)
      : 0;

    // Score distribution
    const highScore = comments.filter(c => c.score > 100).length;
    const mediumScore = comments.filter(c => c.score >= 10 && c.score <= 100).length;
    const lowScore = comments.filter(c => c.score < 10).length;

    return {
      totalComments,
      avgScore,
      maxScore,
      avgLength,
      distribution: { highScore, mediumScore, lowScore },
      postScore: pageData.score,
      subreddit: pageData.subreddit
    };
  }

  // 7. Comment Translation
  async translateComments(pageData) {
    const topComments = pageData.comments
      .sort((a, b) => b.score - a.score)
      .slice(0, 5);

    const commentsText = topComments.map(c => c.text).join('\n[SPLIT]\n');

    const prompt = `将以下英文 Reddit 评论翻译成中文。保持原意，翻译自然流畅。

返回 JSON 格式：
{
  "translations": [
    {"original": "原文", "translated": "翻译"}
  ]
}

评论（用 [SPLIT] 分隔）：
${commentsText}`;

    const response = await this.callOpenAI(prompt, true);
    return response;
  }

  // 8. Controversy Detection
  async detectControversy(pageData) {
    const commentsText = pageData.comments.slice(0, 30).map(c => c.text).join('\n---\n');

    const prompt = `分析以下 Reddit 帖子和评论中的争议性内容。

返回 JSON 格式：
{
  "controversyLevel": 争议程度(0-100),
  "topics": ["争议话题1", "争议话题2", ...],
  "summary": "争议内容简述(100字以内)"
}

帖子标题：${pageData.title}
帖子内容：${pageData.content || '无'}
评论内容：
${commentsText}`;

    const response = await this.callOpenAI(prompt, true);
    return response;
  }

  async callOpenAI(prompt, parseJson = false) {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.apiKey}`
      },
      body: JSON.stringify({
        model: 'gpt-3.5-turbo',
        messages: [
          {
            role: 'system',
            content: '你是一个专业的 Reddit 内容分析助手。请用中文回答，保持简洁专业。如果需要返回 JSON，请只返回纯 JSON，不要有其他内容。'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        temperature: 0.7,
        max_tokens: 1000
      })
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error?.message || 'API 调用失败');
    }

    const data = await response.json();
    const content = data.choices[0].message.content.trim();

    if (parseJson) {
      try {
        // Extract JSON from response if wrapped in markdown code blocks
        const jsonMatch = content.match(/```json\n?([\s\S]*?)\n?```/) || content.match(/```\n?([\s\S]*?)\n?```/);
        const jsonStr = jsonMatch ? jsonMatch[1] : content;
        return JSON.parse(jsonStr);
      } catch (e) {
        console.error('JSON parse error:', e);
        return { error: '解析响应失败', raw: content };
      }
    }

    return content;
  }

  displayResult(feature, result) {
    const titles = {
      summarize: '📝 帖子总结',
      sentiment: '😊 情感分析',
      hotOpinions: '🔥 热门观点',
      discussion: '💬 讨论要点',
      keywords: '🏷️ 关键词',
      stats: '📊 评论统计',
      translate: '🌐 评论翻译',
      controversy: '⚡ 争议检测'
    };

    let html = '';

    switch (feature) {
      case 'summarize':
        html = `<div class="summary-item"><p>${result.summary}</p></div>`;
        break;

      case 'sentiment':
        html = `
          <div class="sentiment-bar">
            <div class="sentiment-positive" style="width: ${result.positive}%"></div>
            <div class="sentiment-neutral" style="width: ${result.neutral}%"></div>
            <div class="sentiment-negative" style="width: ${result.negative}%"></div>
          </div>
          <div class="sentiment-legend">
            <span><span class="dot" style="background: #10b981"></span> 正面 ${result.positive}%</span>
            <span><span class="dot" style="background: #f59e0b"></span> 中性 ${result.neutral}%</span>
            <span><span class="dot" style="background: #ef4444"></span> 负面 ${result.negative}%</span>
          </div>
          <div class="summary-item"><h4>总结</h4><p>${result.summary}</p></div>
        `;
        break;

      case 'hotOpinions':
        html = result.opinions.map(op => `
          <div class="opinion-item">
            <div class="votes">👍 ${op.votes}</div>
            <div class="text">${op.text}</div>
          </div>
        `).join('');
        break;

      case 'discussion':
        html = `
          <div class="summary-item">
            <h4>主要讨论点</h4>
            <ul>${result.points.map(p => `<li>${p}</li>`).join('')}</ul>
          </div>
          <div class="summary-item">
            <h4>共识</h4>
            <p>${result.consensus}</p>
          </div>
          <div class="summary-item">
            <h4>分歧</h4>
            <p>${result.disagreement}</p>
          </div>
        `;
        break;

      case 'keywords':
        html = `
          <div class="keywords-container">
            ${result.keywords.map(kw => `<span class="keyword-tag">${kw}</span>`).join('')}
          </div>
        `;
        break;

      case 'stats':
        html = `
          <div class="stats-grid">
            <div class="stat-item">
              <div class="stat-value">${result.totalComments}</div>
              <div class="stat-label">评论总数</div>
            </div>
            <div class="stat-item">
              <div class="stat-value">${result.avgScore}</div>
              <div class="stat-label">平均分数</div>
            </div>
            <div class="stat-item">
              <div class="stat-value">${result.maxScore}</div>
              <div class="stat-label">最高分数</div>
            </div>
            <div class="stat-item">
              <div class="stat-value">${result.avgLength}</div>
              <div class="stat-label">平均字数</div>
            </div>
            <div class="stat-item">
              <div class="stat-value">${result.postScore}</div>
              <div class="stat-label">帖子分数</div>
            </div>
            <div class="stat-item">
              <div class="stat-value">${result.subreddit}</div>
              <div class="stat-label">Subreddit</div>
            </div>
          </div>
          <div class="summary-item" style="margin-top: 12px">
            <h4>分数分布</h4>
            <p>高分(>100): ${result.distribution.highScore} | 中等(10-100): ${result.distribution.mediumScore} | 低分(<10): ${result.distribution.lowScore}</p>
          </div>
        `;
        break;

      case 'translate':
        html = result.translations.map(t => `
          <div class="translation-item">
            <div class="original">${t.original}</div>
            <div class="translated">${t.translated}</div>
          </div>
        `).join('');
        break;

      case 'controversy':
        html = `
          <div class="controversy-meter">
            <div class="controversy-level" style="width: ${result.controversyLevel}%"></div>
          </div>
          <p style="text-align: center; font-size: 12px; margin-bottom: 12px">
            争议程度: <strong>${result.controversyLevel}%</strong>
          </p>
          <div class="controversy-topics">
            <h4 style="font-size: 12px; margin-bottom: 8px;">争议话题</h4>
            ${result.topics.map(t => `<div class="controversy-topic">${t}</div>`).join('')}
          </div>
          <div class="summary-item" style="margin-top: 12px">
            <h4>总结</h4>
            <p>${result.summary}</p>
          </div>
        `;
        break;
    }

    this.showResult(titles[feature], html);
  }

  showResult(title, html) {
    document.getElementById('result-title').textContent = title;
    document.getElementById('result-content').innerHTML = html;
  }

  async copyResult() {
    const content = document.getElementById('result-content').innerText;
    try {
      await navigator.clipboard.writeText(content);
      const btn = document.getElementById('copy-result');
      const originalText = btn.textContent;
      btn.textContent = '已复制!';
      setTimeout(() => btn.textContent = originalText, 1500);
    } catch (e) {
      console.error('Copy failed:', e);
    }
  }
}

// Initialize
document.addEventListener('DOMContentLoaded', () => {
  new RedditAI();
});
