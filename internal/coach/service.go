// Package coach 暴露给前端的服务：课程、任务、进度与设置。
package coach

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"
	"unicode"

	"functype/internal/curriculum"
	"functype/internal/data"
)

// idiomIndex 是成语检索用的预计算索引。
type idiomIndex struct {
	idiom    *data.Idiom
	full     string // 无声调全拼（无空格），如 yimengjingren
	initials string // 每字首字母，如 ymjr
}

// Service 是绑定到前端的服务。
type CoachService struct {
	mu       sync.Mutex
	content  *data.Content
	stages   []curriculum.Stage
	tasks    map[string]*curriculum.Task
	order    []string
	store    *Store
	idiomIdx []idiomIndex
}

func buildIdiomIndex(c *data.Content) []idiomIndex {
	idx := make([]idiomIndex, 0, len(c.Idioms))
	for i := range c.Idioms {
		it := &c.Idioms[i]
		var full, ini strings.Builder
		for _, u := range it.Units {
			if u.K == "" {
				continue
			}
			full.WriteString(u.K)
			ini.WriteByte(u.K[0])
		}
		idx = append(idx, idiomIndex{idiom: it, full: full.String(), initials: ini.String()})
	}
	return idx
}

// NewService 加载素材并构建课程。
func NewService() (*CoachService, error) {
	c, err := data.Get()
	if err != nil {
		return nil, err
	}
	store, err := NewStore()
	if err != nil {
		return nil, err
	}
	s := &CoachService{
		content:  c,
		stages:   curriculum.Build(c),
		tasks:    map[string]*curriculum.Task{},
		store:    store,
		idiomIdx: buildIdiomIndex(c),
	}
	for i := range s.stages {
		for j := range s.stages[i].Tasks {
			t := &s.stages[i].Tasks[j]
			s.tasks[t.ID] = t
			s.order = append(s.order, t.ID)
		}
	}
	return s, nil
}

func (s *CoachService) progressInfo(p Progress) map[string]curriculum.ProgressInfo {
	out := make(map[string]curriculum.ProgressInfo, len(p.Tasks))
	for id, r := range p.Tasks {
		out[id] = curriculum.ProgressInfo{Stars: r.Stars, BestCPM: r.BestCPM, BestAcc: r.BestAcc}
	}
	return out
}

// GetCurriculum 返回关卡地图（含教学内容和每个任务的解锁状态）。
func (s *CoachService) GetCurriculum() curriculum.View {
	s.mu.Lock()
	defer s.mu.Unlock()
	p := s.store.Snapshot()
	return curriculum.BuildView(s.stages, p.Settings.FreeMode, s.progressInfo(p))
}

// GetTask 返回任务的完整内容。随机任务每次调用都会重新抽题。
func (s *CoachService) GetTask(id string) (*curriculum.Task, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	t, ok := s.tasks[id]
	if !ok {
		return nil, fmt.Errorf("任务不存在: %s", id)
	}
	if t.Special == "random-idioms" {
		cp := *t
		curriculum.RefreshRandomTask(&cp, s.content, time.Now().UnixNano())
		return &cp, nil
	}
	cp := *t
	return &cp, nil
}

// GetProgress 返回当前进度与设置。
func (s *CoachService) GetProgress() Progress {
	return s.store.Snapshot()
}

// IdiomHit 是成语词典的一条检索结果。
type IdiomHit struct {
	Word   string `json:"word"`
	Pinyin string `json:"pinyin"`
	Exp    string `json:"exp"`
	Der    string `json:"der"`
	Ex     string `json:"ex"`
	Common bool   `json:"common"`
}

// IdiomPage 是成语检索的分页结果。
type IdiomPage struct {
	Total  int        `json:"total"`  // 命中的成语数
	Common int        `json:"common"` // 词典中常用成语总数
	Items  []IdiomHit `json:"items"`
}

var idiomToneFold = map[rune]string{
	'ā': "a", 'á': "a", 'ǎ': "a", 'à': "a",
	'ē': "e", 'é': "e", 'ě': "e", 'è': "e",
	'ī': "i", 'í': "i", 'ǐ': "i", 'ì': "i",
	'ō': "o", 'ó': "o", 'ǒ': "o", 'ò': "o",
	'ū': "u", 'ú': "u", 'ǔ': "u", 'ù': "u",
	'ǖ': "v", 'ǘ': "v", 'ǚ': "v", 'ǜ': "v", 'ü': "v",
}

// normalizeIdiomQuery 把拼音查询归一化为小写、无声调、无空格的字母串。
func normalizeIdiomQuery(q string) string {
	var b strings.Builder
	for _, r := range strings.ToLower(q) {
		if r >= 'a' && r <= 'z' {
			b.WriteRune(r)
			continue
		}
		if v, ok := idiomToneFold[r]; ok {
			b.WriteString(v)
		}
	}
	return b.String()
}

// SearchIdioms 检索成语词典。
//   - query 为空时按词典顺序返回；
//   - query 含汉字时按成语子串匹配；
//   - query 为拼音/首字母时，支持无声调全拼（如 yimengjingren）与每字首字母（如 ymjr）匹配；
//   - commonOnly 为 true 时只搜常用成语。
//
// offset/limit 分页，limit 默认 60、最大 100。
func (s *CoachService) SearchIdioms(query string, commonOnly bool, offset, limit int) IdiomPage {
	if limit <= 0 {
		limit = 60
	}
	if limit > 100 {
		limit = 100
	}
	if offset < 0 {
		offset = 0
	}
	q := strings.TrimSpace(strings.ToLower(query))
	hasHan := strings.IndexFunc(q, func(r rune) bool { return unicode.Is(unicode.Han, r) }) >= 0
	qp := normalizeIdiomQuery(q)

	page := IdiomPage{Items: make([]IdiomHit, 0, limit)}
	for i := range s.idiomIdx {
		e := &s.idiomIdx[i]
		if e.idiom.Common {
			page.Common++
		}
		if commonOnly && !e.idiom.Common {
			continue
		}
		if q != "" {
			if hasHan {
				if !strings.Contains(e.idiom.W, q) {
					continue
				}
			} else if qp == "" || (!strings.Contains(e.full, qp) && !strings.Contains(e.initials, qp)) {
				continue
			}
		}
		if page.Total >= offset && len(page.Items) < limit {
			page.Items = append(page.Items, toIdiomHit(e.idiom))
		}
		page.Total++
	}
	return page
}

func toIdiomHit(it *data.Idiom) IdiomHit {
	return IdiomHit{
		Word:   it.W,
		Pinyin: data.TonedPinyin(it.Units),
		Exp:    it.Exp,
		Der:    it.Der,
		Ex:     it.Ex,
		Common: it.Common,
	}
}

// ResultInput 是一次练习成绩。
type ResultInput struct {
	TaskID     string   `json:"taskId"`
	CPM        float64  `json:"cpm"`
	Acc        float64  `json:"acc"`
	Seconds    float64  `json:"seconds"`
	Errors     int      `json:"errors"`
	Chars      int      `json:"chars"`
	IdiomWords []string `json:"idiomWords,omitempty"` // 本次实际练到的成语（随机闯关每次抽题不同，以实际出现的为准）
}

// ResultOut 是保存成绩后的结果。
type ResultOut struct {
	TaskID    string          `json:"taskId"`
	Stars     int             `json:"stars"`
	PrevStars int             `json:"prevStars"`
	NewBest   bool            `json:"newBest"`
	Unlocked  []string        `json:"unlocked"`
	Progress  Progress        `json:"progress"`
	View      curriculum.View `json:"view"`
}

// SaveResult 保存一次练习成绩并返回最新进度。
func (s *CoachService) SaveResult(in ResultInput) (*ResultOut, error) {
	s.mu.Lock()
	t, ok := s.tasks[in.TaskID]
	if !ok {
		s.mu.Unlock()
		return nil, fmt.Errorf("任务不存在: %s", in.TaskID)
	}
	before := s.store.Snapshot()
	beforeView := curriculum.BuildView(s.stages, before.Settings.FreeMode, s.progressInfo(before))

	stars := curriculum.TaskStars(t, in.CPM, in.Acc)
	prev := before.Tasks[in.TaskID]
	now := time.Now().Format("2006-01-02 15:04:05")

	err := s.store.Mutate(func(p *Progress) {
		rec := p.Tasks[in.TaskID]
		rec.Attempts++
		rec.LastCPM = in.CPM
		rec.LastAcc = in.Acc
		rec.LastAt = now
		if stars > rec.Stars {
			rec.Stars = stars
		}
		if in.CPM > rec.BestCPM {
			rec.BestCPM = in.CPM
		}
		if in.Acc > rec.BestAcc {
			rec.BestAcc = in.Acc
		}
		p.Tasks[in.TaskID] = rec

		p.History = append(p.History, HistoryEntry{
			TaskID: in.TaskID, CPM: in.CPM, Acc: in.Acc, Stars: stars,
			Seconds: in.Seconds, Chars: in.Chars, At: now,
		})
		if len(p.History) > 300 {
			p.History = p.History[len(p.History)-300:]
		}
		p.TotalSeconds += in.Seconds
		p.TotalChars += in.Chars

		// 成语任务记录练过的成语：以本次实际上屏的成语为准（随机闯关每次抽题不同），
		// 旧版前端没传时回退到任务自带的段落。
		words := in.IdiomWords
		if len(words) == 0 && len(t.Segments) > 0 && t.Segments[0].Note != nil {
			for _, seg := range t.Segments {
				if seg.Note != nil {
					words = append(words, seg.Note.Word)
				}
			}
		}
		if len(words) > 0 {
			seen := map[string]bool{}
			for _, w := range p.IdiomSeen {
				seen[w] = true
			}
			for _, w := range words {
				if w != "" && !seen[w] {
					seen[w] = true
					p.IdiomSeen = append(p.IdiomSeen, w)
				}
			}
			if len(p.IdiomSeen) > 3000 {
				p.IdiomSeen = p.IdiomSeen[len(p.IdiomSeen)-3000:]
			}
		}
	})
	s.mu.Unlock()
	if err != nil {
		return nil, err
	}

	after := s.store.Snapshot()
	afterView := curriculum.BuildView(s.stages, after.Settings.FreeMode, s.progressInfo(after))

	unlocked := []string{}
	unlockedBefore := map[string]bool{}
	for _, st := range beforeView.Stages {
		for _, tm := range st.Tasks {
			unlockedBefore[tm.ID] = tm.Unlocked
		}
	}
	for _, st := range afterView.Stages {
		for _, tm := range st.Tasks {
			if tm.Unlocked && !unlockedBefore[tm.ID] {
				unlocked = append(unlocked, tm.ID)
			}
		}
	}

	// 新纪录：星级提高，或者星级不变但速度刷新了个人最好成绩（未通过时不算）
	newBest := stars > prev.Stars || (stars > 0 && stars == prev.Stars && in.CPM > prev.BestCPM)

	return &ResultOut{
		TaskID:    in.TaskID,
		Stars:     stars,
		PrevStars: prev.Stars,
		NewBest:   newBest,
		Unlocked:  unlocked,
		Progress:  after,
		View:      afterView,
	}, nil
}

// SaveSettings 保存设置。
func (s *CoachService) SaveSettings(st Settings) (Settings, error) {
	err := s.store.Mutate(func(p *Progress) { p.Settings = st })
	if err != nil {
		return Settings{}, err
	}
	return st, nil
}

// ResetProgress 清空练习进度（保留设置）。
func (s *CoachService) ResetProgress() error {
	return s.store.Reset()
}

// DataPath 返回进度文件位置，方便用户备份。
func (s *CoachService) DataPath() string { return s.store.Path() }

// ReportReady 记录前端已成功加载课程，写到数据目录下的 app.log，便于排查启动问题。
func (s *CoachService) ReportReady(detail string) error {
	dir := filepath.Dir(s.store.Path())
	f, err := os.OpenFile(filepath.Join(dir, "app.log"), os.O_CREATE|os.O_WRONLY|os.O_APPEND, 0o644)
	if err != nil {
		return err
	}
	defer f.Close()
	_, err = fmt.Fprintf(f, "%s frontend-ready %s\n", time.Now().Format("2006-01-02 15:04:05"), detail)
	return err
}

// DumpTo 把课程、任务和进度导出为 JSON，用于浏览器预览调试。
func (s *CoachService) DumpTo(path string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	p := s.store.Snapshot()
	tasks := map[string]curriculum.Task{}
	for id, t := range s.tasks {
		tasks[id] = *t
	}
	payload := map[string]any{
		"view":     curriculum.BuildView(s.stages, p.Settings.FreeMode, s.progressInfo(p)),
		"tasks":    tasks,
		"progress": p,
		"order":    s.order,
	}
	// 成语词典全量（供浏览器预览模式的词典检索使用）
	idioms := make([]IdiomHit, 0, len(s.idiomIdx))
	for _, e := range s.idiomIdx {
		idioms = append(idioms, toIdiomHit(e.idiom))
	}
	payload["idioms"] = idioms
	raw, err := json.Marshal(payload)
	if err != nil {
		return err
	}
	return os.WriteFile(path, raw, 0o644)
}
