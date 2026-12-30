// Package data 内嵌练习内容（由 tools/build_content.mjs 生成）。
package data

import (
	_ "embed"
	"encoding/json"
	"fmt"
	"strings"
	"sync"
)

//go:embed content.json
var contentJSON []byte

// Unit 是文本中的一个字符单元。
// C=原字符  P=带声调拼音  K=打字用的无声调拼音（ü 写作 v），标点的 K 为空。
type Unit struct {
	C string `json:"c"`
	P string `json:"p"`
	K string `json:"k"`
}

// TextItem 是一句/一段文本及其逐字拼音。
type TextItem struct {
	T      string `json:"t"`
	Title  string `json:"title,omitempty"`
	Author string `json:"author,omitempty"`
	Units  []Unit `json:"units"`
}

// Final 是韵母，D 为展示形式，K 为键盘输入形式（ü -> v）。
type Final struct {
	D string `json:"d"`
	K string `json:"k"`
}

// Idiom 是一条成语及其释义。
// Common 为 true 表示常用成语（白名单），第 9 关固定任务与随机抽题只取常用成语。
type Idiom struct {
	W      string `json:"w"`
	Units  []Unit `json:"units"`
	Exp    string `json:"exp"`
	Der    string `json:"der"`
	Ex     string `json:"ex"`
	Common bool   `json:"c,omitempty"`
}

// Content 是全部练习素材。
type Content struct {
	Initials        []string   `json:"initials"`
	Finals          []Final    `json:"finals"`
	WholeSyllables  []string   `json:"wholeSyllables"`
	SyllableWords   []string   `json:"syllableWords"`
	PinyinSentences []TextItem `json:"pinyinSentences"`
	CnSentences     []TextItem `json:"cnSentences"`
	PinyinArticles  []TextItem `json:"pinyinArticles"`
	CnArticles      []TextItem `json:"cnArticles"`
	Words           []string   `json:"words"`
	Idioms          []Idiom    `json:"idioms"`
}

var (
	once    sync.Once
	loaded  *Content
	loadErr error
)

// Get 返回解析后的内容（只解析一次）。
func Get() (*Content, error) {
	once.Do(func() {
		var c Content
		if err := json.Unmarshal(contentJSON, &c); err != nil {
			loadErr = fmt.Errorf("解析 content.json 失败: %w", err)
			return
		}
		loaded = &c
	})
	return loaded, loadErr
}

// PinyinTarget 生成拼音模式的目标串：每个汉字一个音节，音节间空格，标点跳过。
func PinyinTarget(units []Unit) string {
	parts := make([]string, 0, len(units))
	for _, u := range units {
		if u.K != "" {
			parts = append(parts, u.K)
		}
	}
	return strings.Join(parts, " ")
}

// TonedPinyin 生成带声调的拼音串（用于成语卡片）。
func TonedPinyin(units []Unit) string {
	parts := make([]string, 0, len(units))
	for _, u := range units {
		if u.P != "" {
			parts = append(parts, u.P)
		}
	}
	return strings.Join(parts, " ")
}
