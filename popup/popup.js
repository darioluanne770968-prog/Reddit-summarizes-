// Reddit AI Assistant Pro - Complete Implementation
// 32 Advanced Features across 6 Categories

class RedditAIPro {
  constructor() {
    this.apiKey = '';
    this.pageData = null;
    this.chatHistory = [];
    this.bookmarks = [];
    this.alerts = [];
    this.filters = { keywords: [], subreddits: [] };
    this.settings = {
      summaryStyle: 'concise',
      language: 'zh-CN'
    };
    this.init();
  }

  async init() {
    await this.loadSettings();
    this.bindEvents();
    await this.checkRedditPage();
  }

  async loadSettings() {
    const result = await chrome.storage.local.get([
      'openai_api_key', 'settings', 'bookmarks', 'alerts', 'filters'
    ]);

    if (result.openai_api_key) {
      this.apiKey = result.openai_api_key;
      document.getElementById('api-key').value = '••••••••••••••••';
      this.updateKeyStatus('API Key 已保存', 'success');
    }

    if (result.settings) this.settings = { ...this.settings, ...result.settings };
    if (result.bookmarks) this.bookmarks = result.bookmarks;
    if (result.alerts) this.alerts = result.alerts;
    if (result.filters) this.filters = result.filters;

    document.getElementById('summary-style').value = this.settings.summaryStyle;
    document.getElementById('output-language').value = this.settings.language;
  }

  async saveSettings() {
    this.settings.summaryStyle = document.getElementById('summary-style').value;
    this.settings.language = document.getElementById('output-language').value;
    await chrome.storage.local.set({ settings: this.settings });
  }

  bindEvents() {
    // Settings
    document.getElementById('settings-btn').addEventListener('click', () => {
      document.getElementById('settings-panel').classList.toggle('active');
    });

    document.getElementById('save-key').addEventListener('click', () => this.saveApiKey());
    document.getElementById('summary-style').addEventListener('change', () => this.saveSettings());
    document.getElementById('output-language').addEventListener('change', () => this.saveSettings());

    // Category tabs
    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.addEventListener('click', (e) => this.switchCategory(e.target.dataset.category));
    });

    // Feature buttons
    document.querySelectorAll('.feature-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const feature = e.currentTarget.dataset.feature;
        this.executeFeature(feature);
      });
    });

    // Result actions
    document.getElementById('copy-result').addEventListener('click', () => this.copyResult());
    document.getElementById('speak-result').addEventListener('click', () => this.speakResult());

    // Chat panel
    document.getElementById('close-chat').addEventListener('click', () => this.closePanel('chat'));
    document.getElementById('chat-send').addEventListener('click', () => this.sendChatMessage());
    document.getElementById('chat-input').addEventListener('keypress', (e) => {
      if (e.key === 'Enter') this.sendChatMessage();
    });

    // Reply panel
    document.getElementById('close-reply').addEventListener('click', () => this.closePanel('reply'));
    document.getElementById('generate-reply').addEventListener('click', () => this.generateReplyContent());

    // Share panel
    document.getElementById('close-share').addEventListener('click', () => this.closePanel('share'));
    document.getElementById('download-card').addEventListener('click', () => this.downloadShareCard());
    document.getElementById('copy-card').addEventListener('click', () => this.copyShareCard());

    // Bookmark panel
    document.getElementById('close-bookmark').addEventListener('click', () => this.closePanel('bookmark'));
    document.getElementById('add-bookmark').addEventListener('click', () => this.addBookmark());
    document.querySelectorAll('.category-chip').forEach(chip => {
      chip.addEventListener('click', (e) => this.filterBookmarks(e.target.dataset.cat));
    });
  }

  switchCategory(category) {
    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.category === category);
    });
    document.querySelectorAll('.feature-panel').forEach(panel => {
      panel.classList.toggle('active', panel.dataset.category === category);
    });
  }

  async saveApiKey() {
    const keyInput = document.getElementById('api-key');
    const key = keyInput.value.trim();

    if (!key || key === '••••••••••••••••') {
      this.updateKeyStatus('请输入有效的 API Key', 'error');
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

  async checkRedditPage() {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab.url.includes('reddit.com')) {
        this.showResult('提示', '<p class="placeholder-text">请在 Reddit 页面上使用此扩展</p>');
        document.querySelectorAll('.feature-btn').forEach(btn => btn.disabled = true);
        return;
      }
      // Pre-fetch page data
      const response = await chrome.tabs.sendMessage(tab.id, { action: 'getPageData' });
      if (response && response.success) {
        this.pageData = response.data;
      }
    } catch (e) {
      console.error('Error checking page:', e);
    }
  }

  showLoading(show, text = 'AI 正在分析中...') {
    const overlay = document.getElementById('loading-overlay');
    document.getElementById('loading-text').textContent = text;
    overlay.classList.toggle('active', show);
  }

  closePanel(type) {
    document.getElementById(`${type}-panel`).classList.remove('active');
  }

  async executeFeature(feature) {
    // Special features that open panels
    const panelFeatures = ['aiChat', 'replyGen', 'shareCard', 'smartBookmark'];
    if (panelFeatures.includes(feature)) {
      this.openSpecialPanel(feature);
      return;
    }

    if (!this.apiKey && !['stats', 'voiceRead', 'dataExport'].includes(feature)) {
      this.showResult('错误', '<p class="placeholder-text">请先设置 OpenAI API Key</p>');
      return;
    }

    this.showLoading(true);

    try {
      if (!this.pageData) {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        const response = await chrome.tabs.sendMessage(tab.id, { action: 'getPageData' });
        if (!response || !response.success) {
          throw new Error('无法获取页面数据，请刷新页面后重试');
        }
        this.pageData = response.data;
      }

      let result;
      const featureMap = {
        // Content Analysis
        smartTldr: () => this.smartTldr(),
        factCheck: () => this.factCheck(),
        trendPredict: () => this.trendPredict(),
        sarcasmDetect: () => this.sarcasmDetect(),
        botDetect: () => this.botDetect(),
        argumentMap: () => this.argumentMap(),
        sentiment: () => this.analyzeSentiment(),
        controversy: () => this.detectControversy(),

        // User Assistance
        postHelper: () => this.postHelper(),
        bestTime: () => this.bestTime(),
        karmaPredict: () => this.karmaPredict(),
        relatedPosts: () => this.relatedPosts(),
        summarize: () => this.summarizePost(),

        // Data Enhancement
        background: () => this.backgroundInfo(),
        linkPreview: () => this.linkPreview(),
        newsVerify: () => this.newsVerify(),
        termExplain: () => this.termExplain(),
        contextTrack: () => this.contextTrack(),
        keywords: () => this.extractKeywords(),

        // Community Insights
        userProfile: () => this.userProfile(),
        crossCompare: () => this.crossCompare(),
        moodTrack: () => this.moodTrack(),
        hotRadar: () => this.hotRadar(),
        kolIdentify: () => this.kolIdentify(),
        stats: () => this.calculateStats(),

        // Personalization
        customStyle: () => this.customStyleSummary(),
        smartAlert: () => this.smartAlert(),
        readHistory: () => this.readHistory(),
        contentFilter: () => this.contentFilter(),
        hotOpinions: () => this.extractHotOpinions(),

        // Advanced Interaction
        voiceRead: () => this.voiceRead(),
        multiLang: () => this.multiLangTranslate(),
        dataExport: () => this.dataExport(),
        discussion: () => this.summarizeDiscussion()
      };

      if (featureMap[feature]) {
        result = await featureMap[feature]();
        this.displayResult(feature, result);
      }
    } catch (error) {
      this.showResult('错误', `<p class="placeholder-text">${error.message}</p>`);
    } finally {
      this.showLoading(false);
    }
  }

  openSpecialPanel(feature) {
    switch (feature) {
      case 'aiChat':
        document.getElementById('chat-panel').classList.add('active');
        break;
      case 'replyGen':
        document.getElementById('reply-panel').classList.add('active');
        break;
      case 'shareCard':
        this.prepareShareCard();
        document.getElementById('share-panel').classList.add('active');
        break;
      case 'smartBookmark':
        this.loadBookmarks();
        document.getElementById('bookmark-panel').classList.add('active');
        break;
    }
  }

  // ============ CONTENT ANALYSIS FEATURES ============

  async smartTldr() {
    const stylePrompts = {
      concise: '用简洁的语言总结，不超过100字',
      detailed: '详细总结，包含所有重要信息，200-300字',
      bullet: '用要点列表形式总结，5-7个要点',
      casual: '用轻松幽默的语气总结，像朋友聊天一样'
    };

    const prompt = `请用${this.getLanguageName()}${stylePrompts[this.settings.summaryStyle]}总结以下Reddit帖子：

标题：${this.pageData.title}
内容：${this.pageData.content || '无正文'}
Subreddit：r/${this.pageData.subreddit}

返回JSON格式：
{
  "tldr": "摘要内容",
  "readTime": "预计阅读时间(分钟)",
  "difficulty": "内容难度(简单/中等/复杂)",
  "mood": "整体情绪(积极/中性/消极)"
}`;

    return await this.callOpenAI(prompt, true);
  }

  async factCheck() {
    const prompt = `分析以下Reddit帖子中的事实性声明，进行核查。

标题：${this.pageData.title}
内容：${this.pageData.content || '无正文'}

返回JSON格式：
{
  "claims": [
    {
      "claim": "声明内容",
      "verdict": "verified/questionable/false",
      "confidence": 0-100,
      "reason": "判断理由"
    }
  ],
  "overallCredibility": 0-100,
  "suggestion": "阅读建议"
}`;

    return await this.callOpenAI(prompt, true);
  }

  async trendPredict() {
    const prompt = `基于以下Reddit帖子的数据，预测其热度趋势。

标题：${this.pageData.title}
当前分数：${this.pageData.score}
评论数：${this.pageData.comments.length}
Subreddit：r/${this.pageData.subreddit}

返回JSON格式：
{
  "currentHeat": 0-100,
  "predictedPeak": 0-100,
  "timeToTopeak": "预计达到峰值的时间",
  "viralPotential": "低/中/高",
  "factors": [
    {"factor": "因素名", "impact": "positive/negative", "weight": 0-100}
  ],
  "recommendation": "建议"
}`;

    return await this.callOpenAI(prompt, true);
  }

  async sarcasmDetect() {
    const comments = this.pageData.comments.slice(0, 20).map(c => c.text).join('\n---\n');

    const prompt = `检测以下Reddit评论中的讽刺、反讽和玩笑内容：

${comments}

返回JSON格式：
{
  "sarcasmLevel": 0-100,
  "examples": [
    {
      "text": "评论原文(简短)",
      "type": "sarcasm/irony/joke/genuine",
      "explanation": "解释"
    }
  ],
  "dominantTone": "整体语气",
  "readingTip": "阅读提示"
}`;

    return await this.callOpenAI(prompt, true);
  }

  async botDetect() {
    const authors = [...new Set(this.pageData.comments.map(c => c.author))].slice(0, 15);
    const commentSamples = this.pageData.comments.slice(0, 20);

    const prompt = `分析以下Reddit评论者是否可能是机器人账户：

评论者：${authors.join(', ')}
评论样本：
${commentSamples.map(c => `[${c.author}]: ${c.text.slice(0, 100)}`).join('\n')}

返回JSON格式：
{
  "suspiciousAccounts": [
    {
      "username": "用户名",
      "botProbability": "high/medium/low",
      "indicators": ["可疑迹象1", "可疑迹象2"]
    }
  ],
  "overallBotActivity": 0-100,
  "summary": "总结"
}`;

    return await this.callOpenAI(prompt, true);
  }

  async argumentMap() {
    const comments = this.pageData.comments.slice(0, 30).map(c => c.text).join('\n---\n');

    const prompt = `分析Reddit帖子的论点结构，找出主要观点及其支持和反对意见：

标题：${this.pageData.title}
内容：${this.pageData.content || '无'}
评论：${comments}

返回JSON格式：
{
  "mainArgument": "主要论点",
  "supportingPoints": [
    {"point": "支持观点", "strength": 0-100}
  ],
  "opposingPoints": [
    {"point": "反对观点", "strength": 0-100}
  ],
  "neutralPoints": ["中立观点"],
  "consensus": "共识程度(强/中/弱)",
  "keyDebate": "核心争议点"
}`;

    return await this.callOpenAI(prompt, true);
  }

  async analyzeSentiment() {
    const comments = this.pageData.comments.slice(0, 30).map(c => c.text).join('\n---\n');

    const prompt = `分析以下Reddit评论的整体情感倾向：

${comments}

返回JSON格式：
{
  "positive": 正面百分比,
  "neutral": 中性百分比,
  "negative": 负面百分比,
  "dominantEmotion": "主要情绪",
  "emotionBreakdown": {
    "joy": 0-100,
    "anger": 0-100,
    "sadness": 0-100,
    "surprise": 0-100,
    "fear": 0-100
  },
  "summary": "情感总结"
}`;

    return await this.callOpenAI(prompt, true);
  }

  async detectControversy() {
    const comments = this.pageData.comments.slice(0, 30).map(c => c.text).join('\n---\n');

    const prompt = `分析Reddit帖子的争议性：

标题：${this.pageData.title}
内容：${this.pageData.content || '无'}
评论：${comments}

返回JSON格式：
{
  "controversyLevel": 0-100,
  "topics": ["争议话题1", "争议话题2"],
  "polarization": "极化程度(低/中/高)",
  "sensitiveTags": ["敏感标签"],
  "summary": "争议总结"
}`;

    return await this.callOpenAI(prompt, true);
  }

  // ============ USER ASSISTANCE FEATURES ============

  async postHelper() {
    const prompt = `作为Reddit写作助手，分析当前subreddit r/${this.pageData.subreddit} 的风格，并提供帖子优化建议。

当前帖子标题：${this.pageData.title}

返回JSON格式：
{
  "titleScore": 0-100,
  "titleSuggestions": ["改进建议1", "改进建议2"],
  "betterTitles": ["更好的标题选项1", "更好的标题选项2"],
  "contentTips": ["内容建议"],
  "subredditStyle": "该社区的风格特点",
  "commonMistakes": ["常见错误"]
}`;

    return await this.callOpenAI(prompt, true);
  }

  async bestTime() {
    const prompt = `分析subreddit r/${this.pageData.subreddit} 的活跃时间，给出最佳发帖建议：

返回JSON格式：
{
  "bestDays": ["最佳发帖日(按优先级排序)"],
  "bestHours": ["最佳时段(UTC时间)"],
  "worstTimes": ["应避免的时间"],
  "peakActivity": "高峰期描述",
  "timezone": "主要用户时区",
  "recommendation": "具体建议"
}`;

    return await this.callOpenAI(prompt, true);
  }

  async karmaPredict() {
    const prompt = `基于帖子数据预测Karma表现：

标题：${this.pageData.title}
当前分数：${this.pageData.score}
评论数：${this.pageData.comments.length}
Subreddit：r/${this.pageData.subreddit}

返回JSON格式：
{
  "currentKarma": ${this.pageData.score},
  "predicted24h": 预计24小时后分数,
  "predictedFinal": 预计最终分数,
  "confidence": 0-100,
  "factors": [
    {"name": "影响因素", "impact": "+/-数值", "reason": "原因"}
  ],
  "percentile": "在该subreddit的排名百分位"
}`;

    return await this.callOpenAI(prompt, true);
  }

  async relatedPosts() {
    const prompt = `基于当前帖子内容，推荐可能感兴趣的相关话题：

标题：${this.pageData.title}
内容：${this.pageData.content || '无'}
Subreddit：r/${this.pageData.subreddit}

返回JSON格式：
{
  "relatedTopics": [
    {
      "topic": "相关话题",
      "relevance": 0-100,
      "suggestedSubreddits": ["推荐的subreddit"],
      "searchQuery": "建议的搜索词"
    }
  ],
  "deeperReading": ["深入阅读建议"],
  "controversialAngles": ["可能引发讨论的角度"]
}`;

    return await this.callOpenAI(prompt, true);
  }

  async summarizePost() {
    const prompt = `用${this.getLanguageName()}总结Reddit帖子：

标题：${this.pageData.title}
内容：${this.pageData.content || '无正文'}

返回JSON格式：
{
  "summary": "200字以内的总结",
  "keyPoints": ["要点1", "要点2", "要点3"],
  "conclusion": "结论或主旨"
}`;

    return await this.callOpenAI(prompt, true);
  }

  // ============ DATA ENHANCEMENT FEATURES ============

  async backgroundInfo() {
    const prompt = `为Reddit帖子提供背景知识补充：

标题：${this.pageData.title}
内容：${this.pageData.content || '无'}

返回JSON格式：
{
  "context": "背景介绍(100字)",
  "keyTerms": [
    {"term": "术语", "explanation": "解释"}
  ],
  "relatedEvents": ["相关事件或背景"],
  "prerequisites": ["理解此帖需要的前置知识"],
  "furtherReading": ["延伸阅读建议"]
}`;

    return await this.callOpenAI(prompt, true);
  }

  async linkPreview() {
    // Extract URLs from content
    const urlRegex = /(https?:\/\/[^\s]+)/g;
    const urls = (this.pageData.content || '').match(urlRegex) || [];

    if (urls.length === 0) {
      return { message: '帖子中未发现外部链接', links: [] };
    }

    const prompt = `分析这些链接可能包含的内容（基于URL）：

${urls.slice(0, 5).join('\n')}

返回JSON格式：
{
  "links": [
    {
      "url": "链接地址",
      "probableContent": "可能的内容类型",
      "trustLevel": "可信度(高/中/低)",
      "summary": "可能的内容简述"
    }
  ],
  "warning": "安全提醒（如有）"
}`;

    return await this.callOpenAI(prompt, true);
  }

  async newsVerify() {
    const prompt = `对新闻类帖子进行多角度验证分析：

标题：${this.pageData.title}
内容：${this.pageData.content || '无'}

返回JSON格式：
{
  "newsType": "新闻类型",
  "sourceCredibility": 0-100,
  "biasIndicators": ["偏见指标"],
  "missingContext": ["缺失的背景信息"],
  "alternativeAngles": ["其他角度"],
  "verificationSteps": ["建议的核实步骤"],
  "overallAssessment": "总体评估"
}`;

    return await this.callOpenAI(prompt, true);
  }

  async termExplain() {
    const allText = `${this.pageData.title} ${this.pageData.content || ''} ${this.pageData.comments.slice(0, 10).map(c => c.text).join(' ')}`;

    const prompt = `识别并解释帖子中的专业术语、缩写和Reddit特有用语：

${allText.slice(0, 2000)}

返回JSON格式：
{
  "terms": [
    {
      "term": "术语/缩写",
      "type": "technical/reddit-slang/acronym/jargon",
      "explanation": "解释",
      "example": "用法示例"
    }
  ],
  "readingLevel": "阅读难度(初级/中级/高级)"
}`;

    return await this.callOpenAI(prompt, true);
  }

  async contextTrack() {
    const prompt = `追踪帖子涉及的上下文和历史背景：

标题：${this.pageData.title}
内容：${this.pageData.content || '无'}
Subreddit：r/${this.pageData.subreddit}

返回JSON格式：
{
  "timeline": [
    {"date": "时间", "event": "事件"}
  ],
  "keyPlayers": ["关键人物/实体"],
  "ongoingDevelopments": "持续发展的情况",
  "historicalContext": "历史背景",
  "futureImplications": "未来可能的影响"
}`;

    return await this.callOpenAI(prompt, true);
  }

  async extractKeywords() {
    const allText = `${this.pageData.title}\n${this.pageData.content || ''}\n${this.pageData.comments.slice(0, 20).map(c => c.text).join('\n')}`;

    const prompt = `提取关键词和主题标签：

${allText.slice(0, 2000)}

返回JSON格式：
{
  "keywords": ["关键词1", "关键词2"],
  "hashtags": ["#标签1", "#标签2"],
  "topics": ["主题1", "主题2"],
  "entities": {
    "people": ["人名"],
    "organizations": ["组织"],
    "locations": ["地点"],
    "products": ["产品"]
  }
}`;

    return await this.callOpenAI(prompt, true);
  }

  // ============ COMMUNITY INSIGHTS FEATURES ============

  async userProfile() {
    const authors = this.pageData.comments.map(c => ({ author: c.author, text: c.text, score: c.score }));
    const topAuthors = [...new Map(authors.map(a => [a.author, a])).values()].slice(0, 5);

    const prompt = `分析这些Reddit评论者的风格画像：

${topAuthors.map(a => `${a.author}: "${a.text.slice(0, 150)}"`).join('\n')}

返回JSON格式：
{
  "profiles": [
    {
      "username": "用户名",
      "style": "发言风格",
      "expertise": ["可能的专业领域"],
      "sentiment": "情感倾向",
      "influence": "低/中/高"
    }
  ]
}`;

    return await this.callOpenAI(prompt, true);
  }

  async crossCompare() {
    const prompt = `分析如果这个话题在其他subreddit讨论会有什么不同：

标题：${this.pageData.title}
当前Subreddit：r/${this.pageData.subreddit}

返回JSON格式：
{
  "currentSubStyle": "当前社区的讨论风格",
  "comparisons": [
    {
      "subreddit": "其他可能讨论的subreddit",
      "expectedTone": "预期的讨论语气",
      "focusPoints": ["关注点"],
      "likelyReception": "可能的反应"
    }
  ],
  "universalThemes": ["跨社区的共同主题"]
}`;

    return await this.callOpenAI(prompt, true);
  }

  async moodTrack() {
    const comments = this.pageData.comments.slice(0, 40);
    // Simulate time-based analysis
    const firstHalf = comments.slice(0, 20).map(c => c.text).join('\n');
    const secondHalf = comments.slice(20).map(c => c.text).join('\n');

    const prompt = `追踪讨论的情绪变化：

早期评论：${firstHalf.slice(0, 800)}
后期评论：${secondHalf.slice(0, 800)}

返回JSON格式：
{
  "initialMood": "初期情绪",
  "currentMood": "当前情绪",
  "moodShift": "情绪转变(积极/稳定/消极)",
  "turningPoints": ["情绪转折点"],
  "prediction": "情绪趋势预测",
  "healthScore": 0-100
}`;

    return await this.callOpenAI(prompt, true);
  }

  async hotRadar() {
    const prompt = `分析当前帖子是否涉及热点话题：

标题：${this.pageData.title}
内容：${this.pageData.content || '无'}
Subreddit：r/${this.pageData.subreddit}
分数：${this.pageData.score}

返回JSON格式：
{
  "isHot": true/false,
  "hotTopics": ["涉及的热点话题"],
  "trendingScore": 0-100,
  "relatedTrends": ["相关趋势"],
  "peakWindow": "热度高峰期预测",
  "viralElements": ["病毒传播要素"]
}`;

    return await this.callOpenAI(prompt, true);
  }

  async kolIdentify() {
    const authorStats = {};
    this.pageData.comments.forEach(c => {
      if (!authorStats[c.author]) {
        authorStats[c.author] = { count: 0, totalScore: 0 };
      }
      authorStats[c.author].count++;
      authorStats[c.author].totalScore += c.score;
    });

    const topUsers = Object.entries(authorStats)
      .map(([author, stats]) => ({ author, ...stats, avgScore: stats.totalScore / stats.count }))
      .sort((a, b) => b.totalScore - a.totalScore)
      .slice(0, 10);

    const prompt = `识别这个讨论中的意见领袖：

活跃用户数据：
${topUsers.map(u => `${u.author}: ${u.count}条评论, 总分${u.totalScore}`).join('\n')}

返回JSON格式：
{
  "kols": [
    {
      "username": "用户名",
      "influenceScore": 0-100,
      "role": "角色(专家/引导者/热心用户等)",
      "characteristics": ["特征"]
    }
  ],
  "communityDynamics": "社区动态分析"
}`;

    return await this.callOpenAI(prompt, true);
  }

  calculateStats() {
    const comments = this.pageData.comments;
    const totalComments = comments.length;
    const totalScore = comments.reduce((sum, c) => sum + c.score, 0);
    const avgScore = totalComments > 0 ? (totalScore / totalComments).toFixed(1) : 0;
    const maxScore = Math.max(...comments.map(c => c.score), 0);
    const avgLength = totalComments > 0
      ? Math.round(comments.reduce((sum, c) => sum + c.text.length, 0) / totalComments)
      : 0;

    const uniqueAuthors = new Set(comments.map(c => c.author)).size;

    return {
      totalComments,
      avgScore,
      maxScore,
      avgLength,
      uniqueAuthors,
      postScore: this.pageData.score,
      subreddit: this.pageData.subreddit,
      engagementRate: totalComments > 0 ? ((totalScore / totalComments) * 10).toFixed(1) : 0
    };
  }

  // ============ PERSONALIZATION FEATURES ============

  async customStyleSummary() {
    const styles = {
      concise: '简洁专业，像新闻标题',
      detailed: '详细全面，像学术摘要',
      bullet: '要点清单，便于快速浏览',
      casual: '轻松有趣，像朋友聊天'
    };

    const prompt = `用"${styles[this.settings.summaryStyle]}"的风格，用${this.getLanguageName()}总结：

标题：${this.pageData.title}
内容：${this.pageData.content || '无'}

返回JSON格式：
{
  "styledSummary": "风格化的总结",
  "style": "${this.settings.summaryStyle}",
  "alternativeStyles": {
    "formal": "正式版本(一句话)",
    "casual": "轻松版本(一句话)",
    "clickbait": "标题党版本(一句话)"
  }
}`;

    return await this.callOpenAI(prompt, true);
  }

  async smartAlert() {
    return {
      currentAlerts: this.alerts,
      suggestedAlerts: [
        { keyword: this.pageData.subreddit, type: 'subreddit' },
        { keyword: this.pageData.title.split(' ')[0], type: 'topic' }
      ],
      instructions: '在设置中添加关键词，当相关内容出现时会提醒你'
    };
  }

  async readHistory() {
    const history = await chrome.storage.local.get(['readHistory']) || { readHistory: [] };

    return {
      totalRead: history.readHistory?.length || 0,
      recentTopics: ['功能开发中'],
      favoriteSubreddits: [this.pageData.subreddit],
      readingPattern: '功能开发中 - 将分析你的阅读习惯',
      recommendation: '继续使用以获取个性化推荐'
    };
  }

  async contentFilter() {
    return {
      currentFilters: this.filters,
      suggestedFilters: ['政治', '剧透', '广告'],
      instructions: '添加关键词来过滤不想看的内容类型'
    };
  }

  async extractHotOpinions() {
    const topComments = this.pageData.comments
      .sort((a, b) => b.score - a.score)
      .slice(0, 10);

    const prompt = `提取最有价值的观点：

${topComments.map(c => `[${c.score}分] ${c.text}`).join('\n---\n')}

返回JSON格式：
{
  "opinions": [
    {"votes": 分数, "text": "观点总结(50字内)", "value": "价值点"}
  ],
  "consensus": "共识观点",
  "uniqueInsight": "独特见解"
}`;

    return await this.callOpenAI(prompt, true);
  }

  // ============ ADVANCED INTERACTION FEATURES ============

  async sendChatMessage() {
    const input = document.getElementById('chat-input');
    const question = input.value.trim();
    if (!question) return;

    // Add user message
    this.addChatMessage(question, 'user');
    input.value = '';

    // Generate response
    const context = `帖子标题：${this.pageData.title}\n内容：${this.pageData.content || '无'}\n评论摘要：${this.pageData.comments.slice(0, 5).map(c => c.text).join('\n')}`;

    const prompt = `基于以下Reddit帖子回答用户问题：

${context}

用户问题：${question}

请用${this.getLanguageName()}简洁回答。`;

    try {
      const response = await this.callOpenAI(prompt);
      this.addChatMessage(response, 'assistant');
    } catch (error) {
      this.addChatMessage('抱歉，出现错误：' + error.message, 'assistant');
    }
  }

  addChatMessage(text, role) {
    const container = document.getElementById('chat-messages');
    const div = document.createElement('div');
    div.className = `chat-message ${role}`;
    div.innerHTML = `<p>${text}</p>`;
    container.appendChild(div);
    container.scrollTop = container.scrollHeight;
  }

  async generateReplyContent() {
    const tone = document.getElementById('reply-tone').value;
    const length = document.getElementById('reply-length').value;

    const toneMap = {
      friendly: '友好温和',
      professional: '专业正式',
      humorous: '幽默风趣',
      supportive: '支持鼓励',
      critical: '批判性思考'
    };

    const lengthMap = {
      short: '1-2句话',
      medium: '3-5句话',
      long: '一段详细回复'
    };

    this.showLoading(true, '生成回复中...');

    try {
      const prompt = `为以下Reddit帖子生成${toneMap[tone]}语气的回复，长度为${lengthMap[length]}：

标题：${this.pageData.title}
内容：${this.pageData.content || '无'}

生成3个不同的回复选项，用${this.getLanguageName()}：`;

      const response = await this.callOpenAI(prompt);
      document.getElementById('reply-result').innerHTML = `<div class="summary-item"><p>${response.replace(/\n/g, '<br>')}</p></div>`;
    } catch (error) {
      document.getElementById('reply-result').innerHTML = `<p class="placeholder-text">生成失败：${error.message}</p>`;
    } finally {
      this.showLoading(false);
    }
  }

  voiceRead() {
    const text = `${this.pageData.title}. ${this.pageData.content || '这是一个链接帖子'}`;

    if ('speechSynthesis' in window) {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = this.settings.language === 'zh-CN' ? 'zh-CN' : 'en-US';
      utterance.rate = 0.9;
      speechSynthesis.speak(utterance);

      return {
        status: 'playing',
        text: text.slice(0, 200) + '...',
        tip: '点击浏览器的停止按钮可以停止播放'
      };
    } else {
      return {
        status: 'unsupported',
        message: '您的浏览器不支持语音合成'
      };
    }
  }

  async prepareShareCard() {
    const card = document.getElementById('share-card');
    card.querySelector('.card-subreddit').textContent = `r/${this.pageData.subreddit}`;
    card.querySelector('.card-score').textContent = `⬆️ ${this.pageData.score}`;
    card.querySelector('.card-title').textContent = this.pageData.title;
    card.querySelector('.card-footer span:first-child').textContent = `💬 ${this.pageData.comments.length} 评论`;

    // Generate summary
    if (this.apiKey) {
      try {
        const prompt = `用一句话总结：${this.pageData.title}`;
        const summary = await this.callOpenAI(prompt);
        card.querySelector('.card-summary').textContent = summary;
      } catch (e) {
        card.querySelector('.card-summary').textContent = this.pageData.content?.slice(0, 100) || '点击查看详情';
      }
    } else {
      card.querySelector('.card-summary').textContent = this.pageData.content?.slice(0, 100) || '点击查看详情';
    }
  }

  async downloadShareCard() {
    const card = document.getElementById('share-card');
    // Simple implementation - create canvas from card
    const text = `【${this.pageData.subreddit}】${this.pageData.title}\n\n${card.querySelector('.card-summary').textContent}\n\n⬆️ ${this.pageData.score} | 💬 ${this.pageData.comments.length} 评论\n\nvia Reddit AI`;

    const blob = new Blob([text], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'reddit-share.txt';
    a.click();
    URL.revokeObjectURL(url);
  }

  async copyShareCard() {
    const card = document.getElementById('share-card');
    const text = `【r/${this.pageData.subreddit}】${this.pageData.title}\n\n${card.querySelector('.card-summary').textContent}\n\n⬆️ ${this.pageData.score} | 💬 ${this.pageData.comments.length} 评论`;

    await navigator.clipboard.writeText(text);
    alert('已复制到剪贴板！');
  }

  async multiLangTranslate() {
    const targetLang = this.settings.language;
    const langNames = {
      'zh-CN': '中文',
      'en': 'English',
      'ja': '日本語',
      'ko': '한국어'
    };

    const topComments = this.pageData.comments
      .sort((a, b) => b.score - a.score)
      .slice(0, 5);

    const prompt = `将以下内容翻译成${langNames[targetLang]}：

标题：${this.pageData.title}
内容：${this.pageData.content || '无正文'}

热门评论：
${topComments.map(c => c.text).join('\n---\n')}

返回JSON格式：
{
  "title": "翻译后的标题",
  "content": "翻译后的内容",
  "comments": ["翻译后的评论1", "翻译后的评论2", ...]
}`;

    return await this.callOpenAI(prompt, true);
  }

  dataExport() {
    const exportData = {
      exportTime: new Date().toISOString(),
      post: {
        title: this.pageData.title,
        content: this.pageData.content,
        subreddit: this.pageData.subreddit,
        score: this.pageData.score,
        url: this.pageData.url
      },
      comments: this.pageData.comments,
      stats: this.calculateStats()
    };

    return {
      formats: [
        { name: 'JSON', icon: '📄', data: exportData },
        { name: 'CSV', icon: '📊', data: 'CSV导出' },
        { name: 'Markdown', icon: '📝', data: this.toMarkdown(exportData) },
        { name: 'PDF', icon: '📑', data: 'PDF导出(开发中)' }
      ],
      preview: JSON.stringify(exportData, null, 2).slice(0, 500) + '...'
    };
  }

  toMarkdown(data) {
    return `# ${data.post.title}\n\n**Subreddit:** r/${data.post.subreddit}\n**Score:** ${data.post.score}\n\n## Content\n${data.post.content || 'No content'}\n\n## Top Comments\n${data.comments.slice(0, 5).map(c => `- [${c.score}] ${c.text}`).join('\n')}`;
  }

  async summarizeDiscussion() {
    const comments = this.pageData.comments.slice(0, 40).map(c => c.text).join('\n---\n');

    const prompt = `总结讨论要点：

标题：${this.pageData.title}
评论：${comments}

返回JSON格式：
{
  "points": ["要点1", "要点2", "要点3"],
  "consensus": "共识",
  "disagreement": "分歧",
  "unanswered": ["未解决的问题"],
  "actionItems": ["可行的建议"]
}`;

    return await this.callOpenAI(prompt, true);
  }

  // ============ BOOKMARK FEATURES ============

  async addBookmark() {
    const bookmark = {
      id: Date.now(),
      title: this.pageData.title,
      url: this.pageData.url,
      subreddit: this.pageData.subreddit,
      score: this.pageData.score,
      savedAt: new Date().toISOString(),
      category: 'all'
    };

    // AI categorize
    if (this.apiKey) {
      try {
        const prompt = `将此帖子分类到以下类别之一：tech(科技), news(新闻), fun(娱乐), learn(学习)

标题：${this.pageData.title}
Subreddit：${this.pageData.subreddit}

只返回类别名称，如：tech`;

        const category = await this.callOpenAI(prompt);
        bookmark.category = category.trim().toLowerCase();
      } catch (e) {
        bookmark.category = 'all';
      }
    }

    this.bookmarks.unshift(bookmark);
    await chrome.storage.local.set({ bookmarks: this.bookmarks });
    this.loadBookmarks();
    alert('书签已保存！');
  }

  loadBookmarks() {
    const list = document.getElementById('bookmark-list');
    if (this.bookmarks.length === 0) {
      list.innerHTML = '<p class="empty-text">暂无书签</p>';
      return;
    }

    list.innerHTML = this.bookmarks.map(b => `
      <div class="bookmark-item" data-id="${b.id}">
        <h4>${b.title.slice(0, 50)}${b.title.length > 50 ? '...' : ''}</h4>
        <p>r/${b.subreddit} · ⬆️ ${b.score}</p>
      </div>
    `).join('');
  }

  filterBookmarks(category) {
    document.querySelectorAll('.category-chip').forEach(chip => {
      chip.classList.toggle('active', chip.dataset.cat === category);
    });

    const filtered = category === 'all'
      ? this.bookmarks
      : this.bookmarks.filter(b => b.category === category);

    const list = document.getElementById('bookmark-list');
    if (filtered.length === 0) {
      list.innerHTML = '<p class="empty-text">该分类暂无书签</p>';
      return;
    }

    list.innerHTML = filtered.map(b => `
      <div class="bookmark-item" data-id="${b.id}">
        <h4>${b.title.slice(0, 50)}${b.title.length > 50 ? '...' : ''}</h4>
        <p>r/${b.subreddit} · ⬆️ ${b.score}</p>
      </div>
    `).join('');
  }

  // ============ UTILITY METHODS ============

  getLanguageName() {
    const names = {
      'zh-CN': '中文',
      'en': 'English',
      'ja': '日本語',
      'ko': '한국어'
    };
    return names[this.settings.language] || '中文';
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
            content: `你是Reddit内容分析专家。用${this.getLanguageName()}回答。如需返回JSON，只返回纯JSON。`
          },
          { role: 'user', content: prompt }
        ],
        temperature: 0.7,
        max_tokens: 1500
      })
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error?.message || 'API调用失败');
    }

    const data = await response.json();
    const content = data.choices[0].message.content.trim();

    if (parseJson) {
      try {
        const jsonMatch = content.match(/```json\n?([\s\S]*?)\n?```/) || content.match(/```\n?([\s\S]*?)\n?```/);
        const jsonStr = jsonMatch ? jsonMatch[1] : content;
        return JSON.parse(jsonStr);
      } catch (e) {
        console.error('JSON parse error:', e);
        return { error: '解析失败', raw: content };
      }
    }

    return content;
  }

  displayResult(feature, result) {
    const titles = {
      // Content Analysis
      smartTldr: '🎯 智能摘要',
      factCheck: '🔍 事实核查',
      trendPredict: '📈 趋势预测',
      sarcasmDetect: '🎭 讽刺检测',
      botDetect: '🤖 Bot检测',
      argumentMap: '🗺️ 论点图谱',
      sentiment: '😊 情感分析',
      controversy: '⚡ 争议检测',
      // User Assistance
      postHelper: '📝 写作助手',
      bestTime: '⏰ 最佳发帖时间',
      karmaPredict: '🏆 Karma预测',
      relatedPosts: '💡 相关推荐',
      summarize: '📋 帖子总结',
      // Data Enhancement
      background: '📚 背景知识',
      linkPreview: '🔗 链接预览',
      newsVerify: '📰 新闻验证',
      termExplain: '🧠 术语解释',
      contextTrack: '📖 上下文追踪',
      keywords: '🏷️ 关键词',
      // Community Insights
      userProfile: '👤 用户画像',
      crossCompare: '🌐 跨社区对比',
      moodTrack: '📊 情绪追踪',
      hotRadar: '🔥 热点雷达',
      kolIdentify: '🎪 意见领袖',
      stats: '📈 评论统计',
      // Personalization
      customStyle: '🎨 风格摘要',
      smartAlert: '🔔 智能提醒',
      readHistory: '📋 历史分析',
      contentFilter: '🚫 内容过滤',
      hotOpinions: '💎 热门观点',
      // Advanced Interaction
      voiceRead: '🗣️ 语音播报',
      multiLang: '🌍 多语翻译',
      dataExport: '📤 数据导出',
      discussion: '💭 讨论要点'
    };

    let html = this.renderResult(feature, result);
    this.showResult(titles[feature] || feature, html);
  }

  renderResult(feature, result) {
    if (result.error) {
      return `<div class="summary-item"><p>${result.raw || result.error}</p></div>`;
    }

    switch (feature) {
      case 'smartTldr':
        return `
          <div class="summary-item"><p>${result.tldr}</p></div>
          <div class="stats-grid">
            <div class="stat-item"><div class="stat-value">${result.readTime}</div><div class="stat-label">分钟阅读</div></div>
            <div class="stat-item"><div class="stat-value">${result.difficulty}</div><div class="stat-label">难度</div></div>
            <div class="stat-item"><div class="stat-value">${result.mood}</div><div class="stat-label">情绪</div></div>
          </div>`;

      case 'factCheck':
        return `
          <div class="summary-item"><h4>可信度: ${result.overallCredibility}%</h4></div>
          ${result.claims?.map(c => `
            <div class="fact-item ${c.verdict}">
              <div class="fact-claim">${c.claim}</div>
              <div class="fact-verdict ${c.verdict}">${c.verdict === 'verified' ? '✓ 已核实' : c.verdict === 'questionable' ? '⚠ 存疑' : '✗ 可能不实'} (${c.confidence}%)</div>
              <p style="font-size:11px;color:rgba(255,255,255,0.6);margin-top:4px">${c.reason}</p>
            </div>
          `).join('') || ''}
          <div class="summary-item"><h4>建议</h4><p>${result.suggestion}</p></div>`;

      case 'trendPredict':
        return `
          <div class="trend-meter"><div class="trend-level" style="width:${result.currentHeat}%"></div></div>
          <p style="text-align:center;margin-bottom:10px">当前热度: ${result.currentHeat}% → 预测峰值: ${result.predictedPeak}%</p>
          <div class="stats-grid">
            <div class="stat-item"><div class="stat-value">${result.viralPotential}</div><div class="stat-label">病毒潜力</div></div>
            <div class="stat-item"><div class="stat-value">${result.timeToTopeak}</div><div class="stat-label">达到峰值</div></div>
          </div>
          <div class="trend-factors">
            ${result.factors?.map(f => `<span class="trend-factor ${f.impact}">${f.factor}: ${f.weight}%</span>`).join('') || ''}
          </div>`;

      case 'sarcasmDetect':
        return `
          <div class="summary-item"><h4>讽刺程度: ${result.sarcasmLevel}%</h4><p>整体语气: ${result.dominantTone}</p></div>
          ${result.examples?.map(e => `
            <div class="opinion-item">
              <div class="votes">${e.type === 'sarcasm' ? '🎭' : e.type === 'irony' ? '🔄' : e.type === 'joke' ? '😄' : '💬'} ${e.type}</div>
              <div class="text">"${e.text}"</div>
              <p style="font-size:11px;color:rgba(255,255,255,0.5);margin-top:4px">${e.explanation}</p>
            </div>
          `).join('') || ''}
          <div class="summary-item"><h4>阅读提示</h4><p>${result.readingTip}</p></div>`;

      case 'botDetect':
        return `
          <div class="summary-item"><h4>Bot活动指数: ${result.overallBotActivity}%</h4></div>
          ${result.suspiciousAccounts?.map(a => `
            <div class="bot-item">
              <span class="bot-name">u/${a.username}</span>
              <span class="bot-score ${a.botProbability}">${a.botProbability === 'high' ? '⚠️ 高' : a.botProbability === 'medium' ? '⚡ 中' : '✓ 低'}</span>
            </div>
          `).join('') || '<p>未发现可疑账户</p>'}
          <div class="summary-item"><p>${result.summary}</p></div>`;

      case 'argumentMap':
        return `
          <div class="argument-node main"><div class="argument-type">主要论点</div><p>${result.mainArgument}</p></div>
          ${result.supportingPoints?.map(p => `<div class="argument-node support"><div class="argument-type">✓ 支持 (${p.strength}%)</div><p>${p.point}</p></div>`).join('') || ''}
          ${result.opposingPoints?.map(p => `<div class="argument-node oppose"><div class="argument-type">✗ 反对 (${p.strength}%)</div><p>${p.point}</p></div>`).join('') || ''}
          <div class="summary-item"><h4>共识程度: ${result.consensus}</h4><p>核心争议: ${result.keyDebate}</p></div>`;

      case 'sentiment':
        return `
          <div class="sentiment-bar">
            <div class="sentiment-positive" style="width:${result.positive}%"></div>
            <div class="sentiment-neutral" style="width:${result.neutral}%"></div>
            <div class="sentiment-negative" style="width:${result.negative}%"></div>
          </div>
          <div class="sentiment-legend">
            <span><span class="dot" style="background:#10b981"></span> ${result.positive}%</span>
            <span><span class="dot" style="background:#f59e0b"></span> ${result.neutral}%</span>
            <span><span class="dot" style="background:#ef4444"></span> ${result.negative}%</span>
          </div>
          <div class="summary-item"><h4>主要情绪: ${result.dominantEmotion}</h4><p>${result.summary}</p></div>`;

      case 'controversy':
        return `
          <div class="controversy-meter"><div class="controversy-level" style="width:${result.controversyLevel}%"></div></div>
          <p style="text-align:center">争议程度: ${result.controversyLevel}% | 极化: ${result.polarization}</p>
          <div class="keywords-container" style="margin:10px 0">
            ${result.topics?.map(t => `<span class="keyword-tag">${t}</span>`).join('') || ''}
          </div>
          <div class="summary-item"><p>${result.summary}</p></div>`;

      case 'stats':
        return `
          <div class="stats-grid">
            <div class="stat-item"><div class="stat-value">${result.totalComments}</div><div class="stat-label">评论数</div></div>
            <div class="stat-item"><div class="stat-value">${result.avgScore}</div><div class="stat-label">平均分</div></div>
            <div class="stat-item"><div class="stat-value">${result.maxScore}</div><div class="stat-label">最高分</div></div>
            <div class="stat-item"><div class="stat-value">${result.uniqueAuthors}</div><div class="stat-label">参与者</div></div>
            <div class="stat-item"><div class="stat-value">${result.avgLength}</div><div class="stat-label">平均字数</div></div>
            <div class="stat-item"><div class="stat-value">${result.engagementRate}%</div><div class="stat-label">互动率</div></div>
          </div>`;

      case 'keywords':
        return `
          <div class="keywords-container">${result.keywords?.map(k => `<span class="keyword-tag">${k}</span>`).join('') || ''}</div>
          <div class="summary-item" style="margin-top:10px"><h4>主题</h4><p>${result.topics?.join(', ') || ''}</p></div>`;

      case 'hotOpinions':
        return result.opinions?.map(o => `
          <div class="opinion-item">
            <div class="votes">👍 ${o.votes}</div>
            <div class="text">${o.text}</div>
          </div>
        `).join('') || '';

      case 'userProfile':
        return result.profiles?.map(p => `
          <div class="profile-card">
            <div class="profile-header">
              <div class="profile-avatar">👤</div>
              <div class="profile-name">u/${p.username}</div>
            </div>
            <p style="font-size:12px;margin-bottom:8px">${p.style}</p>
            <div class="profile-tags">
              ${p.expertise?.map(e => `<span class="profile-tag">${e}</span>`).join('') || ''}
              <span class="profile-tag">${p.sentiment}</span>
              <span class="profile-tag">影响力: ${p.influence}</span>
            </div>
          </div>
        `).join('') || '';

      case 'kolIdentify':
        return `
          ${result.kols?.map((k, i) => `
            <div class="kol-item">
              <div class="kol-rank">${i + 1}</div>
              <div class="kol-info">
                <div class="kol-name">u/${k.username}</div>
                <div class="kol-influence">${k.role} · 影响力 ${k.influenceScore}%</div>
              </div>
            </div>
          `).join('') || ''}
          <div class="summary-item"><p>${result.communityDynamics}</p></div>`;

      case 'multiLang':
        return `
          <div class="summary-item"><h4>标题</h4><p>${result.title}</p></div>
          <div class="summary-item"><h4>内容</h4><p>${result.content || '无正文'}</p></div>
          <div class="summary-item"><h4>热门评论</h4>
            ${result.comments?.map(c => `<div class="translation-item"><div class="translated">${c}</div></div>`).join('') || ''}
          </div>`;

      case 'dataExport':
        return `
          <div class="export-options">
            ${result.formats?.map(f => `
              <button class="export-btn" onclick="window.redditAI.doExport('${f.name}')">
                <span class="icon">${f.icon}</span>
                <span class="label">${f.name}</span>
              </button>
            `).join('') || ''}
          </div>
          <div class="summary-item" style="margin-top:10px"><h4>预览</h4><pre style="font-size:10px;overflow:auto;max-height:100px">${result.preview}</pre></div>`;

      case 'voiceRead':
        return `
          <div class="summary-item">
            <h4>状态: ${result.status === 'playing' ? '🔊 正在播放' : '❌ 不支持'}</h4>
            <p>${result.message || result.text || ''}</p>
            ${result.tip ? `<p style="font-size:11px;color:rgba(255,255,255,0.5);margin-top:8px">${result.tip}</p>` : ''}
          </div>`;

      case 'discussion':
        return `
          <div class="summary-item"><h4>主要讨论点</h4><ul>${result.points?.map(p => `<li>${p}</li>`).join('') || ''}</ul></div>
          <div class="summary-item"><h4>共识</h4><p>${result.consensus}</p></div>
          <div class="summary-item"><h4>分歧</h4><p>${result.disagreement}</p></div>
          ${result.actionItems?.length ? `<div class="summary-item"><h4>建议</h4><ul>${result.actionItems.map(a => `<li>${a}</li>`).join('')}</ul></div>` : ''}`;

      default:
        // Generic JSON display
        if (typeof result === 'object') {
          return `<div class="summary-item"><pre style="font-size:11px;white-space:pre-wrap">${JSON.stringify(result, null, 2)}</pre></div>`;
        }
        return `<div class="summary-item"><p>${result}</p></div>`;
    }
  }

  showResult(title, html) {
    document.getElementById('result-title').textContent = title;
    document.getElementById('result-content').innerHTML = html;
  }

  async copyResult() {
    const content = document.getElementById('result-content').innerText;
    await navigator.clipboard.writeText(content);
    const btn = document.getElementById('copy-result');
    btn.textContent = '✓';
    setTimeout(() => btn.textContent = '📋', 1500);
  }

  speakResult() {
    const content = document.getElementById('result-content').innerText;
    if ('speechSynthesis' in window) {
      speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(content.slice(0, 500));
      utterance.lang = this.settings.language === 'zh-CN' ? 'zh-CN' : 'en-US';
      speechSynthesis.speak(utterance);
    }
  }

  doExport(format) {
    const data = {
      post: this.pageData,
      stats: this.calculateStats(),
      exportTime: new Date().toISOString()
    };

    let content, filename, type;

    switch (format) {
      case 'JSON':
        content = JSON.stringify(data, null, 2);
        filename = 'reddit-export.json';
        type = 'application/json';
        break;
      case 'Markdown':
        content = this.toMarkdown(data);
        filename = 'reddit-export.md';
        type = 'text/markdown';
        break;
      case 'CSV':
        content = `Title,Subreddit,Score,Comments\n"${data.post.title}",${data.post.subreddit},${data.post.score},${data.post.comments.length}`;
        filename = 'reddit-export.csv';
        type = 'text/csv';
        break;
      default:
        return;
    }

    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }
}

// Initialize
window.redditAI = new RedditAIPro();
