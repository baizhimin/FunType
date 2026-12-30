// 生成 internal/data/content.json
// 用法: node tools/build_content.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { pinyin, customPinyin } from "pinyin-pro";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");

// ---- 多音字人工校正（pinyin-pro 词库覆盖不到或语境特殊的） ----
customPinyin({
  "不觉晓": "bù jué xiǎo",
  "更上一层楼": "gèng shàng yī céng lóu",
  "谁知盘中餐": "shuí zhī pán zhōng cān",
  "处处闻啼鸟": "chù chù wén tí niǎo",
  "花落知多少": "huā luò zhī duō shǎo",
  "夜来风雨声": "yè lái fēng yǔ shēng",
  "春眠不觉晓": "chūn mián bù jué xiǎo",
  "锄禾日当午": "chú hé rì dāng wǔ",
  "汗滴禾下土": "hàn dī hé xià tǔ",
  "粒粒皆辛苦": "lì lì jiē xīn kǔ",
  "举头望明月": "jǔ tóu wàng míng yuè",
  "低头思故乡": "dī tóu sī gù xiāng",
  "疑是地上霜": "yí shì dì shàng shuāng",
  "床前明月光": "chuáng qián míng yuè guāng",
  "白日依山尽": "bái rì yī shān jìn",
  "黄河入海流": "huáng hé rù hǎi liú",
  "欲穷千里目": "yù qióng qiān lǐ mù",
  "读书破万卷": "dú shū pò wàn juàn",
  "下笔如有神": "xià bǐ rú yǒu shén",
  "千里之行": "qiān lǐ zhī xíng",
  "始于足下": "shǐ yú zú xià",
  "不积跬步": "bù jī kuǐ bù",
  "无以至千里": "wú yǐ zhì qiān lǐ",
  "不积小流": "bù jī xiǎo liú",
  "无以成江海": "wú yǐ chéng jiāng hǎi",
  "一蹴而就": "yī cù ér jiù",
  "好学": "hào xué",
  "长大": "zhǎng dà",
  "成长": "chéng zhǎng",
  "重新": "chóng xīn",
  "重复": "chóng fù",
  "重要": "zhòng yào",
  "重量": "zhòng liàng",
  "银行": "yín háng",
  "行业": "háng yè",
  "行列": "háng liè",
  "快乐": "kuài lè",
  "音乐": "yīn yuè",
  "乐器": "yuè qì",
  "觉得": "jué de",
  "感觉": "gǎn jué",
  "睡觉": "shuì jiào",
  "教师": "jiào shī",
  "教育": "jiào yù",
  "教室": "jiào shì",
  "教书": "jiāo shū",
  "为了": "wèi le",
  "为什么": "wèi shén me",
  "以为": "yǐ wéi",
  "成为": "chéng wéi",
  "认为": "rèn wéi",
  "因为": "yīn wèi",
  "地方": "dì fang",
  "地球": "dì qiú",
  "土地": "tǔ dì",
  "得到": "dé dào",
  "获得": "huò dé",
  "必须": "bì xū",
  "需要": "xū yào",
  "处理": "chǔ lǐ",
  "到处": "dào chù",
  "相处": "xiāng chǔ",
  "长处": "cháng chù",
  "数一数二": "shǔ yī shǔ èr",
  "数不胜数": "shǔ bù shèng shǔ",
  "参差不齐": "cēn cī bù qí",
  "强词夺理": "qiǎng cí duó lǐ",
  "称心如意": "chèn xīn rú yì",
  "情不自禁": "qíng bù zì jīn",
  "忍俊不禁": "rěn jùn bù jīn",
  "自怨自艾": "zì yuàn zì yì",
  "一曝十寒": "yī pù shí hán",
  "图穷匕见": "tú qióng bǐ xiàn",
  "博闻强识": "bó wén qiáng zhì",
  "好逸恶劳": "hào yì wù láo",
  "深恶痛绝": "shēn wù tòng jué",
  "载歌载舞": "zài gē zài wǔ",
  "载入史册": "zǎi rù shǐ cè",
  "千载难逢": "qiān zǎi nán féng",
  "一年半载": "yī nián bàn zǎi",
  "曲高和寡": "qǔ gāo hè guǎ",
  "阳春白雪": "yáng chūn bái xuě",
  "下里巴人": "xià lǐ bā rén",
  "高山流水": "gāo shān liú shuǐ",
  "调虎离山": "diào hǔ lí shān",
  "风调雨顺": "fēng tiáo yǔ shùn",
  "调查研究": "diào chá yán jiū",
  "朝气蓬勃": "zhāo qì péng bó",
  "只争朝夕": "zhǐ zhēng zhāo xī",
  "朝夕相处": "zhāo xī xiāng chǔ",
  "朝思暮想": "zhāo sī mù xiǎng",
  "百折不挠": "bǎi zhé bù náo",
  "磨杵成针": "mó chǔ chéng zhēn",
  "铁杵磨针": "tiě chǔ mó zhēn",
  "锲而不舍": "qiè ér bù shě",
  "舍己为人": "shě jǐ wèi rén",
  "退避三舍": "tuì bì sān shè",
  "茅塞顿开": "máo sè dùn kāi",
  "闭塞": "bì sè",
  "敷衍塞责": "fū yǎn sè zé",
  "斗转星移": "dǒu zhuǎn xīng yí",
  "转弯": "zhuǎn wān",
  "转身": "zhuǎn shēn",
  "转移": "zhuǎn yí",
  "转动": "zhuàn dòng",
  "果实累累": "guǒ shí léi léi",
  "硕果累累": "shuò guǒ léi léi",
  "罪行累累": "zuì xíng lěi lěi",
  "成绩": "chéng jì",
  "似的": "shì de",
  "钥匙": "yào shi",
  "干脆": "gān cuì",
  "干燥": "gān zào",
  "干部": "gàn bù",
  "干活": "gàn huó",
  "树干": "shù gàn",
  "强干": "qiáng gàn",
  "看管": "kān guǎn",
  "看守": "kān shǒu",
  "看见": "kàn jiàn",
  "看书": "kàn shū",
  "好奇": "hào qí",
  "爱好": "ài hào",
  "好客": "hào kè",
  "好胜": "hào shèng",
  "好像": "hǎo xiàng",
  "美好": "měi hǎo",
  "难处": "nán chù",
  "灾难": "zāi nàn",
  "患难": "huàn nàn",
  "责难": "zé nàn",
  "空地": "kòng dì",
  "空白": "kòng bái",
  "有空": "yǒu kòng",
  "天空": "tiān kōng",
  "空气": "kōng qì",
  "中意": "zhòng yì",
  "中奖": "zhòng jiǎng",
  "百发百中": "bǎi fā bǎi zhòng",
  "中间": "zhōng jiān",
  "中国": "zhōng guó",
  "应当": "yīng dāng",
  "应该": "yīng gāi",
  "答应": "dā ying",
  "回答": "huí dá",
  "答案": "dá àn",
  "的确": "dí què",
  "目的": "mù dì",
  "温和": "wēn hé",
  "暖和": "nuǎn huo",
  "和平": "hé píng",
  "和气": "hé qi",
  "温和可亲": "wēn hé kě qīn",
  "曲解": "qū jiě",
  "弯曲": "wān qū",
  "歌曲": "gē qǔ",
  "戏曲": "xì qǔ",
  "便宜": "pián yi",
  "方便": "fāng biàn",
  "便利": "biàn lì",
  "分别": "fēn bié",
  "分外": "fèn wài",
  "充分": "chōng fèn",
  "养分": "yǎng fèn",
  "成分": "chéng fèn",
  "兴奋": "xīng fèn",
  "高兴": "gāo xìng",
  "兴趣": "xìng qù",
  "行家": "háng jia",
  "行走": "xíng zǒu",
  "旅行": "lǚ xíng",
  "行动": "xíng dòng",
  "行为": "xíng wéi",
  "着落": "zhuó luò",
  "着急": "zháo jí",
  "睡着": "shuì zháo",
  "看着": "kàn zhe",
  "接着": "jiē zhe",
  "着急上火": "zháo jí shàng huǒ",
  "宝藏": "bǎo zàng",
  "躲藏": "duǒ cáng",
  "藏书": "cáng shū",
  "西藏": "xī zàng",
  "曾經": "céng jīng",
  "曾经": "céng jīng",
  "曾孙": "zēng sūn",
  "会计": "kuài jì",
  "会议": "huì yì",
  "会儿": "huìr",
  "创伤": "chuāng shāng",
  "创造": "chuàng zào",
  "创新": "chuàng xīn",
  "重担": "zhòng dàn",
  "担心": "dān xīn",
  "担任": "dān rèn",
  "重担在肩": "zhòng dàn zài jiān",
  "弹琴": "tán qín",
  "子弹": "zǐ dàn",
  "弹性": "tán xìng",
  "反弹": "fǎn tán",
  "笼罩": "lǒng zhào",
  "笼子": "lóng zi",
  "牢笼": "láo lóng",
  "乘风破浪": "chéng fēng pò làng",
  "千乘之国": "qiān shèng zhī guó",
  "称职": "chèn zhí",
  "称赞": "chēng zàn",
  "名称": "míng chēng",
  "对称": "duì chèn",
  "薄雾": "bó wù",
  "薄弱": "bó ruò",
  "单薄": "dān bó",
  "薄饼": "báo bǐng",
  "厚薄": "hòu báo",
  "剥皮": "bāo pí",
  "剥削": "bō xuē",
  "剥落": "bō luò",
  "露面": "lòu miàn",
  "露水": "lù shuǐ",
  "暴露": "bào lù",
  "披露": "pī lù",
  "血淋淋": "xiě lín lín",
  "血液": "xuè yè",
  "血气方刚": "xuè qì fāng gāng",
  "角色": "jué sè",
  "角度": "jiǎo dù",
  "角落": "jiǎo luò",
  "主角": "zhǔ jué",
  "配角": "pèi jué",
  "倔强": "jué jiàng",
  "勉强": "miǎn qiǎng",
  "强人所难": "qiǎng rén suǒ nán",
  "自强不息": "zì qiáng bù xī",
  "发人深省": "fā rén shēn xǐng",
  "反省": "fǎn xǐng",
  "省吃俭用": "shěng chī jiǎn yòng",
  "节省": "jié shěng",
  "省份": "shěng fèn",
  "降龙伏虎": "xiáng lóng fú hǔ",
  "投降": "tóu xiáng",
  "下降": "xià jiàng",
  "降落": "jiàng luò",
  "有朝一日": "yǒu zhāo yī rì",
  "辗转反侧": "zhǎn zhuǎn fǎn cè",
  "一针见血": "yī zhēn jiàn xiě",
  "装模作样": "zhuāng mú zuò yàng",
  "长出": "zhǎng chū",
  "长出了": "zhǎng chū le",
});

const texts = JSON.parse(fs.readFileSync(path.join(__dirname, "content", "texts.json"), "utf8"));
const rawIdioms = JSON.parse(fs.readFileSync(path.join(__dirname, "idiom_raw.json"), "utf8"));
const idiomList = fs
  .readFileSync(path.join(__dirname, "content", "idioms.txt"), "utf8")
  .split(/\r?\n/)
  .map((s) => s.trim())
  .filter((s) => s.length > 0);
const expOverrides = JSON.parse(
  fs.readFileSync(path.join(__dirname, "content", "idiom_exp_overrides.json"), "utf8")
);

const isChinese = (ch) => /[\u4e00-\u9fa5]/.test(ch);
const isPunct = (ch) => /[\u3000-\u303f\uff00-\uffef\u2018-\u201d\u2014\u2026,.!?;:'"()\[\]]/.test(ch);

/** 把中文文本拆成单元: {c: 原字符, p: 带调拼音, k: 打字用的无声调拼音(ü->v)} */
function toUnits(text) {
  const toned = pinyin(text, { type: "array" });
  const plain = pinyin(text, { type: "array", toneType: "none", v: true });
  const chars = Array.from(text);
  const units = [];
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    if (isChinese(ch)) {
      units.push({ c: ch, p: toned[i] || "", k: (plain[i] || "").toLowerCase() });
    } else {
      units.push({ c: ch, p: "", k: "" });
    }
  }
  return units;
}

/** 拼音模式的目标串：每个汉字一个音节，音节之间加空格，标点跳过 */
function pinyinTarget(units) {
  const parts = [];
  for (const u of units) {
    if (u.k) parts.push(u.k);
  }
  return parts.join(" ");
}

function packText(text) {
  const units = toUnits(text);
  return { t: text, units };
}

/** 清洗数据集文本：～ 还原为成语本身；出处补回丢失的起始引号 */
function cleanSource(s, word, fixQuote = false) {
  let out = (s || "").trim();
  if (!out || out === "无") return "";
  out = out.replace(/～/g, word);
  // 数据集残留的乱码与错字
  out = out
    .replace(/◇/g, "。")
    .replace(/↑狸/g, "狐狸")
    .replace(/忪懈/g, "松懈")
    .replace(/忪/g, "松");
  if (fixQuote && out.includes("》") && !out.includes("“")) {
    // 数据集把引号全部丢了：书名号后面补回起始引号，必要时在结尾补一个收尾引号
    out = out.replace(/》([^“”])/g, "》“$1");
    const opens = (out.match(/“/g) || []).length;
    const closes = (out.match(/”/g) || []).length;
    if (opens > closes) out += "”";
  }
  return out;
}

// ---------- 成语 ----------
const idiomMap = new Map();
for (const it of rawIdioms) {
  if (!idiomMap.has(it.word)) idiomMap.set(it.word, it);
}

const seen = new Set();
const idioms = [];
const dropped = [];
for (const w of idiomList) {
  if (seen.has(w)) continue;
  seen.add(w);
  if (Array.from(w).length !== 4) {
    dropped.push({ w, why: "非四字" });
    continue;
  }
  const src = idiomMap.get(w);
  if (!src) {
    dropped.push({ w, why: "数据集无此词" });
    continue;
  }
  const exp = (src.explanation || "").trim();
  if (!exp || exp === "无") {
    dropped.push({ w, why: "无释义" });
    continue;
  }
  const units = toUnits(w);
  const der = cleanSource(src.derivation || "", w, true);
  const ex = cleanSource(src.example || "", w, false);
  idioms.push({
    w,
    units,
    exp: expOverrides[w] || cleanSource(exp, w, false),
    der: der && der !== "无" ? der : "",
    ex: ex && ex !== "无" ? ex : "",
    srcPinyin: (src.pinyin || "").trim(),
    common: true,
  });
}

const commonCount = idioms.length;

// 词典全量补充：白名单（常用）排在前面，保证第 9 关固定任务与随机池只取常用成语；
// 其余四字成语按数据集原顺序追加在后面，供“成语词典”检索。
for (const it of rawIdioms) {
  const w = (it.word || "").trim();
  if (!w || seen.has(w)) continue;
  if (!/^[\u4e00-\u9fa5]{4}$/.test(w)) continue;
  const exp = (it.explanation || "").trim();
  if (!exp || exp === "无") continue;
  seen.add(w);
  const der = cleanSource(it.derivation || "", w, true);
  const ex = cleanSource(it.example || "", w, false);
  idioms.push({
    w,
    units: toUnits(w),
    exp: expOverrides[w] || cleanSource(exp, w, false),
    der: der && der !== "无" ? der : "",
    ex: ex && ex !== "无" ? ex : "",
    common: false,
  });
}

// 校验：与数据集拼音（去声调）比对，报告不一致，便于人工复核（只核对常用成语）
const stripTone = (s) =>
  s
    .normalize("NFD")
    .replace(/u\u0308/g, "v")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ü/g, "v")
    .replace(/[^a-zA-Z0-9 ]/g, "")
    .replace(/\s+/g, " ")
    .toLowerCase()
    .trim();
const mismatches = [];
for (const it of idioms.slice(0, commonCount)) {
  const mine = it.units.map((u) => u.k).join(" ");
  const theirs = stripTone(it.srcPinyin);
  if (mine !== theirs) mismatches.push({ w: it.w, mine, theirs: it.srcPinyin });
}

// ---------- 输出 ----------
const out = {
  meta: {
    generator: "tools/build_content.mjs",
    note: "units: c=原字符 p=带调拼音 k=打字用无声调拼音(ü写作v)，标点 k 为空",
    idioms: { total: idioms.length, common: commonCount, source: "tools/idiom_raw.json" },
  },
  initials: texts.initials,
  finals: texts.finals.map((f) => ({ d: f, k: f.replace(/ü/g, "v") })),
  wholeSyllables: texts.wholeSyllables,
  syllableWords: texts.syllableWords,
  pinyinSentences: texts.pinyinSentences.map(packText),
  cnSentences: texts.cnSentences.map(packText),
  pinyinArticles: texts.pinyinArticles.map((a) => ({
    title: a.title,
    author: a.author || "",
    ...packText(a.text),
  })),
  cnArticles: texts.cnArticles.map((a) => ({ title: a.title, ...packText(a.text) })),
  words: texts.words,
  idioms: idioms.map((it) =>
    it.common
      ? { w: it.w, units: it.units, exp: it.exp, der: it.der, ex: it.ex, c: true }
      : { w: it.w, units: it.units, exp: it.exp, der: it.der, ex: it.ex }
  ),
};

const outDir = path.join(root, "internal", "data");
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, "content.json"), JSON.stringify(out));

// ---------- 复核报告 ----------
const reviewDir = path.join(__dirname, "out");
fs.mkdirSync(reviewDir, { recursive: true });
const lines = [];
lines.push(`# 成语: 常用 ${commonCount} / 白名单 ${seen.size}，词典全量 ${idioms.length}，剔除 ${dropped.length}`);
lines.push("");
lines.push(`## 剔除`);
for (const d of dropped) lines.push(`- ${d.w} (${d.why})`);
lines.push("");
lines.push("## 与数据集拼音不一致（需人工确认）");
for (const m of mismatches) lines.push(`- ${m.w}: 生成[${m.mine}] 数据集[${m.theirs}]`);
lines.push("");
lines.push("## 拼音语句");
for (const s of out.pinyinSentences) lines.push(`- ${s.t} => ${pinyinTarget(s.units)}`);
lines.push("");
lines.push("## 中文语句（IME 提示用）");
for (const s of out.cnSentences) lines.push(`- ${s.t} => ${pinyinTarget(s.units)}`);
lines.push("");
lines.push("## 拼音文章");
for (const a of out.pinyinArticles) lines.push(`- 《${a.title}》 => ${pinyinTarget(a.units)}`);
lines.push("");
lines.push("## 中文文章");
for (const a of out.cnArticles) lines.push(`- 《${a.title}》 => ${pinyinTarget(a.units)}`);
lines.push("");
lines.push("## 成语拼音（常用）");
for (const it of out.idioms.slice(0, commonCount)) lines.push(`- ${it.w} => ${pinyinTarget(it.units)}`);
fs.writeFileSync(path.join(reviewDir, "pinyin_review.txt"), lines.join("\n"), "utf8");

console.log(`成语：常用 ${commonCount}，词典全量 ${idioms.length}，白名单剔除 ${dropped.length}，拼音不一致 ${mismatches.length}`);
console.log(`语句 ${out.pinyinSentences.length}/${out.cnSentences.length}，文章 ${out.pinyinArticles.length}/${out.cnArticles.length}，词 ${out.words.length}`);
console.log(`输出: ${path.join(outDir, "content.json")}`);
console.log(`复核: ${path.join(reviewDir, "pinyin_review.txt")}`);
