package coach

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"sync"
)

// TaskRecord 是单个任务的练习记录。
type TaskRecord struct {
	Stars    int     `json:"stars"`
	BestCPM  float64 `json:"bestCpm"`
	BestAcc  float64 `json:"bestAcc"`
	Attempts int     `json:"attempts"`
	LastCPM  float64 `json:"lastCpm"`
	LastAcc  float64 `json:"lastAcc"`
	LastAt   string  `json:"lastAt"`
}

// HistoryEntry 是一次练习的流水记录。
type HistoryEntry struct {
	TaskID  string  `json:"taskId"`
	CPM     float64 `json:"cpm"`
	Acc     float64 `json:"acc"`
	Stars   int     `json:"stars"`
	Seconds float64 `json:"seconds"`
	Chars   int     `json:"chars"`
	At      string  `json:"at"`
}

// Settings 是用户设置。
type Settings struct {
	FreeMode   bool `json:"freeMode"`   // 自由练习：解锁全部关卡
	Sound      bool `json:"sound"`      // 按键音效
	ShowFinger bool `json:"showFinger"` // 显示手指提示
	ShowPinyin bool `json:"showPinyin"` // 中文练习时显示拼音提示
}

// Progress 是全部持久化数据。
type Progress struct {
	Version      int                   `json:"version"`
	Settings     Settings              `json:"settings"`
	Tasks        map[string]TaskRecord `json:"tasks"`
	History      []HistoryEntry        `json:"history"`
	IdiomSeen    []string              `json:"idiomSeen"`
	TotalSeconds float64               `json:"totalSeconds"`
	TotalChars   int                   `json:"totalChars"`
}

// Store 负责把进度读写到本地 JSON 文件。
type Store struct {
	mu   sync.Mutex
	path string
	p    Progress
}

const (
	// dataDirName 是用户数据目录名：%APPDATA%\FunType（macOS/Linux 为配置目录下的 FunType）。
	dataDirName = "FunType"
	// legacyDataDirName 是改名前的数据目录名，用于把老用户的进度自动迁移过来。
	legacyDataDirName = "typing-coach"
)

// DataDir 返回用户数据目录（进度与日志都放在这里）。
func DataDir() (string, error) {
	base, err := os.UserConfigDir()
	if err != nil {
		return "", fmt.Errorf("获取用户配置目录失败: %w", err)
	}
	return filepath.Join(base, dataDirName), nil
}

// NewStore 创建存储，文件位于用户配置目录下的 FunType/progress.json。
func NewStore() (*Store, error) {
	dir, err := DataDir()
	if err != nil {
		return nil, err
	}
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return nil, fmt.Errorf("创建数据目录失败: %w", err)
	}
	s := &Store{path: filepath.Join(dir, "progress.json")}
	migrateLegacyProgress(s.path)
	if err := s.load(); err != nil {
		return nil, err
	}
	return s, nil
}

// migrateLegacyProgress 在新位置还没有进度文件时，把旧目录 typing-coach 里的进度复制过来，
// 避免改名“趣打字”后老用户丢失已有成绩。旧文件保留不动，作为备份。
func migrateLegacyProgress(newPath string) {
	if _, err := os.Stat(newPath); err == nil {
		return
	}
	base, err := os.UserConfigDir()
	if err != nil {
		return
	}
	oldPath := filepath.Join(base, legacyDataDirName, "progress.json")
	raw, err := os.ReadFile(oldPath)
	if err != nil {
		return
	}
	_ = os.WriteFile(newPath, raw, 0o644)
}

func defaultProgress() Progress {
	return Progress{
		Version: 1,
		Settings: Settings{
			FreeMode:   false,
			Sound:      true,
			ShowFinger: true,
			ShowPinyin: true,
		},
		Tasks:     map[string]TaskRecord{},
		History:   []HistoryEntry{},
		IdiomSeen: []string{},
	}
}

func (s *Store) load() error {
	s.p = defaultProgress()
	raw, err := os.ReadFile(s.path)
	if err != nil {
		if os.IsNotExist(err) {
			return nil
		}
		return fmt.Errorf("读取进度文件失败: %w", err)
	}
	var p Progress
	if err := json.Unmarshal(raw, &p); err != nil {
		// 文件损坏时不阻断启动，退回默认进度
		return nil
	}
	if p.Tasks == nil {
		p.Tasks = map[string]TaskRecord{}
	}
	if p.History == nil {
		p.History = []HistoryEntry{}
	}
	if p.IdiomSeen == nil {
		p.IdiomSeen = []string{}
	}
	if p.Version == 0 {
		p.Version = 1
	}
	s.p = p
	return nil
}

// Snapshot 返回当前进度的副本。
func (s *Store) Snapshot() Progress {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.snapshotLocked()
}

func (s *Store) snapshotLocked() Progress {
	out := s.p
	out.Tasks = make(map[string]TaskRecord, len(s.p.Tasks))
	for k, v := range s.p.Tasks {
		out.Tasks[k] = v
	}
	// 注意：空切片必须序列化成 [] 而不是 null，前端会直接读 length
	out.History = make([]HistoryEntry, len(s.p.History))
	copy(out.History, s.p.History)
	out.IdiomSeen = make([]string, len(s.p.IdiomSeen))
	copy(out.IdiomSeen, s.p.IdiomSeen)
	return out
}

// Save 把当前进度写盘。
func (s *Store) Save() error {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.saveLocked()
}

func (s *Store) saveLocked() error {
	raw, err := json.MarshalIndent(s.p, "", "  ")
	if err != nil {
		return fmt.Errorf("序列化进度失败: %w", err)
	}
	tmp := s.path + ".tmp"
	if err := os.WriteFile(tmp, raw, 0o644); err != nil {
		return fmt.Errorf("写入进度文件失败: %w", err)
	}
	if err := os.Rename(tmp, s.path); err != nil {
		return fmt.Errorf("替换进度文件失败: %w", err)
	}
	return nil
}

// Path 返回进度文件路径。
func (s *Store) Path() string { return s.path }

// Mutate 在加锁的情况下修改进度并写盘。
func (s *Store) Mutate(fn func(p *Progress)) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	fn(&s.p)
	return s.saveLocked()
}

// Reset 恢复默认进度（保留设置）。
func (s *Store) Reset() error {
	s.mu.Lock()
	defer s.mu.Unlock()
	settings := s.p.Settings
	s.p = defaultProgress()
	s.p.Settings = settings
	return s.saveLocked()
}
