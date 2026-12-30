package curriculum

import (
	"strings"
	"testing"

	"functype/internal/data"
)

func content(t *testing.T) *data.Content {
	t.Helper()
	c, err := data.Get()
	if err != nil {
		t.Fatalf("加载素材失败: %v", err)
	}
	return c
}

func build(t *testing.T) []Stage {
	t.Helper()
	return Build(content(t))
}

// 每一段 targets 内必须非递减（允许相等）
func assertNonDecreasing(t *testing.T, name string, vals []int) {
	t.Helper()
	for i := 1; i < len(vals); i++ {
		if vals[i] < vals[i-1] {
			t.Errorf("%s 出现回落: 第 %d 项 %d < 第 %d 项 %d (%v)", name, i+1, vals[i], i, vals[i-1], vals)
		}
	}
}

func TestBuildStructure(t *testing.T) {
	stages := build(t)
	if len(stages) != 10 {
		t.Fatalf("关卡数应为 10，实际 %d", len(stages))
	}
	wantModes := []string{
		ModeDrill, ModeDrill, ModeDrill, ModeRecognize, ModeDrill,
		ModePinyin, ModePinyin, ModeIME, ModeIME, ModeIME,
	}
	seen := map[string]bool{}
	total := 0
	for i, st := range stages {
		if st.ID != "s"+itoa(i+1) {
			t.Errorf("关卡 ID 应为 s%d，实际 %s", i+1, st.ID)
		}
		if st.Index != i+1 {
			t.Errorf("关卡序号应为 %d，实际 %d", i+1, st.Index)
		}
		if st.Mode != wantModes[i] {
			t.Errorf("第 %d 关模式应为 %s，实际 %s", i+1, wantModes[i], st.Mode)
		}
		if st.Title == "" || st.Subtitle == "" {
			t.Errorf("第 %d 关缺少标题/副标题", i+1)
		}
		if len(st.Lesson.Sections) == 0 || st.Lesson.Title == "" || st.Lesson.Summary == "" {
			t.Errorf("第 %d 关缺少教学内容", i+1)
		}
		if len(st.Tasks) == 0 {
			t.Errorf("第 %d 关没有任务", i+1)
		}
		total += len(st.Tasks)
		for j, task := range st.Tasks {
			wantID := itoa(i+1) + "-" + itoa(j+1)
			if task.ID != wantID {
				t.Errorf("任务 ID 应为 %s，实际 %s", wantID, task.ID)
			}
			if seen[task.ID] {
				t.Errorf("任务 ID 重复: %s", task.ID)
			}
			seen[task.ID] = true
			if task.StageID != st.ID || task.Index != j+1 {
				t.Errorf("任务 %s 的 StageID/Index 不正确", task.ID)
			}
			if task.Mode != st.Mode {
				t.Errorf("任务 %s 模式 %s 与关卡模式 %s 不一致", task.ID, task.Mode, st.Mode)
			}
			if task.Title == "" || task.Desc == "" {
				t.Errorf("任务 %s 缺少标题或说明", task.ID)
			}
			if len(task.Segments) == 0 {
				t.Errorf("任务 %s 没有练习段落", task.ID)
			}
			sum := 0
			for k, seg := range task.Segments {
				if seg.Target == "" {
					t.Errorf("任务 %s 第 %d 段 target 为空", task.ID, k+1)
				}
				if seg.Text == "" {
					t.Errorf("任务 %s 第 %d 段 text 为空", task.ID, k+1)
				}
				// 识别模式一段就是一个按键提示，target 是 KeyboardEvent.key（Enter 等长度 >1）
				if task.Mode != ModeRecognize {
					sum += countRunes(seg.Target)
				}
				if task.Mode == ModeIME && seg.Target != seg.Text {
					t.Errorf("任务 %s 第 %d 段：中文模式 target 应与显示的汉字一致", task.ID, k+1)
				}
				if (task.Mode == ModePinyin || task.Mode == ModeIME) && len(seg.Units) == 0 {
					t.Errorf("任务 %s 第 %d 段缺少逐字拼音", task.ID, k+1)
				}
				if task.Mode == ModePinyin && seg.Target != data.PinyinTarget(seg.Units) {
					t.Errorf("任务 %s 第 %d 段拼音目标串与 units 不一致", task.ID, k+1)
				}
				if task.Mode == ModeRecognize && (seg.Key == "" || seg.Label == "") {
					t.Errorf("任务 %s 第 %d 段缺少键帽/期望按键", task.ID, k+1)
				}
			}
			if task.Mode == ModeRecognize {
				sum = len(task.Segments)
			}
			if task.CharCount != sum {
				t.Errorf("任务 %s CharCount=%d 与各段有效字符数 %d 不一致", task.ID, task.CharCount, sum)
			}
			if task.PassAcc != 90 {
				t.Errorf("任务 %s 通过准确率应为 90，实际 %v", task.ID, task.PassAcc)
			}
			if task.Star2CPM <= 0 || task.Star3CPM <= task.Star2CPM {
				t.Errorf("任务 %s 速度门槛不合理: ★2=%d ★3=%d", task.ID, task.Star2CPM, task.Star3CPM)
			}
		}
	}
	if total != 58 {
		t.Errorf("总任务数应为 58，实际 %d", total)
	}
}

func itoa(n int) string {
	if n == 0 {
		return "0"
	}
	var b [20]byte
	i := len(b)
	for n > 0 {
		i--
		b[i] = byte('0' + n%10)
		n /= 10
	}
	return string(b[i:])
}

// 成长曲线：同一种速度单位（字母/分 或 中文/分）内的门槛必须平缓上升，不能出现断崖。
func TestGrowthCurveThresholds(t *testing.T) {
	stages := build(t)

	// 第 1 关：字母基础，60/100 → 65/105
	var s1Star2, s1Star3 []int
	for _, task := range stages[0].Tasks {
		s1Star2 = append(s1Star2, task.Star2CPM)
		s1Star3 = append(s1Star3, task.Star3CPM)
	}
	assertNonDecreasing(t, "第1关★2", s1Star2)
	assertNonDecreasing(t, "第1关★3", s1Star3)

	// 第 2、3 关：逐关抬升
	var s23Star3 []int
	for _, st := range stages[1:3] {
		for _, task := range st.Tasks {
			s23Star3 = append(s23Star3, task.Star3CPM)
		}
	}
	assertNonDecreasing(t, "第2-3关★3", s23Star3)
	if s23Star3[0] <= s1Star3[len(s1Star3)-1] {
		t.Errorf("第 2 关起步门槛应高于第 1 关结尾")
	}

	// 第 4 关（键盘识别）：换了键位和模式，允许比第 3 关低，但不能断崖；
	// 原来是 40/70（比第 3 关的 120 直接腰斩），现在要求 ★3 落在 75~90，且四任务内部不回落到 70 以下。
	s4 := stages[3]
	for _, task := range s4.Tasks {
		if task.Star2CPM < 45 || task.Star2CPM > 60 {
			t.Errorf("第 4 关任务 %s 的 ★2=%d 超出合理区间 45~60", task.ID, task.Star2CPM)
		}
		if task.Star3CPM < 75 || task.Star3CPM > 92 {
			t.Errorf("第 4 关任务 %s 的 ★3=%d 超出合理区间 75~92", task.ID, task.Star3CPM)
		}
	}

	// 第 5~7 关：都是"字母/分"，跨关必须整体非递减
	var lettersStar2, lettersStar3 []int
	for _, st := range stages[4:7] {
		for _, task := range st.Tasks {
			lettersStar2 = append(lettersStar2, task.Star2CPM)
			lettersStar3 = append(lettersStar3, task.Star3CPM)
		}
	}
	assertNonDecreasing(t, "第5-7关★2(字母/分)", lettersStar2)
	assertNonDecreasing(t, "第5-7关★3(字母/分)", lettersStar3)

	// 第 8~10 关：都是"中文/分"，跨关必须整体非递减（随机成语大闯关除外）
	var cnStar2, cnStar3 []int
	for _, st := range stages[7:10] {
		for _, task := range st.Tasks {
			if task.Special != "" {
				continue
			}
			cnStar2 = append(cnStar2, task.Star2CPM)
			cnStar3 = append(cnStar3, task.Star3CPM)
		}
	}
	assertNonDecreasing(t, "第8-10关★2(中文/分)", cnStar2)
	assertNonDecreasing(t, "第8-10关★3(中文/分)", cnStar3)

	// 第 8 关起步应低于第 7 关的字母节奏（单位不同，仅做常识检查：中文 25~40 起）
	if stages[7].Tasks[0].Star3CPM < 40 || stages[7].Tasks[0].Star3CPM > 48 {
		t.Errorf("第 8 关起步 ★3=%d 偏高或偏低", stages[7].Tasks[0].Star3CPM)
	}
	// 随机闯关门槛应介于第 9 关固定任务之间
	random := stages[8].Tasks[len(stages[8].Tasks)-1]
	if random.Special != "random-idioms" {
		t.Fatalf("第 9 关最后一个任务应为随机成语大闯关")
	}
	if random.Star2CPM < 36 || random.Star3CPM > 68 {
		t.Errorf("随机成语大闯关门槛 %d/%d 超出第 9 关区间", random.Star2CPM, random.Star3CPM)
	}
}

// 体量曲线：句子类任务只增不减；文章类任务篇幅递增，且单任务不再出现几百字符的"墙"。
func TestGrowthCurveVolume(t *testing.T) {
	stages := build(t)

	// 第 6 关：40 句按字符量分成 5 组，逐组递增
	s6 := stages[5]
	if len(s6.Tasks) != 5 {
		t.Fatalf("第 6 关应有 5 个任务，实际 %d", len(s6.Tasks))
	}
	var s6Chars []int
	for _, task := range s6.Tasks {
		s6Chars = append(s6Chars, task.CharCount)
	}
	assertNonDecreasing(t, "第6关任务字符量", s6Chars)
	if s6Chars[len(s6Chars)-1] > 400 {
		t.Errorf("第 6 关单个任务字符量 %d 过长（应 ≤400）", s6Chars[len(s6Chars)-1])
	}

	// 第 7 关：一篇任务一篇文章，篇幅递增；单任务拼音字符 ≤400
	s7 := stages[6]
	if len(s7.Tasks) != len(content(t).PinyinArticles) {
		t.Fatalf("第 7 关任务数 %d 应等于文章数", len(s7.Tasks))
	}
	var s7Chars []int
	for _, task := range s7.Tasks {
		s7Chars = append(s7Chars, task.CharCount)
		if task.CharCount > 400 {
			t.Errorf("第 7 关任务 %s 拼音字符量 %d 过长（应 ≤400）", task.ID, task.CharCount)
		}
		if task.Title == "" || !strings.HasPrefix(task.Title, "《") {
			t.Errorf("第 7 关任务 %s 标题应带书名号", task.ID)
		}
	}
	assertNonDecreasing(t, "第7关任务字符量", s7Chars)
	// 前四篇应为短诗（≤100 字符），后四篇为短文
	for i, task := range s7.Tasks {
		if i < 4 && task.CharCount > 100 {
			t.Errorf("第 7 关第 %d 个任务应为短诗，实际 %d 字符", i+1, task.CharCount)
		}
		if i >= 4 && task.CharCount < 300 {
			t.Errorf("第 7 关第 %d 个任务应为短文，实际 %d 字符", i+1, task.CharCount)
		}
	}

	// 第 8 关：6 组中文句子，字符量递增
	s8 := stages[7]
	if len(s8.Tasks) != 6 {
		t.Fatalf("第 8 关应有 6 个任务，实际 %d", len(s8.Tasks))
	}
	var s8Chars []int
	for _, task := range s8.Tasks {
		s8Chars = append(s8Chars, task.CharCount)
	}
	assertNonDecreasing(t, "第8关任务字符量", s8Chars)

	// 第 9 关：12 个固定成语任务体量一致（各 8 个成语），随机任务 12 个
	s9 := stages[8]
	if len(s9.Tasks) != 13 {
		t.Fatalf("第 9 关应有 13 个任务，实际 %d", len(s9.Tasks))
	}
	for _, task := range s9.Tasks[:12] {
		if task.CharCount != 32 || len(task.Segments) != 8 {
			t.Errorf("第 9 关固定任务 %s 应为 8 个成语 / 32 字", task.ID)
		}
	}
	random := s9.Tasks[12]
	if random.CharCount != 48 || len(random.Segments) != 12 {
		t.Errorf("随机成语大闯关应为 12 个成语 / 48 字")
	}
	for _, seg := range random.Segments {
		if seg.Note == nil || countRunes(seg.Note.Word) != 4 {
			t.Errorf("随机成语大闯关的段落缺少成语释义或不是四字成语")
		}
	}

	// 第 10 关：8 篇文章，篇幅递增，单篇按句分段
	s10 := stages[9]
	if len(s10.Tasks) != len(content(t).CnArticles) {
		t.Fatalf("第 10 关任务数 %d 应等于文章数", len(s10.Tasks))
	}
	var s10Chars []int
	for _, task := range s10.Tasks {
		s10Chars = append(s10Chars, task.CharCount)
		if task.CharCount > 140 {
			t.Errorf("第 10 关任务 %s 字符量 %d 过长（应 ≤140）", task.ID, task.CharCount)
		}
		if len(task.Segments) < 2 {
			t.Errorf("第 10 关任务 %s 应按句分段（实际 %d 段）", task.ID, len(task.Segments))
		}
	}
	assertNonDecreasing(t, "第10关任务字符量", s10Chars)
}

// 任务内的分段标题/进度描述应与实际内容一致
func TestTaskDescriptions(t *testing.T) {
	stages := build(t)
	// 第 6 / 8 关的 desc 标明句子范围，且首尾相接覆盖全部素材
	for _, idx := range []int{5, 7} {
		desc := stages[idx].Tasks[0].Desc
		if !strings.HasPrefix(desc, "第 1-") {
			t.Errorf("第 %d 关首个任务 desc=%q 应以“第 1-”开头", idx+1, desc)
		}
	}
	// 第 9 关随机任务必须带 Special 标记，供 GetTask 重新抽题
	if stages[8].Tasks[12].Special != "random-idioms" {
		t.Errorf("随机任务缺少 special 标记")
	}
}

func TestTaskStars(t *testing.T) {
	task := &Task{PassAcc: 90, Star2CPM: 60, Star3CPM: 100}
	cases := []struct {
		cpm, acc float64
		want     int
	}{
		{50, 89.9, 0},  // 准确率低于通过线（速度再高也不通过）
		{200, 89.9, 0}, // 差一点
		{40, 90, 1},    // 刚好通过
		{40, 98, 1},    // 准确率高但速度不够 2 星
		{60, 95, 2},    // 刚好 2 星
		{100, 98, 3},   // 刚好 3 星
		{99.9, 98, 2},  // 速度差一点
		{120, 97.9, 2}, // 准确率差一点
	}
	for _, c := range cases {
		if got := TaskStars(task, c.cpm, c.acc); got != c.want {
			t.Errorf("TaskStars(cpm=%v, acc=%v) = %d，期望 %d", c.cpm, c.acc, got, c.want)
		}
	}
}

func TestBuildViewUnlock(t *testing.T) {
	stages := build(t)

	// 全新进度：只有第 1 关的第 1 个任务可用
	v := BuildView(stages, false, nil)
	if !v.Stages[0].Unlocked || !v.Stages[0].Tasks[0].Unlocked {
		t.Fatalf("全新进度下第 1 关和第 1 个任务应解锁")
	}
	for i := 1; i < len(v.Stages); i++ {
		if v.Stages[i].Unlocked {
			t.Errorf("全新进度下第 %d 关不应解锁", i+1)
		}
	}
	for i := 1; i < len(v.Stages[0].Tasks); i++ {
		if v.Stages[0].Tasks[i].Unlocked {
			t.Errorf("全新进度下任务 1-%d 不应解锁", i+1)
		}
	}
	if v.TotalTasks != 58 || v.MaxStars != 58*3 {
		t.Errorf("汇总统计不正确: tasks=%d maxStars=%d", v.TotalTasks, v.MaxStars)
	}

	// 通过 1-1：解锁 1-2，但第 1 关尚未通关
	prog := map[string]ProgressInfo{"1-1": {Stars: 1}}
	v = BuildView(stages, false, prog)
	if !v.Stages[0].Tasks[1].Unlocked || v.Stages[0].Tasks[2].Unlocked {
		t.Errorf("通过 1-1 后应只解锁 1-2")
	}
	if v.Stages[1].Unlocked {
		t.Errorf("第 1 关未全部完成时第 2 关不应解锁")
	}
	if v.DoneTasks != 1 || v.TotalStars != 1 {
		t.Errorf("通过 1-1 后汇总不正确: done=%d stars=%d", v.DoneTasks, v.TotalStars)
	}

	// 通关第 1 关（四个任务都 ≥1 星）：第 2 关解锁，2-1 解锁
	prog = map[string]ProgressInfo{
		"1-1": {Stars: 1}, "1-2": {Stars: 2}, "1-3": {Stars: 1}, "1-4": {Stars: 1},
	}
	v = BuildView(stages, false, prog)
	if !v.Stages[1].Unlocked || !v.Stages[1].Tasks[0].Unlocked {
		t.Errorf("第 1 关通关后第 2 关与 2-1 应解锁")
	}
	if v.Stages[1].Tasks[1].Unlocked {
		t.Errorf("2-2 不应在 2-1 通过前解锁")
	}
	if v.Stages[0].Stars != 5 || v.Stages[0].DoneTasks != 4 {
		t.Errorf("第 1 关统计不正确: stars=%d done=%d", v.Stages[0].Stars, v.Stages[0].DoneTasks)
	}

	// 自由练习：全部解锁
	v = BuildView(stages, true, nil)
	for i, st := range v.Stages {
		if !st.Unlocked {
			t.Errorf("自由练习下第 %d 关应解锁", i+1)
		}
		for _, task := range st.Tasks {
			if !task.Unlocked {
				t.Errorf("自由练习下任务 %s 应解锁", task.ID)
			}
		}
	}
}

func TestRefreshRandomTask(t *testing.T) {
	c := content(t)
	stages := build(t)
	base := stages[8].Tasks[12] // 成语大闯关
	if base.Special != "random-idioms" {
		t.Fatalf("未找到随机成语任务")
	}
	seen := map[string]bool{}
	for _, seg := range base.Segments {
		seen[seg.Note.Word] = true
	}
	changed := false
	for seed := int64(1); seed <= 20; seed++ {
		cp := base
		RefreshRandomTask(&cp, c, seed)
		if len(cp.Segments) != 12 {
			t.Fatalf("seed=%d 抽出的成语数应为 12，实际 %d", seed, len(cp.Segments))
		}
		for _, seg := range cp.Segments {
			if seg.Note == nil || countRunes(seg.Note.Word) != 4 {
				t.Fatalf("seed=%d 抽出的段不是四字成语", seed)
			}
			if seg.Note.Pinyin == "" || seg.Note.Exp == "" {
				t.Fatalf("seed=%d 成语 %s 缺少拼音或释义", seed, seg.Note.Word)
			}
			if !seen[seg.Note.Word] {
				changed = true
			}
		}
	}
	if !changed {
		t.Errorf("RefreshRandomTask 多次抽题结果完全没有变化")
	}
}

func TestSplitSentences(t *testing.T) {
	units := []data.Unit{
		{C: "你", K: "ni"}, {C: "好", K: "hao"}, {C: "。", K: ""},
		{C: "世", K: "shi"}, {C: "界", K: "jie"}, {C: "！", K: ""},
		{C: "再", K: "zai"}, {C: "见", K: "jian"},
	}
	parts := splitSentences(units)
	if len(parts) != 3 {
		t.Fatalf("应切成 3 句，实际 %d", len(parts))
	}
	if got := data.PinyinTarget(parts[0]); got != "ni hao" {
		t.Errorf("第一句目标串=%q", got)
	}
	if got := data.PinyinTarget(parts[2]); got != "zai jian" {
		t.Errorf("最后一句目标串=%q", got)
	}
}

func TestChunkByChars(t *testing.T) {
	items := []string{"aa", "bb", "cc", "dd", "ee", "ff", "gg", "hh", "ii", "jj"}
	w := func(s string) int { return len(s) }
	groups := chunkByChars(items, w, []int{4, 6, 8})
	total := 0
	for _, g := range groups {
		if len(g) == 0 {
			t.Fatal("不应产生空组")
		}
		total += len(g)
	}
	if total != len(items) {
		t.Fatalf("分组应覆盖全部素材: %d != %d", total, len(items))
	}
	if len(groups) != 4 {
		t.Fatalf("3 个目标加剩余素材应得到 4 组，实际 %d", len(groups))
	}
	if got := []int{len(groups[0]), len(groups[1]), len(groups[2])}; got[0] != 2 || got[1] != 3 || got[2] != 4 {
		t.Fatalf("前三组条目数应为 2/3/4，实际 %v", got)
	}
}
