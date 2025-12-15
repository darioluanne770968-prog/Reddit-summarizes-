# Reddit AI Assistant

一款基于 AI 的 Chrome 浏览器扩展，帮助你快速理解和分析 Reddit 帖子内容。

## 功能特性

| 功能 | 描述 |
|------|------|
| 📝 帖子总结 | 一键总结 Reddit 帖子的主要内容 |
| 😊 情感分析 | 分析评论区整体情感倾向（正面/负面/中性） |
| 🔥 热门观点 | 提取评论区最有价值的观点 |
| 💬 讨论要点 | 总结评论区的主要讨论点、共识和分歧 |
| 🏷️ 关键词 | 从帖子和评论中提取关键词 |
| 📊 评论统计 | 统计评论数量、平均分数、分布等 |
| 🌐 评论翻译 | 一键将热门评论翻译成中文 |
| ⚡ 争议检测 | 检测帖子中的争议性内容 |

## 安装方法

### 方法一：开发者模式安装

1. 下载此项目到本地
2. 打开 Chrome 浏览器，进入 `chrome://extensions/`
3. 开启右上角的「开发者模式」
4. 点击「加载已解压的扩展程序」
5. 选择项目文件夹

### 方法二：打包安装

1. 在 `chrome://extensions/` 点击「打包扩展程序」
2. 选择项目文件夹进行打包
3. 将生成的 `.crx` 文件拖入浏览器安装

## 使用方法

1. **设置 API Key**
   - 点击扩展图标打开面板
   - 输入你的 OpenAI API Key
   - 点击「保存」

2. **分析帖子**
   - 打开任意 Reddit 帖子页面
   - 点击扩展图标
   - 选择你需要的功能（总结、情感分析等）
   - 等待 AI 分析完成

## 项目结构

```
Reddit-summarizes-/
├── manifest.json        # 扩展配置文件
├── popup/              # 弹出窗口
│   ├── popup.html
│   ├── popup.css
│   └── popup.js
├── content/            # 内容脚本
│   ├── content.js
│   └── content.css
├── background/         # 后台脚本
│   └── background.js
├── icons/              # 扩展图标
│   ├── icon16.png
│   ├── icon48.png
│   └── icon128.png
└── README.md
```

## 技术栈

- **Chrome Extension Manifest V3**
- **JavaScript (ES6+)**
- **OpenAI GPT-3.5 API**
- **HTML5 / CSS3**

## API 配置

本扩展使用 OpenAI API 进行文本分析。你需要：

1. 访问 [OpenAI Platform](https://platform.openai.com/)
2. 创建 API Key
3. 在扩展中输入你的 API Key

**注意**: API 调用会产生费用，请关注你的 API 使用量。

## 支持的 Reddit 版本

- ✅ 新版 Reddit (www.reddit.com)
- ✅ 旧版 Reddit (old.reddit.com)
- ✅ Shreddit (最新版 Reddit UI)

## 隐私说明

- 本扩展只在 Reddit 页面上运行
- 不会收集或存储你的任何个人数据
- API Key 存储在本地浏览器中
- 页面内容仅发送到 OpenAI API 进行分析

## 开发

### 本地开发

```bash
# 克隆项目
git clone <repository-url>

# 在 Chrome 中加载扩展
# 1. 打开 chrome://extensions/
# 2. 开启开发者模式
# 3. 加载已解压的扩展程序
```

### 生成图标

如果需要重新生成图标：

```bash
cd icons
node create-icons.js
```

或者在浏览器中打开 `icons/generate-icons.html` 手动下载。

## 许可证

MIT License

## 贡献

欢迎提交 Issue 和 Pull Request！

---

Made with ❤️ for Reddit users
