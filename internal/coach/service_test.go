package coach

import (
	"encoding/json"
	"os"
	"path/filepath"
	"testing"
	"time"
)

// newTestService 在临时目录里创建服务，避免污染真实进度文件。
func newTestService(t *testing.T) *CoachService {
	t.Helper()
	dir := t.TempDir()
	t.Setenv("APPDATA", dir)         // Windows: os.UserConfigDir 用 %AppData%
	t.Setenv("XDG_CONFIG_HOME", dir) // Linux
	svc, err := NewService()
	if err != nil {
		t.Fatalf("创建服务失败: %v", err)
	}
	return svc
}

func findTask(t *testing.T, svc *CoachService, id string) (title string, unlocked bool, stars int) {
	t.Helper()
	v := svc.GetCurriculum()
	for _, st := range v.Stages {
		for _, tm := range st.Tasks {
			if tm.ID == id {
				return tm.Title, tm.Unlocked, tm.Stars
			}
		}
	}
	t.Fatalf("找不到任务 %s", id)
	return "", false, 0
}

func TestSaveResultUnlockFlow(t *testing.T) {
	svc := newTestService(t)
	v := svc.GetCurriculum()
	if v.TotalTasks != 58 || len(v.Stages) != 10 {
		t.Fatalf("课程规模不正确: tasks=%d stages=%d", v.TotalTasks, len(v.Stages))
	}

	// 1-1 准确率 85%：不通过，不解锁任何东西
	out, err := svc.SaveResult(ResultInput{TaskID: "1-1", CPM: 120, Acc: 85, Seconds: 20, Errors: 15, Chars: 85})
	if err != nil {
		t.Fatalf("保存失败: %v", err)
	}
	if out.Stars != 0 {
		t.Errorf("准确率 85%% 不应通过，stars=%d", out.Stars)
	}
	if len(out.Unlocked) != 0 {
		t.Errorf("未通过不应解锁任务，unlocked=%v", out.Unlocked)
	}
	if _, unlocked, stars := findTask(t, svc, "1-2"); unlocked || stars != 0 {
		t.Errorf("1-2 应仍锁着: unlocked=%v stars=%d", unlocked, stars)
	}
	if _, unlocked, _ := findTask(t, svc, "2-1"); unlocked {
		t.Errorf("2-1 不应解锁")
	}

	// 1-1 再次练习：70 字/分、100% → 2 星，解锁 1-2
	out, err = svc.SaveResult(ResultInput{TaskID: "1-1", CPM: 70, Acc: 100, Seconds: 30, Errors: 0, Chars: 79})
	if err != nil {
		t.Fatal(err)
	}
	if out.Stars != 2 {
		t.Errorf("70 字/分、100%% 应得 2 星，实际 %d", out.Stars)
	}
	if out.PrevStars != 0 || !out.NewBest {
		t.Errorf("首次通过应为新纪录: prev=%d newBest=%v", out.PrevStars, out.NewBest)
	}
	if len(out.Unlocked) != 1 || out.Unlocked[0] != "1-2" {
		t.Errorf("应只解锁 1-2，实际 %v", out.Unlocked)
	}
	if _, unlocked, stars := findTask(t, svc, "1-1"); !unlocked || stars != 2 {
		t.Errorf("1-1 记录不正确: unlocked=%v stars=%d", unlocked, stars)
	}

	// 再练到 3 星：105 字/分、100%（★3=100）
	out, _ = svc.SaveResult(ResultInput{TaskID: "1-1", CPM: 105, Acc: 100, Seconds: 20, Errors: 0, Chars: 79})
	if out.Stars != 3 || out.PrevStars != 2 || !out.NewBest {
		t.Errorf("刷新到 3 星应标记新纪录: stars=%d prev=%d newBest=%v", out.Stars, out.PrevStars, out.NewBest)
	}
	if len(out.Unlocked) != 0 {
		t.Errorf("再次通过已通过的任务不应重复解锁: %v", out.Unlocked)
	}

	// 同星级但速度更慢：不算新纪录
	out, _ = svc.SaveResult(ResultInput{TaskID: "1-1", CPM: 102, Acc: 100, Seconds: 25, Errors: 0, Chars: 79})
	if out.Stars != 3 || out.NewBest {
		t.Errorf("同星级更慢不应算新纪录: stars=%d newBest=%v", out.Stars, out.NewBest)
	}
	// 同星级但速度刷新：算新纪录
	out, _ = svc.SaveResult(ResultInput{TaskID: "1-1", CPM: 130, Acc: 100, Seconds: 18, Errors: 0, Chars: 79})
	if out.Stars != 3 || !out.NewBest {
		t.Errorf("同星级更快应算新纪录: stars=%d newBest=%v", out.Stars, out.NewBest)
	}

	// 通过第 1 关其余任务 → 解锁第 2 关
	for _, id := range []string{"1-2", "1-3", "1-4"} {
		if _, err := svc.SaveResult(ResultInput{TaskID: id, CPM: 90, Acc: 96, Seconds: 30, Chars: 100}); err != nil {
			t.Fatalf("%s 保存失败: %v", id, err)
		}
	}
	v = svc.GetCurriculum()
	if !v.Stages[1].Unlocked || !v.Stages[1].Tasks[0].Unlocked {
		t.Errorf("第 1 关全部通过后第 2 关应解锁")
	}
	if v.Stages[1].Tasks[1].Unlocked {
		t.Errorf("2-2 不应在 2-1 通过前解锁")
	}
	if v.Stages[0].DoneTasks != 4 {
		t.Errorf("第 1 关完成任务数应为 4，实际 %d", v.Stages[0].DoneTasks)
	}

	// 已通关任务重练失手（准确率 80%）不应把已有星级降下来
	out, _ = svc.SaveResult(ResultInput{TaskID: "1-1", CPM: 150, Acc: 80, Seconds: 15, Errors: 20, Chars: 60})
	if out.Stars != 0 || out.NewBest {
		t.Errorf("失手这次本身 0 星且不算新纪录: stars=%d newBest=%v", out.Stars, out.NewBest)
	}
	if _, _, stars := findTask(t, svc, "1-1"); stars != 3 {
		t.Errorf("重练失手不应降低已保存的星级，实际 %d", stars)
	}
}

func TestSaveResultRejectsUnknownTask(t *testing.T) {
	svc := newTestService(t)
	if _, err := svc.SaveResult(ResultInput{TaskID: "99-99", CPM: 60, Acc: 100}); err == nil {
		t.Errorf("不存在的任务应报错")
	}
	if _, err := svc.GetTask("99-99"); err == nil {
		t.Errorf("获取不存在的任务应报错")
	}
}

func TestIdiomSeenUsesPracticedWords(t *testing.T) {
	svc := newTestService(t)

	// 随机成语大闯关：记录前端实际练到的成语，而不是服务端初始抽样的那一组
	words := []string{"龙马精神", "三阳开泰", "四季平安", "五谷丰登"}
	if _, err := svc.SaveResult(ResultInput{
		TaskID: "9-13", CPM: 45, Acc: 100, Seconds: 60, Chars: 48, IdiomWords: words,
	}); err != nil {
		t.Fatal(err)
	}
	p := svc.GetProgress()
	if len(p.IdiomSeen) != len(words) {
		t.Fatalf("应记录 %d 个成语，实际 %d: %v", len(words), len(p.IdiomSeen), p.IdiomSeen)
	}
	for i, w := range words {
		if p.IdiomSeen[i] != w {
			t.Errorf("第 %d 个成语应为 %s，实际 %s", i+1, w, p.IdiomSeen[i])
		}
	}

	// 固定成语任务：前端没传 IdiomWords 时回退到任务自带的 8 个成语
	if _, err := svc.SaveResult(ResultInput{TaskID: "9-1", CPM: 45, Acc: 100, Seconds: 40, Chars: 32}); err != nil {
		t.Fatal(err)
	}
	p = svc.GetProgress()
	if len(p.IdiomSeen) != 12 {
		t.Errorf("回退记录后应有 12 个成语，实际 %d", len(p.IdiomSeen))
	}
	if p.IdiomSeen[4] != "一心一意" {
		t.Errorf("9-1 的第 1 个成语应是一心一意，实际 %s", p.IdiomSeen[4])
	}

	// 重复练已经记录的成语不重复计数；新成语才追加
	if _, err := svc.SaveResult(ResultInput{
		TaskID: "9-1", CPM: 45, Acc: 100, Seconds: 40, Chars: 32, IdiomWords: []string{"一心一意", "一帆风顺"},
	}); err != nil {
		t.Fatal(err)
	}
	if got := len(svc.GetProgress().IdiomSeen); got != 12 {
		t.Errorf("重复成语不应重复计数，实际 %d", got)
	}
	if _, err := svc.SaveResult(ResultInput{
		TaskID: "9-1", CPM: 45, Acc: 100, Seconds: 40, Chars: 32, IdiomWords: []string{"一心一意", "人山人海"},
	}); err != nil {
		t.Fatal(err)
	}
	if got := len(svc.GetProgress().IdiomSeen); got != 13 {
		t.Errorf("新成语应追加，实际 %d", got)
	}
}

func TestRandomTaskRefreshes(t *testing.T) {
	svc := newTestService(t)
	seen := map[string]bool{}
	for i := 0; i < 6; i++ {
		task, err := svc.GetTask("9-13")
		if err != nil {
			t.Fatal(err)
		}
		if len(task.Segments) != 12 {
			t.Fatalf("随机任务应包含 12 个成语，实际 %d", len(task.Segments))
		}
		var key string
		for _, seg := range task.Segments {
			if seg.Note == nil {
				t.Fatalf("随机任务的段落缺少成语释义")
			}
			key += seg.Note.Word + "|"
		}
		seen[key] = true
		time.Sleep(2 * time.Millisecond)
	}
	if len(seen) < 2 {
		t.Errorf("随机成语大闯关每次进入应重新抽题，6 次结果完全相同")
	}

	// 普通任务每次返回同样的内容（且是副本，修改不影响服务端）
	a, _ := svc.GetTask("1-1")
	b, _ := svc.GetTask("1-1")
	if a.Segments[0].Target != b.Segments[0].Target {
		t.Errorf("普通任务两次读取内容应一致")
	}
	a.Title = "被改标题"
	c, _ := svc.GetTask("1-1")
	if c.Title == "被改标题" {
		t.Errorf("GetTask 应返回副本")
	}
}

func TestSettingsAndReset(t *testing.T) {
	svc := newTestService(t)
	st := Settings{FreeMode: true, Sound: false, ShowFinger: false, ShowPinyin: false}
	saved, err := svc.SaveSettings(st)
	if err != nil || saved != st {
		t.Fatalf("保存设置失败: %v %+v", err, saved)
	}
	if _, err := svc.SaveResult(ResultInput{TaskID: "1-1", CPM: 70, Acc: 100, Seconds: 30, Chars: 79}); err != nil {
		t.Fatal(err)
	}

	// 自由练习开启后所有关卡解锁
	v := svc.GetCurriculum()
	for i, s := range v.Stages {
		if !s.Unlocked {
			t.Errorf("自由练习下第 %d 关应解锁", i+1)
		}
		for _, tm := range s.Tasks {
			if !tm.Unlocked {
				t.Errorf("自由练习下任务 %s 应解锁", tm.ID)
			}
		}
	}

	// 清空进度：任务/历史/时长/成语全清，但保留设置
	if err := svc.ResetProgress(); err != nil {
		t.Fatal(err)
	}
	p := svc.GetProgress()
	if len(p.Tasks) != 0 || len(p.History) != 0 || len(p.IdiomSeen) != 0 || p.TotalSeconds != 0 || p.TotalChars != 0 {
		t.Errorf("清空后进度应为空: %+v", p)
	}
	if p.Settings != st {
		t.Errorf("清空进度应保留设置: %+v", p.Settings)
	}
}

func TestProgressPersistsAcrossRestart(t *testing.T) {
	svc := newTestService(t)
	if _, err := svc.SaveResult(ResultInput{TaskID: "1-1", CPM: 75, Acc: 99, Seconds: 25, Chars: 79}); err != nil {
		t.Fatal(err)
	}
	before := svc.GetProgress()

	// 同一配置目录下重新创建服务，应读回刚才的进度
	svc2, err := NewService()
	if err != nil {
		t.Fatal(err)
	}
	after := svc2.GetProgress()
	if len(after.Tasks) != 1 || after.Tasks["1-1"].Stars != 2 || after.Tasks["1-1"].BestCPM != 75 {
		t.Errorf("重启后进度丢失: %+v", after.Tasks)
	}
	if len(after.History) != len(before.History) || after.TotalChars != before.TotalChars {
		t.Errorf("重启后历史/累计数据不一致")
	}
	if filepath.Base(svc.DataPath()) != "progress.json" {
		t.Errorf("进度文件路径异常: %s", svc.DataPath())
	}
	if _, err := os.Stat(svc.DataPath()); err != nil {
		t.Errorf("进度文件应已写入: %v", err)
	}
}

func TestDumpTo(t *testing.T) {
	svc := newTestService(t)
	out := filepath.Join(t.TempDir(), "dump.json")
	if err := svc.DumpTo(out); err != nil {
		t.Fatalf("导出失败: %v", err)
	}
	raw, err := os.ReadFile(out)
	if err != nil {
		t.Fatal(err)
	}
	var payload struct {
		View     map[string]any `json:"view"`
		Tasks    map[string]any `json:"tasks"`
		Progress Progress       `json:"progress"`
		Order    []string       `json:"order"`
		Idioms   []IdiomHit     `json:"idioms"`
	}
	if err := json.Unmarshal(raw, &payload); err != nil {
		t.Fatalf("导出的 JSON 无法解析: %v", err)
	}
	if len(payload.Tasks) != 58 || len(payload.Order) != 58 {
		t.Errorf("导出任务数不正确: tasks=%d order=%d", len(payload.Tasks), len(payload.Order))
	}
	if payload.Progress.History == nil || payload.Progress.IdiomSeen == nil {
		t.Errorf("默认进度的切片应序列化为 [] 而不是 null")
	}
	if len(payload.Idioms) < 29000 {
		t.Errorf("导出应包含成语词典全量，实际 %d 条", len(payload.Idioms))
	}
}

func TestSearchIdioms(t *testing.T) {
	svc := newTestService(t)

	all := svc.SearchIdioms("", false, 0, 20)
	if all.Total < 29000 {
		t.Fatalf("词典全量应超过 29000 条，实际 %d", all.Total)
	}
	if all.Common != 882 {
		t.Errorf("常用成语应为 882 条，实际 %d", all.Common)
	}
	if len(all.Items) != 20 {
		t.Errorf("首页应返回 20 条，实际 %d", len(all.Items))
	}
	if all.Items[0].Word != "一心一意" || all.Items[0].Pinyin == "" || all.Items[0].Exp == "" || !all.Items[0].Common {
		t.Errorf("首条结果异常: %+v", all.Items[0])
	}

	// 汉字子串检索
	han := svc.SearchIdioms("一心", false, 0, 60)
	if han.Total == 0 {
		t.Fatalf("按汉字“一心”应能搜到成语")
	}
	found := false
	for _, it := range han.Items {
		if it.Word == "一心一意" {
			found = true
		}
	}
	if !found {
		t.Errorf("“一心”的检索结果应包含 一心一意")
	}

	// 无声调全拼 / 首字母 / 带声调拼音都应命中
	for _, q := range []string{"yimingjingren", "ymjr", "yī míng jīng rén", "yi ming"} {
		page := svc.SearchIdioms(q, false, 0, 60)
		hit := false
		for _, it := range page.Items {
			if it.Word == "一鸣惊人" {
				hit = true
				break
			}
		}
		if !hit {
			t.Errorf("查询 %q 应命中 一鸣惊人，实际 total=%d", q, page.Total)
		}
	}

	// 只在常用里搜：生僻成语“阿鼻地狱”不在常用白名单
	rare := svc.SearchIdioms("阿鼻地狱", false, 0, 10)
	if rare.Total != 1 || rare.Items[0].Word != "阿鼻地狱" || rare.Items[0].Common {
		t.Errorf("全量检索应收录 阿鼻地狱 且非常用: %+v", rare)
	}
	rareCommon := svc.SearchIdioms("阿鼻地狱", true, 0, 10)
	if rareCommon.Total != 0 {
		t.Errorf("只搜常用时不应命中 阿鼻地狱，实际 %d", rareCommon.Total)
	}

	// 分页不重复
	page1 := svc.SearchIdioms("一", false, 0, 10)
	page2 := svc.SearchIdioms("一", false, 10, 10)
	if page1.Total != page2.Total || len(page2.Items) == 0 {
		t.Fatalf("分页 total 应一致且第二页非空: %d/%d", page1.Total, page2.Total)
	}
	seen := map[string]bool{}
	for _, it := range append(page1.Items, page2.Items...) {
		if seen[it.Word] {
			t.Errorf("分页结果出现重复: %s", it.Word)
		}
		seen[it.Word] = true
	}

	// 无结果时 Items 为 [] 而非 nil
	empty := svc.SearchIdioms("这个成语肯定不存在xyz", false, 0, 10)
	if empty.Total != 0 || empty.Items == nil || len(empty.Items) != 0 {
		t.Errorf("无结果时应返回空切片: %+v", empty)
	}
}

func TestLegacyProgressMigrates(t *testing.T) {
	dir := t.TempDir()
	t.Setenv("APPDATA", dir)
	t.Setenv("XDG_CONFIG_HOME", dir)

	oldDir := filepath.Join(dir, "typing-coach")
	if err := os.MkdirAll(oldDir, 0o755); err != nil {
		t.Fatal(err)
	}
	legacy := `{"version":1,"settings":{"freeMode":true,"sound":false,"showFinger":true,"showPinyin":true},` +
		`"tasks":{"1-1":{"stars":3,"bestCpm":88,"bestAcc":100,"attempts":1}},"history":[],"idiomSeen":[],"totalSeconds":12,"totalChars":30}`
	if err := os.WriteFile(filepath.Join(oldDir, "progress.json"), []byte(legacy), 0o644); err != nil {
		t.Fatal(err)
	}

	svc, err := NewService()
	if err != nil {
		t.Fatalf("创建服务失败: %v", err)
	}
	p := svc.GetProgress()
	if !p.Settings.FreeMode || p.Settings.Sound {
		t.Errorf("旧进度设置未迁移: %+v", p.Settings)
	}
	if p.Tasks["1-1"].Stars != 3 || p.TotalChars != 30 {
		t.Errorf("旧进度成绩未迁移: tasks=%+v totalChars=%d", p.Tasks["1-1"], p.TotalChars)
	}
	if _, err := os.Stat(svc.DataPath()); err != nil {
		t.Errorf("新位置应生成 progress.json: %v", err)
	}
	if _, err := os.Stat(filepath.Join(oldDir, "progress.json")); err != nil {
		t.Errorf("旧进度文件应保留作为备份: %v", err)
	}
}
