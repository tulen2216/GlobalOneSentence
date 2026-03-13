const test = require("node:test");
const assert = require("node:assert/strict");

const { replaceSensitiveWords } = require("../server/filter");

test("敏感词过滤：应替换匹配词", () => {
  const result = replaceSensitiveWords("这里有赌博和毒品内容", ["赌博", "毒品"]);
  assert.equal(result, "这里有**和**内容");
});

test("敏感词过滤：应忽略大小写英文词", () => {
  const result = replaceSensitiveWords("This is BAD behavior", ["bad"]);
  assert.equal(result, "This is *** behavior");
});
