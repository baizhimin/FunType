// Package curriculum 把素材组织成"关卡 -> 教学 + 练习任务"的课程体系。
package curriculum

import (
	"fmt"
	"math/rand"
	"sort"
	"strings"

	"functype/internal/data"
)

// 练习模式
const (
	ModeDrill     = "drill"     // 严格按键练习（字母/拼音字母）
	ModeRecognize = "recognize" // 键盘识别：看键帽，按对应键
	ModePinyin    = "pinyin"    // 看汉字，按拼音字母输入
	ModeIME       = "ime"       // 用输入法打中文
)

// IdiomNote 是成语卡片内容。
type IdiomNote struct {
	Word   string `json:"word"`
	Pinyin string `json:"pinyin"`
	Exp    string `json:"exp"`
	Der    string `json:"der"`
	Ex     string `json:"ex"`
}

// Segment 是练习中的一段内容。
type Segment struct {
	Text   string      `json:"text"`            // 展示文本
	Target string      `json:"target"`          // 需要键入的内容
	Units  []data.Unit `json:"units,omitempty"` // 逐字拼音（拼音/中文模式）
	Label  string      `json:"label,omitempty"` // 识别模式：键帽显示
	Key    string      `json:"key,omitempty"`   // 识别模式：期望的 KeyboardEvent.key
	Hint   string      `json:"hint,omitempty"`  // 识别模式：按键提示
	Note   *IdiomNote  `json:"note,omitempty"`  // 成语解释
}

// Task 是一个练习任务。
type Task struct {
	ID        string    `json:"id"`
	StageID   string    `json:"stageId"`
	Index     int       `json:"index"`
	Title     string    `json:"title"`
	Desc      string    `json:"desc"`
	Mode      string    `json:"mode"`
	Segments  []Segment `json:"segments"`
	CharCount int       `json:"charCount"`
	Star2CPM  int       `json:"star2Cpm"`
	Star3CPM  int       `json:"star3Cpm"`
	PassAcc   float64   `json:"passAcc"`
	Special   string    `json:"special,omitempty"`
}

// LessonSection 是教学中的一节。
type LessonSection struct {
	Heading string   `json:"heading"`
	Body    []string `json:"body"`
	Tips    []string `json:"tips,omitempty"`
}

// Lesson 是一个关卡的教学内容。
type Lesson struct {
	Title     string          `json:"title"`
	Summary   string          `json:"summary"`
	Sections  []LessonSection `json:"sections"`
	Keys      []string        `json:"keys,omitempty"`
	FingerTip string          `json:"fingerTip,omitempty"`
	Demo      []string        `json:"demo,omitempty"`
}

// Stage 是一个关卡（教学 + 若干任务）。
type Stage struct {
	ID       string `json:"id"`
	Index    int    `json:"index"`
	Title    string `json:"title"`
	Subtitle string `json:"subtitle"`
	Mode     string `json:"mode"`
	Lesson   Lesson `json:"lesson"`
	Tasks    []Task `json:"tasks"`
}

// ProgressInfo 是某个任务的进度摘要。
type ProgressInfo struct {
	Stars   int
	BestCPM float64
	BestAcc float64
}

// TaskMeta 是任务的概要（用于关卡地图）。
type TaskMeta struct {
	ID           string  `json:"id"`
	StageID      string  `json:"stageId"`
	Index        int     `json:"index"`
	Title        string  `json:"title"`
	Desc         string  `json:"desc"`
	Mode         string  `json:"mode"`
	CharCount    int     `json:"charCount"`
	SegmentCount int     `json:"segmentCount"`
	Star2CPM     int     `json:"star2Cpm"`
	Star3CPM     int     `json:"star3Cpm"`
	PassAcc      float64 `json:"passAcc"`
	Unlocked     bool    `json:"unlocked"`
	Stars        int     `json:"stars"`
	BestCPM      float64 `json:"bestCpm"`
	BestAcc      float64 `json:"bestAcc"`
}

// StageView 是关卡在地图上的展示数据。
type StageView struct {
	ID        string     `json:"id"`
	Index     int        `json:"index"`
	Title     string     `json:"title"`
	Subtitle  string     `json:"subtitle"`
	Mode      string     `json:"mode"`
	Unlocked  bool       `json:"unlocked"`
	Stars     int        `json:"stars"`
	MaxStars  int        `json:"maxStars"`
	DoneTasks int        `json:"doneTasks"`
	Tasks     []TaskMeta `json:"tasks"`
	Lesson    Lesson     `json:"lesson"`
}

// View 是整个课程地图。
type View struct {
	Stages     []StageView `json:"stages"`
	TotalStars int         `json:"totalStars"`
	MaxStars   int         `json:"maxStars"`
	DoneTasks  int         `json:"doneTasks"`
	TotalTasks int         `json:"totalTasks"`
}

// ---------- 工具 ----------

func rngFor(seed int64) *rand.Rand { return rand.New(rand.NewSource(seed)) }

func chunkRepeat(keys string, repeat int) []string {
	out := []string{}
	for _, r := range keys {
		out = append(out, strings.Repeat(string(r), repeat))
	}
	return out
}

func chunkPairs(keys string, n int, rng *rand.Rand) []string {
	rs := []rune(keys)
	out := make([]string, 0, n)
	for i := 0; i < n; i++ {
		a := rs[rng.Intn(len(rs))]
		b := rs[rng.Intn(len(rs))]
		out = append(out, string([]rune{a, b}))
	}
	return out
}

func chunkTriples(keys string, n int, rng *rand.Rand) []string {
	rs := []rune(keys)
	out := make([]string, 0, n)
	for i := 0; i < n; i++ {
		out = append(out, string([]rune{rs[rng.Intn(len(rs))], rs[rng.Intn(len(rs))], rs[rng.Intn(len(rs))]}))
	}
	return out
}

func chunkWords(words []string, n int, rng *rand.Rand) []string {
	out := make([]string, 0, n)
	if len(words) == 0 {
		return out
	}
	for i := 0; i < n; i++ {
		out = append(out, words[rng.Intn(len(words))])
	}
	return out
}

func shuffled(list []string, rng *rand.Rand) []string {
	out := append([]string(nil), list...)
	rng.Shuffle(len(out), func(i, j int) { out[i], out[j] = out[j], out[i] })
	return out
}

func filterWords(words []string, allowed string, minLen int) []string {
	set := map[rune]bool{}
	for _, r := range allowed {
		set[r] = true
	}
	seen := map[string]bool{}
	out := []string{}
	for _, w := range words {
		w = strings.ToLower(strings.TrimSpace(w))
		if w == "" || seen[w] {
			continue
		}
		rs := []rune(w)
		if len(rs) < minLen {
			continue
		}
		ok := true
		for _, r := range rs {
			if !set[r] {
				ok = false
				break
			}
		}
		if !ok {
			continue
		}
		seen[w] = true
		out = append(out, w)
	}
	sort.Strings(out)
	return out
}

func countRunes(s string) int { return len([]rune(s)) }

// chunkByChars 按目标字符量把素材切成若干组，让同一关里的任务体量逐组平缓上升。
// targets 是每组期望的字符量；最后一组自动收下剩余素材。
func chunkByChars[T any](items []T, weight func(T) int, targets []int) [][]T {
	groups := make([][]T, 0, len(targets)+1)
	if len(items) == 0 {
		return groups
	}
	i := 0
	for g, target := range targets {
		if i >= len(items) {
			break
		}
		// 给后面的组各留至少一个元素，避免提前吃光
		restGroups := len(targets) - g - 1
		start := i
		sum := 0
		for i < len(items) && sum < target && len(items)-i > restGroups {
			sum += weight(items[i])
			i++
		}
		if i > start {
			groups = append(groups, items[start:i])
		}
	}
	if i < len(items) {
		groups = append(groups, items[i:])
	}
	return groups
}

// splitSentences 按句号、感叹号、问号把整段素材切成句子。
// 文章关卡按句推进，避免一口气显示几百个字符。
func splitSentences(units []data.Unit) [][]data.Unit {
	var out [][]data.Unit
	var cur []data.Unit
	for _, u := range units {
		cur = append(cur, u)
		switch u.C {
		case "。", "！", "？":
			out = append(out, cur)
			cur = nil
		}
	}
	if len(cur) > 0 {
		out = append(out, cur)
	}
	return out
}

// sentenceItems 把一篇文章拆成逐句的素材项。
func sentenceItems(it data.TextItem) []data.TextItem {
	parts := splitSentences(it.Units)
	out := make([]data.TextItem, 0, len(parts))
	for _, p := range parts {
		var sb strings.Builder
		for _, u := range p {
			sb.WriteString(u.C)
		}
		out = append(out, data.TextItem{T: sb.String(), Units: p})
	}
	return out
}

// pinyinCharCount 统计若干素材项的拼音目标字符数（音节之间带空格，不含标点）。
func pinyinCharCount(items []data.TextItem) int {
	n := 0
	for _, it := range items {
		n += countRunes(data.PinyinTarget(it.Units))
	}
	return n
}

func pickStar(table []int, i, fallback int) int {
	if i < len(table) {
		return table[i]
	}
	return fallback
}

func newDrillTask(id, stageID string, index int, title, desc string, chunks []string, star2, star3 int) Task {
	target := strings.Join(chunks, " ")
	return Task{
		ID: id, StageID: stageID, Index: index, Title: title, Desc: desc,
		Mode:      ModeDrill,
		Segments:  []Segment{{Text: target, Target: target}},
		CharCount: countRunes(target),
		Star2CPM:  star2, Star3CPM: star3, PassAcc: 90,
	}
}

func newPinyinTask(id, stageID string, index int, title, desc string, items []data.TextItem, star2, star3 int) Task {
	segs := make([]Segment, 0, len(items))
	total := 0
	for _, it := range items {
		target := data.PinyinTarget(it.Units)
		segs = append(segs, Segment{Text: it.T, Target: target, Units: it.Units})
		total += countRunes(target)
	}
	return Task{
		ID: id, StageID: stageID, Index: index, Title: title, Desc: desc,
		Mode: ModePinyin, Segments: segs, CharCount: total,
		Star2CPM: star2, Star3CPM: star3, PassAcc: 90,
	}
}

func newIMETask(id, stageID string, index int, title, desc string, items []data.TextItem, star2, star3 int) Task {
	segs := make([]Segment, 0, len(items))
	total := 0
	for _, it := range items {
		segs = append(segs, Segment{Text: it.T, Target: it.T, Units: it.Units})
		total += countRunes(it.T)
	}
	return Task{
		ID: id, StageID: stageID, Index: index, Title: title, Desc: desc,
		Mode: ModeIME, Segments: segs, CharCount: total,
		Star2CPM: star2, Star3CPM: star3, PassAcc: 90,
	}
}

func idiomSegment(it data.Idiom) Segment {
	return Segment{
		Text: it.W, Target: it.W, Units: it.Units,
		Note: &IdiomNote{
			Word:   it.W,
			Pinyin: data.TonedPinyin(it.Units),
			Exp:    it.Exp,
			Der:    it.Der,
			Ex:     it.Ex,
		},
	}
}

func newIdiomTask(id, stageID string, index int, title, desc string, idioms []data.Idiom, star2, star3 int) Task {
	segs := make([]Segment, 0, len(idioms))
	total := 0
	for _, it := range idioms {
		segs = append(segs, idiomSegment(it))
		total += countRunes(it.W)
	}
	return Task{
		ID: id, StageID: stageID, Index: index, Title: title, Desc: desc,
		Mode: ModeIME, Segments: segs, CharCount: total,
		Star2CPM: star2, Star3CPM: star3, PassAcc: 90,
	}
}

type keyPrompt struct{ label, key, hint string }

func newRecognizeTask(id, stageID string, index int, title, desc string, prompts []keyPrompt, star2, star3 int) Task {
	segs := make([]Segment, 0, len(prompts))
	for _, p := range prompts {
		segs = append(segs, Segment{Text: p.label, Target: p.key, Label: p.label, Key: p.key, Hint: p.hint})
	}
	return Task{
		ID: id, StageID: stageID, Index: index, Title: title, Desc: desc,
		Mode: ModeRecognize, Segments: segs, CharCount: len(prompts),
		Star2CPM: star2, Star3CPM: star3, PassAcc: 90,
	}
}

// ---------- 键盘识别题库 ----------

var shiftedDigits = []struct {
	label, hint string
}{
	{"!", "Shift + 1"}, {"@", "Shift + 2"}, {"#", "Shift + 3"}, {"$", "Shift + 4"},
	{"%", "Shift + 5"}, {"^", "Shift + 6"}, {"&", "Shift + 7"}, {"*", "Shift + 8"},
	{"(", "Shift + 9"}, {")", "Shift + 0"}, {"_", "Shift + -"}, {"+", "Shift + ="},
}

var punctuationKeys = []struct {
	label, hint string
}{
	{",", "逗号键（右手无名指）"}, {".", "句号键（右手无名指）"}, {"/", "问号键（右手小指）"},
	{";", "分号键（右手无名指）"}, {"'", "引号键（右手小指）"}, {"[", "左方括号（右手小指）"},
	{"]", "右方括号（右手小指）"}, {"\\", "反斜杠（右手小指）"}, {"-", "减号键（右手小指）"},
	{"=", "等号键（右手小指）"}, {"`", "波浪号键（左手小指）"},
}

var specialKeys = []struct {
	label, key, hint string
}{
	{"空格", " ", "空格键（拇指）"},
	{"回车", "Enter", "回车键（右手小指）"},
	{"退格", "Backspace", "退格键（右手小指）"},
	{"Tab", "Tab", "Tab 键（左手小指）"},
}

// ---------- 课程构建 ----------

// Build 生成全部关卡。
func Build(c *data.Content) []Stage {
	stages := []Stage{}
	stages = append(stages, stageFinger(c))
	stages = append(stages, stageTopRow(c))
	stages = append(stages, stageBottomRow(c))
	stages = append(stages, stageRecognize())
	stages = append(stages, stagePinyinLetters(c))
	stages = append(stages, stagePinyinSentences(c))
	stages = append(stages, stagePinyinArticles(c))
	stages = append(stages, stageIMESentences(c))
	stages = append(stages, stageIdioms(c))
	stages = append(stages, stageIMEArticles(c))
	for i := range stages {
		stages[i].Index = i + 1
		stages[i].ID = fmt.Sprintf("s%d", i+1)
		for j := range stages[i].Tasks {
			stages[i].Tasks[j].StageID = stages[i].ID
			stages[i].Tasks[j].Index = j + 1
			stages[i].Tasks[j].ID = fmt.Sprintf("%d-%d", i+1, j+1)
		}
	}
	return stages
}

// 第 1 关：基准键位
func stageFinger(c *data.Content) Stage {
	home := "asdfghjkl;"
	homeWords := filterWords(c.Words, home, 3)
	rng := rngFor(11)

	t1 := newDrillTask("", "", 0, "食指与中指", "F J D K 四个键，先找到食指和中指的位置",
		append(chunkRepeat("fjdk", 4), chunkPairs("fjdk", 20, rng)...), 60, 100)
	t2 := newDrillTask("", "", 0, "基准八键", "A S D F J K L ; 八个基准键位",
		append(append(chunkRepeat("asdfjkl;", 4), chunkPairs("asdfjkl;", 20, rng)...), chunkTriples("asdfjkl;", 10, rng)...), 60, 100)
	t3 := newDrillTask("", "", 0, "食指延伸 G H", "食指左右各伸一格：F 左边是 G，J 右边是 H",
		append(append(chunkRepeat("gh", 4), chunkPairs("fghj", 16, rng)...), chunkWords(homeWords, 14, rng)...), 65, 105)
	t4 := newDrillTask("", "", 0, "基准键单词", "只用基准键位能打出的英文单词",
		chunkWords(homeWords, 26, rng), 65, 105)

	return Stage{
		Title:    "基准键位",
		Subtitle: "坐姿、手位与八个基准键",
		Mode:     ModeDrill,
		Lesson: Lesson{
			Title:   "第一课：把手指放到基准键位上",
			Summary: "打字的第一步不是追求速度，而是让每个手指记住自己负责的键。",
			Sections: []LessonSection{
				{
					Heading: "坐姿",
					Body: []string{
						"身体坐正，双脚平放，肩膀放松。上臂自然下垂，肘部靠近身体，手腕放平，不要悬空也不要塌在桌沿上。",
						"屏幕距离眼睛大约 50 厘米，视线略微向下。椅子高度以手肘和键盘大致平齐为宜。",
					},
				},
				{
					Heading: "基准键位",
					Body: []string{
						"键盘中间那一排的 A S D F 和 J K L ; 八个键叫做基准键位。",
						"左手小指、无名指、中指、食指分别放在 A、S、D、F 上；右手食指、中指、无名指、小指分别放在 J、K、L、; 上。",
						"F 和 J 两个键上各有一个小凸起，闭着眼也能摸到，它们是双手食指的“家”。",
					},
					Tips: []string{"大拇指自然放在空格键上，通常用右手拇指击打空格。"},
				},
				{
					Heading: "手指分工",
					Body: []string{
						"每个手指负责自己那一列的键：左手小指管 A 和它上下的键，无名指管 S，中指管 D，食指管 F 和它左边的 G。",
						"右手食指管 J 和它右边的 H，中指管 K，无名指管 L，小指管 ; 。",
						"击完任何一个键，手指都要立刻回到基准键位，这样下一次击键才不会找错位置。",
					},
				},
				{
					Heading: "击键要领",
					Body: []string{
						"用指尖轻击，不要用整个手指去按。击键要快、有弹性，按下去马上松开，不要一直按住。",
						"眼睛看着屏幕，不要低头看键盘。刚开始慢一点没关系，准确比速度重要。",
					},
					Tips: []string{"手腕不要抬起来，手指自然弯曲成拱形。", "不要用小指去够远处的键，让对应的手指去按。"},
				},
			},
			Keys:      []string{"a", "s", "d", "f", "g", "h", "j", "k", "l", ";"},
			FingerTip: "左手：小指 A、无名指 S、中指 D、食指 F/G；右手：食指 J/H、中指 K、无名指 L、小指 ;",
			Demo:      []string{"f", "j", "d", "k", "s", "l", "a", ";", "g", "h"},
		},
		Tasks: []Task{t1, t2, t3, t4},
	}
}

// 第 2 关：上排键位
func stageTopRow(c *data.Content) Stage {
	top := "qwertyuiop"
	both := "asdfghjkl;" + top
	words := filterWords(c.Words, both, 3)
	rng := rngFor(22)

	t1 := newDrillTask("", "", 0, "上排单键", "Q W E R T Y U I O P 十个上排键",
		append(chunkRepeat(top, 4), chunkPairs(top, 20, rng)...), 70, 110)
	t2 := newDrillTask("", "", 0, "上排与基准组合", "上排键和基准键混合，练习手指的伸缩",
		append(chunkPairs(both, 24, rng), chunkTriples(both, 12, rng)...), 70, 110)
	t3 := newDrillTask("", "", 0, "上排单词", "只用上排和基准键能打出的单词",
		chunkWords(words, 26, rng), 75, 115)

	return Stage{
		Title:    "上排键位",
		Subtitle: "Q W E R T Y U I O P",
		Mode:     ModeDrill,
		Lesson: Lesson{
			Title:   "第二课：手指向上伸一格",
			Summary: "上排键不需要移动手掌，只要对应的手指向上伸一格，击完立刻回到基准键位。",
			Sections: []LessonSection{
				{
					Heading: "上排键的分工",
					Body: []string{
						"左手：小指 Q、无名指 W、中指 E、食指 R 和 T。",
						"右手：食指 Y 和 U、中指 I、无名指 O、小指 P。",
					},
				},
				{
					Heading: "击键方式",
					Body: []string{
						"手指是“伸出去”而不是“移过去”：只有负责这个键的手指动，手腕和手掌保持不动。",
						"击完键立刻回到基准键位。回位这个动作和击键本身一样重要。",
					},
					Tips: []string{"容易错的键：R 和 T 离得很近，注意食指要分清；Y 和 U 由右手食指负责。"},
				},
			},
			Keys:      []string{"q", "w", "e", "r", "t", "y", "u", "i", "o", "p"},
			FingerTip: "左手：小指 Q、无名指 W、中指 E、食指 R/T；右手：食指 Y/U、中指 I、无名指 O、小指 P",
			Demo:      []string{"q", "w", "e", "r", "t", "y", "u", "i", "o", "p"},
		},
		Tasks: []Task{t1, t2, t3},
	}
}

// 第 3 关：下排键位
func stageBottomRow(c *data.Content) Stage {
	bottom := "zxcvbnm"
	all := "abcdefghijklmnopqrstuvwxyz"
	words := filterWords(c.Words, all, 3)
	rng := rngFor(33)

	t1 := newDrillTask("", "", 0, "下排单键", "Z X C V B N M 七个下排键",
		append(append(chunkRepeat(bottom, 4), chunkPairs(bottom, 18, rng)...), chunkTriples(bottom, 8, rng)...), 80, 120)
	t2 := newDrillTask("", "", 0, "三排混合", "上中下三排字母混合，练习手指的上下移动",
		append(chunkPairs(all, 24, rng), chunkTriples(all, 12, rng)...), 80, 120)
	t3 := newDrillTask("", "", 0, "全字母单词", "常见英文单词，巩固全部字母键",
		chunkWords(words, 30, rng), 85, 125)

	return Stage{
		Title:    "下排键位",
		Subtitle: "Z X C V B N M 与全字母",
		Mode:     ModeDrill,
		Lesson: Lesson{
			Title:   "第三课：手指向下伸一格",
			Summary: "下排键离基准键位稍远，是最容易按错的一排。击键后一定要回位。",
			Sections: []LessonSection{
				{
					Heading: "下排键的分工",
					Body: []string{
						"左手：小指 Z、无名指 X、中指 C、食指 V 和 B。",
						"右手：食指 N 和 M。",
					},
				},
				{
					Heading: "常见问题",
					Body: []string{
						"下排键容易和基准键混：比如把 C 按成 D，把 M 按成 N。练习时放慢速度，确认手指确实向下伸了一格。",
						"手掌不要跟着手指上下移动，手腕保持稳定。",
					},
					Tips: []string{"打完整排键后，可以闭眼把双手放回基准键位，靠 F 和 J 的凸起确认位置。"},
				},
			},
			Keys:      []string{"z", "x", "c", "v", "b", "n", "m"},
			FingerTip: "左手：小指 Z、无名指 X、中指 C、食指 V/B；右手：食指 N/M",
			Demo:      []string{"z", "x", "c", "v", "b", "n", "m"},
		},
		Tasks: []Task{t1, t2, t3},
	}
}

// 第 4 关：键盘识别
func stageRecognize() Stage {
	rng := rngFor(44)
	letters := []rune("abcdefghijklmnopqrstuvwxyz")

	mkLetters := func(n int) []keyPrompt {
		out := make([]keyPrompt, 0, n)
		for i := 0; i < n; i++ {
			r := letters[rng.Intn(len(letters))]
			if rng.Intn(2) == 0 {
				up := strings.ToUpper(string(r))
				out = append(out, keyPrompt{up, up, "Shift + " + string(r)})
			} else {
				out = append(out, keyPrompt{string(r), string(r), "字母键 " + string(r)})
			}
		}
		return out
	}

	mkDigits := func(n int) []keyPrompt {
		out := make([]keyPrompt, 0, n)
		for i := 0; i < n; i++ {
			d := rng.Intn(10)
			s := fmt.Sprintf("%d", d)
			out = append(out, keyPrompt{s, s, "数字键 " + s})
		}
		return out
	}

	mkSymbols := func(n int) []keyPrompt {
		pool := make([]keyPrompt, 0, len(shiftedDigits)+len(punctuationKeys))
		for _, p := range shiftedDigits {
			pool = append(pool, keyPrompt{p.label, p.label, p.hint})
		}
		for _, p := range punctuationKeys {
			pool = append(pool, keyPrompt{p.label, p.label, p.hint})
		}
		out := make([]keyPrompt, 0, n)
		for i := 0; i < n; i++ {
			out = append(out, pool[rng.Intn(len(pool))])
		}
		return out
	}

	mkMixed := func(n int) []keyPrompt {
		var pool []keyPrompt
		pool = append(pool, mkLetters(12)...)
		pool = append(pool, mkDigits(8)...)
		pool = append(pool, mkSymbols(12)...)
		for _, p := range specialKeys {
			pool = append(pool, keyPrompt{p.label, p.key, p.hint})
		}
		return shuffledPrompts(pool, n, rng)
	}

	// 识别关的速度门槛按"新键位难度"走：字母大小写（复习+Shift）→ 数字 → 符号 → 综合。
	// 它与第 3 关的速度门槛有落差是正常的（换了新的键位和模式），但不能断崖式下降，
	// 四项的 3 星线保持在 75~90 之间，让第 5 关回到 140 时衔接自然。
	t1 := newRecognizeTask("", "", 0, "字母与大小写", "看键帽按对应字母，大写需要配合 Shift", mkLetters(24), 60, 90)
	t2 := newRecognizeTask("", "", 0, "数字键", "上排数字键 0-9", mkDigits(24), 55, 85)
	t3 := newRecognizeTask("", "", 0, "符号键", "Shift + 数字键与常用标点", mkSymbols(24), 45, 75)
	t4 := newRecognizeTask("", "", 0, "综合识别", "字母、数字、符号与空格、回车、退格、Tab", mkMixed(28), 50, 80)

	return Stage{
		Title:    "键盘识别",
		Subtitle: "数字、符号、大小写与功能键",
		Mode:     ModeRecognize,
		Lesson: Lesson{
			Title:   "第四课：认识整个键盘",
			Summary: "盲打不只是字母。数字键、符号键、大小写和功能键同样要靠手指记忆。",
			Sections: []LessonSection{
				{
					Heading: "数字键",
					Body: []string{
						"左手：小指 1、无名指 2、中指 3、食指 4 和 5。",
						"右手：食指 6 和 7、中指 8、无名指 9、小指 0。",
					},
				},
				{
					Heading: "符号键",
					Body: []string{
						"按住 Shift 再按数字键，可以打出 ! @ # $ % ^ & * ( ) _ + 这些符号。",
						"标点键由对应手指负责：逗号、句号在右手无名指，分号在右手无名指，斜杠在右手小指。",
					},
					Tips: []string{"左手击键时用右手 Shift，右手击键时用左手 Shift，这样不会打乱手型。"},
				},
				{
					Heading: "功能键",
					Body: []string{
						"空格用拇指，回车和退格用右手小指，Tab 用左手小指。",
						"这一关的任务是“看键帽、找键位”：屏幕上显示什么，你就按什么，看能不能不低头找到它。",
					},
				},
			},
			Keys:      []string{"1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "-", "=", "[", "]", ";", "'", ",", ".", "/"},
			FingerTip: "数字键与基准键位的手指一一对应：1/2/3/4/5 左手，6/7/8/9/0 右手",
		},
		Tasks: []Task{t1, t2, t3, t4},
	}
}

func shuffledPrompts(pool []keyPrompt, n int, rng *rand.Rand) []keyPrompt {
	out := append([]keyPrompt(nil), pool...)
	rng.Shuffle(len(out), func(i, j int) { out[i], out[j] = out[j], out[i] })
	if n < len(out) {
		out = out[:n]
	}
	return out
}

// 第 5 关：拼音字母
func stagePinyinLetters(c *data.Content) Stage {
	rng := rngFor(55)

	initials := c.Initials
	finals := make([]string, 0, len(c.Finals))
	for _, f := range c.Finals {
		finals = append(finals, f.K)
	}

	t1 := newDrillTask("", "", 0, "声母", "23 个声母，每个打两遍",
		append(append([]string(nil), initials...), shuffled(initials, rng)...), 90, 140)
	t2 := newDrillTask("", "", 0, "韵母", "24 个韵母，注意 ü 用 v 键输入",
		append(append([]string(nil), finals...), shuffled(finals, rng)...), 90, 140)
	t3 := newDrillTask("", "", 0, "整体认读音节", "16 个整体认读音节，不用拼读",
		append(append([]string(nil), c.WholeSyllables...), shuffled(c.WholeSyllables, rng)...), 90, 140)
	t4 := newDrillTask("", "", 0, "双音节词", "常用词的拼音，练习连续击键",
		chunkWords(c.SyllableWords, 26, rng), 95, 145)

	return Stage{
		Title:    "拼音字母",
		Subtitle: "声母、韵母与整体认读音节",
		Mode:     ModeDrill,
		Lesson: Lesson{
			Title:   "第五课：拼音字母是中文打字的基础",
			Summary: "用拼音输入法打字，本质上就是按拼音字母。声母和韵母都要打得熟。",
			Sections: []LessonSection{
				{
					Heading: "声母",
					Body: []string{
						"声母共 23 个：b p m f d t n l g k h j q x zh ch sh r z c s y w。",
						"其中 zh、ch、sh 是两个字母组成的声母。",
					},
				},
				{
					Heading: "韵母",
					Body: []string{
						"韵母共 24 个：a o e i u ü ai ei ui ao ou iu ie üe er an en in un ün ang eng ing ong。",
						"打字时不需要打声调，只打字母即可。",
					},
					Tips: []string{"ü 在键盘上用 v 代替：比如“绿”打 lv，“略”打 lve，“女”打 nv。"},
				},
				{
					Heading: "整体认读音节",
					Body: []string{
						"整体认读音节共 16 个：zhi chi shi ri zi ci si yi wu yu ye yue yuan yin yun ying。",
						"它们不用拼读，直接整体输入。",
					},
				},
			},
			Keys:      []string{"a", "o", "e", "i", "u", "v"},
			FingerTip: "韵母里的 ü 用 v 键（左手食指）输入",
		},
		Tasks: []Task{t1, t2, t3, t4},
	}
}

// 第 6 关：拼音语句
func stagePinyinSentences(c *data.Content) Stage {
	// 40 句按"拼音字符量"重新分组：178 → 230 → 272 → 318 → 351，任务体量逐关平缓上升，
	// 避免原来最后一组一口气 500 多字符的情况。
	weight := func(it data.TextItem) int { return countRunes(data.PinyinTarget(it.Units)) }
	groups := chunkByChars(c.PinyinSentences, weight, []int{170, 220, 260, 300, 340})
	star2 := []int{96, 100, 102, 105, 108}
	star3 := []int{146, 150, 152, 155, 158}

	tasks := []Task{}
	start := 1
	for i, group := range groups {
		end := start + len(group) - 1
		tasks = append(tasks, newPinyinTask("", "", 0,
			fmt.Sprintf("拼音语句 %d", i+1),
			fmt.Sprintf("第 %d-%d 句", start, end),
			group, pickStar(star2, i, 108), pickStar(star3, i, 158)))
		start = end + 1
	}
	return Stage{
		Title:    "拼音语句",
		Subtitle: "看汉字，按拼音打出完整的句子",
		Mode:     ModePinyin,
		Lesson: Lesson{
			Title:   "第六课：把拼音连成句子",
			Summary: "现在把单个音节连起来，按“音节 + 空格”的节奏打出完整的句子。",
			Sections: []LessonSection{
				{
					Heading: "输入规则",
					Body: []string{
						"屏幕上每个汉字上方显示它的拼音。一个汉字对应一个音节，音节之间用空格隔开。",
						"标点符号不需要输入，会自动跳过。",
					},
				},
				{
					Heading: "练习方法",
					Body: []string{
						"眼睛看着汉字和它上方的拼音，手指按拼音字母击键。",
						"先慢后快，准确优先。打字速度是练出来的，不是急出来的。",
					},
					Tips: []string{"如果不确定某个字的拼音，先看屏幕上方标注的拼音，再找对应的键。"},
				},
			},
			FingerTip: "音节之间用空格（拇指）分隔",
		},
		Tasks: tasks,
	}
}

// 第 7 关：拼音文章
func stagePinyinArticles(c *data.Content) Stage {
	// 一篇任务对应一篇文章，按篇幅从短到长排列（绝句 → 短文）；
	// 文章内部按句分段，打完一句自动进入下一句。
	type article struct {
		title string
		items []data.TextItem
		chars int
	}
	arts := make([]article, 0, len(c.PinyinArticles))
	for _, it := range c.PinyinArticles {
		items := sentenceItems(it)
		arts = append(arts, article{title: it.Title, items: items, chars: pinyinCharCount(items)})
	}
	sort.SliceStable(arts, func(i, j int) bool { return arts[i].chars < arts[j].chars })

	star2 := []int{108, 110, 112, 113, 114, 115, 116, 118}
	star3 := []int{158, 160, 162, 163, 164, 165, 166, 168}

	tasks := make([]Task, 0, len(arts))
	for i, a := range arts {
		tasks = append(tasks, newPinyinTask("", "", 0,
			"《"+a.title+"》",
			fmt.Sprintf("%d 句 · %d 字符", len(a.items), a.chars),
			a.items, pickStar(star2, i, 118), pickStar(star3, i, 168)))
	}
	return Stage{
		Title:    "拼音文章",
		Subtitle: "整段文字的拼音输入",
		Mode:     ModePinyin,
		Lesson: Lesson{
			Title:   "第七课：整段文字的节奏",
			Summary: "打文章考验的不是某个键，而是长时间保持稳定的节奏。",
			Sections: []LessonSection{
				{
					Heading: "保持节奏",
					Body: []string{
						"文章按句分段：打完一句会自动进入下一句，进度条会跟着往前走。",
						"不要因为个别字不熟就停下来，先按节奏把整句打完。",
						"标点不需要输入，会自动跳过。",
					},
				},
				{
					Heading: "遇到生字",
					Body: []string{
						"每个字上方都有拼音，先看拼音再找键。",
						"打完一篇后，回看哪些字最容易卡住，下次重点练。",
					},
					Tips: []string{"句子变长后，眼睛要提前看后面的字；手指尽量不要离开基准键位太久，击完键立即回位。"},
				},
			},
			FingerTip: "保持手腕稳定，手指回位",
		},
		Tasks: tasks,
	}
}

// 第 8 关：中文输入（简单语句）
func stageIMESentences(c *data.Content) Stage {
	// 60 句按字符量重新分组：49 → 69 → 87 → 96 → 124 → 132，
	// 修正原来第 5 组（137）比第 6 组（119）还重的倒挂。
	weight := func(it data.TextItem) int { return countRunes(it.T) }
	groups := chunkByChars(c.CnSentences, weight, []int{49, 69, 87, 96, 124})
	star2 := []int{26, 28, 30, 32, 34, 36}
	star3 := []int{44, 47, 50, 53, 56, 59}

	tasks := []Task{}
	start := 1
	for i, group := range groups {
		end := start + len(group) - 1
		tasks = append(tasks, newIMETask("", "", 0,
			fmt.Sprintf("简单语句 %d", i+1),
			fmt.Sprintf("第 %d-%d 句", start, end),
			group, pickStar(star2, i, 36), pickStar(star3, i, 59)))
		start = end + 1
	}
	return Stage{
		Title:    "中文输入",
		Subtitle: "用输入法打简单的语句",
		Mode:     ModeIME,
		Lesson: Lesson{
			Title:   "第八课：开始用输入法打中文",
			Summary: "前面的关卡都在打字母，从这里开始用输入法打真正的中文。用什么输入法都可以。",
			Sections: []LessonSection{
				{
					Heading: "切换输入法",
					Body: []string{
						"先确认输入法处于中文状态。常见切换方式：Shift 切换中英文，Ctrl + 空格 打开或关闭输入法。",
						"如果按键没有反应，先点一下练习区，让输入法获得焦点。",
						"如果屏幕上提示“当前是英文输入状态”，说明输入法还停在英文，按 Shift 切回中文即可，打出来的字母不会被计入成绩。",
					},
				},
				{
					Heading: "选字和上屏",
					Body: []string{
						"键入拼音后，候选框会列出汉字，用数字键 1-9 或空格选择。",
						"整句输入：连续输入一句话的拼音，输入法会自动分词，按空格把整句上屏。",
						"标点：在中文状态下按 , . ? ! 等键，会直接打出全角标点。",
					},
					Tips: []string{"打字时不要看键盘，注意力放在候选框和屏幕上。"},
				},
				{
					Heading: "关于准确率",
					Body: []string{
						"打错的字会标红，可以按退格键修改。全部正确才算完成这一句。",
						"准确率按上屏的字统计，选错字再改正也会计入错误。",
					},
				},
			},
			FingerTip: "中文状态下，逗号句号等标点直接按对应键",
		},
		Tasks: tasks,
	}
}

// 第 9 关：成语专项
func stageIdioms(c *data.Content) Stage {
	tasks := []Task{}
	per := 8
	fixed := 96
	if fixed > len(c.Idioms) {
		fixed = len(c.Idioms)
	}
	// 成语越往后越生僻，速度门槛同时分四段小幅抬升：36/59 → 38/62 → 40/65 → 42/68，
	// 与第 10 关（42/68 起）衔接。
	star2 := []int{36, 38, 40, 42}
	star3 := []int{59, 62, 65, 68}
	for i := 0; i*per < fixed; i++ {
		end := (i + 1) * per
		if end > fixed {
			end = fixed
		}
		items := c.Idioms[i*per : end]
		seg := i / 3
		if seg >= len(star2) {
			seg = len(star2) - 1
		}
		tasks = append(tasks, newIdiomTask("", "", 0,
			fmt.Sprintf("成语 %d", i+1),
			fmt.Sprintf("第 %d-%d 个成语", i*per+1, end),
			items, star2[seg], star3[seg]))
	}

	// 随机闯关：每次进入时随机抽题
	random := Task{
		Title: "成语大闯关", Desc: "随机抽取 12 个成语",
		Mode: ModeIME, Special: "random-idioms",
		CharCount: 48, Star2CPM: 40, Star3CPM: 65, PassAcc: 90,
		Segments: randomIdiomSegments(c, 12, rand.New(rand.NewSource(1))),
	}
	tasks = append(tasks, random)

	return Stage{
		Title:    "成语专项",
		Subtitle: "打成语，看释义",
		Mode:     ModeIME,
		Lesson: Lesson{
			Title:   "第九课：成语怎么打",
			Summary: "成语多为四字，输入法通常把它当作一个词组，连续输入四个字的拼音后按空格即可整词上屏。",
			Sections: []LessonSection{
				{
					Heading: "输入技巧",
					Body: []string{
						"连续输入四个字的拼音，输入法会自动匹配成语，按空格上屏。",
						"如果候选框里没有想要的成语，可以多打一个字再选，或者用简拼（只打每个字的第一个字母）。",
					},
				},
				{
					Heading: "打完看释义",
					Body: []string{
						"每打完一个成语，会显示它的拼音、释义、出处和例句。",
						"打完记得看一眼：打字练习顺带把成语也记住了。",
					},
					Tips: []string{"成语里常有生僻字，不确定读音时先看上方标注的拼音。"},
				},
			},
			FingerTip: "四字成语建议整词输入，一次上屏",
		},
		Tasks: tasks,
	}
}

func randomIdiomSegments(c *data.Content, n int, rng *rand.Rand) []Segment {
	// 只从常用成语里抽题：词典全量里有不少生僻或消极的成语，不适合作为练习抽题池。
	pool := make([]data.Idiom, 0, len(c.Idioms))
	for _, it := range c.Idioms {
		if it.Common {
			pool = append(pool, it)
		}
	}
	if len(pool) == 0 {
		pool = c.Idioms
	}
	if n > len(pool) {
		n = len(pool)
	}
	idx := rng.Perm(len(pool))[:n]
	segs := make([]Segment, 0, n)
	for _, i := range idx {
		segs = append(segs, idiomSegment(pool[i]))
	}
	return segs
}

// RefreshRandomTask 重新为随机任务抽题。
func RefreshRandomTask(t *Task, c *data.Content, seed int64) {
	if t.Special != "random-idioms" {
		return
	}
	t.Segments = randomIdiomSegments(c, 12, rand.New(rand.NewSource(seed)))
}

// 第 10 关：中文短文
func stageIMEArticles(c *data.Content) Stage {
	// 按篇幅从短到长排列（三首绝句 → 由短到长的短文），文章内部按句分段；
	// 修正原来 104 → 120 → 24 → 24 → 24 → 92 → 120 → 132 的体量倒挂。
	type article struct {
		title string
		items []data.TextItem
		chars int
	}
	arts := make([]article, 0, len(c.CnArticles))
	for _, it := range c.CnArticles {
		items := sentenceItems(it)
		chars := 0
		for _, x := range items {
			chars += countRunes(x.T)
		}
		arts = append(arts, article{title: it.Title, items: items, chars: chars})
	}
	sort.SliceStable(arts, func(i, j int) bool { return arts[i].chars < arts[j].chars })

	star2 := []int{42, 42, 42, 43, 44, 45, 46, 47}
	star3 := []int{68, 68, 68, 70, 72, 73, 75, 77}

	tasks := make([]Task, 0, len(arts))
	for i, a := range arts {
		tasks = append(tasks, newIMETask("", "", 0,
			"《"+a.title+"》",
			fmt.Sprintf("%d 句 · %d 字符", len(a.items), a.chars),
			a.items, pickStar(star2, i, 47), pickStar(star3, i, 77)))
	}
	return Stage{
		Title:    "中文短文",
		Subtitle: "完整文章的输入法输入",
		Mode:     ModeIME,
		Lesson: Lesson{
			Title:   "第十课：打完整的文章",
			Summary: "最后一关，把前面学到的全部用上：盲打、拼音、输入法、标点。",
			Sections: []LessonSection{
				{
					Heading: "节奏与稳定",
					Body: []string{
						"文章按句分段：每打完一句会自动进入下一句，整篇打完才算完成。",
						"长文练习的重点是节奏和稳定性，不要因为个别字卡住就打乱节奏。",
						"打完后回看错误最多的地方，下次重点练习。",
					},
				},
				{
					Heading: "标点",
					Body: []string{
						"中文状态下输入的标点是全角标点，注意逗号、句号、顿号、分号的位置。",
						"引号在中文输入法里通常按 Shift + 引号键输入。",
					},
					Tips: []string{"遇到不确定的字，先按拼音打出来，再从候选框里挑；输入法停在英文状态时屏幕上会有提示，按 Shift 切回中文。"},
				},
			},
			FingerTip: "保持盲打，把注意力放在内容上",
		},
		Tasks: tasks,
	}
}

// ---------- 视图 ----------

// TaskStars 返回任务的星级（0-3）。
func TaskStars(t *Task, cpm, acc float64) int {
	if acc < t.PassAcc {
		return 0
	}
	s := 1
	if acc >= 95 && cpm >= float64(t.Star2CPM) {
		s = 2
	}
	if acc >= 98 && cpm >= float64(t.Star3CPM) {
		s = 3
	}
	return s
}

// BuildView 生成关卡地图，并按进度计算解锁状态。
func BuildView(stages []Stage, freeMode bool, prog map[string]ProgressInfo) View {
	v := View{Stages: make([]StageView, 0, len(stages))}
	prevPassed := true
	for _, st := range stages {
		stageUnlocked := freeMode || prevPassed
		sv := StageView{
			ID: st.ID, Index: st.Index, Title: st.Title, Subtitle: st.Subtitle, Mode: st.Mode,
			Unlocked: stageUnlocked, MaxStars: len(st.Tasks) * 3,
			Lesson: st.Lesson,
		}
		prev := true
		for _, t := range st.Tasks {
			info := prog[t.ID]
			meta := TaskMeta{
				ID: t.ID, StageID: t.StageID, Index: t.Index, Title: t.Title, Desc: t.Desc,
				Mode: t.Mode, CharCount: t.CharCount, SegmentCount: len(t.Segments),
				Star2CPM: t.Star2CPM, Star3CPM: t.Star3CPM, PassAcc: t.PassAcc,
				// 自由练习全部解锁；否则要同时满足：关卡已解锁 + 上一个任务已通过
				Unlocked: freeMode || (stageUnlocked && prev), Stars: info.Stars,
				BestCPM: info.BestCPM, BestAcc: info.BestAcc,
			}
			sv.Tasks = append(sv.Tasks, meta)
			sv.Stars += info.Stars
			if info.Stars > 0 {
				sv.DoneTasks++
			}
			prev = info.Stars > 0
		}
		// 关卡解锁：上一关最后一个任务通过
		if len(st.Tasks) > 0 {
			prevPassed = prog[st.Tasks[len(st.Tasks)-1].ID].Stars > 0
		}
		v.Stages = append(v.Stages, sv)
		v.TotalStars += sv.Stars
		v.MaxStars += sv.MaxStars
		v.DoneTasks += sv.DoneTasks
		v.TotalTasks += len(st.Tasks)
	}
	return v
}
