const fs = require("fs");
const path = require("path");

function escapeRegExp(input) {
  return input.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function parseKeywords(content) {
  return content
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

function readKeywordsFile(filePath) {
  try {
    const content = fs.readFileSync(filePath, "utf8");
    return parseKeywords(content);
  } catch (error) {
    // 关键词文件不存在时返回空列表，避免服务启动失败
    return [];
  }
}

function createKeywordStore() {
  const filePath = path.join(__dirname, "keywords.txt");
  let keywords = readKeywordsFile(filePath);

  // 使用 watchFile 做热更新，修改 keywords.txt 后无需重启服务
  fs.watchFile(filePath, { interval: 1000 }, () => {
    keywords = readKeywordsFile(filePath);
    console.log(`[关键词热更新] 当前关键词数量: ${keywords.length}`);
  });

  return {
    getKeywords() {
      return keywords;
    },
    stop() {
      fs.unwatchFile(filePath);
    }
  };
}

function replaceSensitiveWords(text, keywords) {
  let result = text;
  for (const keyword of keywords) {
    const safeKeyword = escapeRegExp(keyword);
    const pattern = new RegExp(safeKeyword, "gi");
    result = result.replace(pattern, "*".repeat(keyword.length));
  }
  return result;
}

module.exports = {
  createKeywordStore,
  replaceSensitiveWords
};
