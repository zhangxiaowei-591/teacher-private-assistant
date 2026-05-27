# K12 教材基础目录

这个目录存放教师私人助理的 K12 教材结构化主数据。

当前数据来自：

- `source/K12教材基础明细表_最终版.xlsx`：教材基础明细。
- `source/K12教材章节明细表_更新版.xlsx`：教材章节明细。

本目录包含教材基础目录和章节目录，不包含电子教材正文。

## 目录结构

- `source/`：原始数据文件，保留不改，方便追溯来源。
- `processed/k12_textbook_catalog.json`：扁平教材目录，适合后端读取、过滤和校验。
- `processed/k12_textbook_catalog.csv`：同一份扁平目录的 CSV 版本，方便人工查看和表格编辑。
- `processed/k12_textbook_hierarchy.json`：按“学段 -> 年级 -> 学科 -> 教材版本 -> 教材”组织的层级目录，适合前端级联选择。
- `processed/k12_textbook_chapters.json`：扁平章节目录，适合批量检索和校验。
- `processed/k12_textbook_chapters.csv`：同一份章节目录的 CSV 版本，方便人工查看。
- `processed/k12_textbook_chapter_index.json`：章节文件索引，程序可按 `textbook_id` 找到每本教材的独立章节文件。
- `processed/by_textbook/`：每本教材一个章节 JSON 文件，方便人工排查。
- `processed/chapter_quality_report.json`：章节数据匹配质量报告。
- `processed/version_aliases.json`：教材版本别名规则。
- `processed/summary.json`：本次数据规模摘要。

## 数据边界

本目录只负责“教材目录主数据”，不负责存放电子教材正文。

建议分工如下：

- K12 学段、年级、学科、教材版本、教材名称、出版社：放在本目录，作为结构化目录和检索元数据。
- 具体章节：放在章节目录中，与 `textbook_id` 关联。
- 电子教材正文：后续应放入教材知识库语料目录，按 `textbook_id`、`chapter_id`、页码或小节切块索引。

## 关键字段

- `textbook_id`：根据学段、年级、学科、教材版本、教材名称、出版社生成的稳定教材 ID。
- `stage`：学段。
- `grade`：年级。
- `subject`：学科。
- `textbook_version`：教材版本。
- `textbook_name`：教材名称。
- `publisher`：出版社。
- `volume_label`：从教材名称中初步识别出的册别或模块标签。
- `source_row`：来源 Excel 行号。
- `source_file`：来源文件路径。

## 章节目录

章节目录有两个入口：

- 人工排查入口：打开 `processed/by_textbook/`，每本教材一个文件。
- 程序调用入口：读取 `processed/k12_textbook_chapter_index.json`，按 `textbook_id` 找到 `chapter_file`，再读取对应章节文件。

章节记录的核心字段：

- `chapter_id`：根据 `textbook_id`、章节顺序、章节标题生成的稳定章节 ID。
- `textbook_id`：关联教材基础目录。
- `chapter_order`：该教材内章节顺序。
- `chapter_title`：章节标题，来自原始章节表。
- `match_status`：章节表教材与基础目录教材的匹配状态。

当前章节数据规模：

- 章节记录：423 条。
- 覆盖教材：25 本。
- 精确匹配基础目录：24 本。
- 按版本别名规则归一：1 本。

当前没有未匹配教材。匹配质量见 `processed/chapter_quality_report.json`。

## 版本别名规则

版本别名规则保存在 `processed/version_aliases.json`。

当前规则：

- 语文学科中，来源表的“人教版”按标准目录的“统编版”处理。

系统仍会保留 `source_textbook_version`，用于追溯原始表里的写法；程序使用标准化后的 `textbook_version`。

## 程序调用建议

重新生成目录数据：

```bash
make teacher-catalog
```

这个命令会读取 `source/` 下的两个 Excel，重建 `processed/` 下的目录、章节、章节索引、质量报告和每本教材独立章节文件，并同步前端当前使用的 JSON 快照到 `frontend/src/core/catalog/data/`。

后端读取章节时，推荐流程：

1. 读取 `processed/k12_textbook_catalog.json`，得到教材基础目录。
2. 读取 `processed/k12_textbook_chapter_index.json`，建立 `textbook_id -> chapter_file` 映射。
3. 当前端或智能体选中某个 `textbook_id` 后，加载对应的 `processed/by_textbook/*.json`。
4. 如果要做全局搜索或质量检查，再使用 `processed/k12_textbook_chapters.json`。

这样可以同时满足：

- 程序稳定调用：统一使用 `textbook_id` 和 `chapter_id`。
- 人工排查方便：每本教材独立文件，文件名包含学段、年级、学科、版本和教材名称。

## 后续扩展建议

章节目录不要写进业务代码。后续如果要补充单元、页码、课时、知识点，可以扩展章节记录，例如：

```json
{
  "chapter_id": "ch_xxx",
  "textbook_id": "tb_xxx",
  "chapter_order": 1,
  "unit_name": "第一单元",
  "chapter_title": "1 大青树下的小学",
  "lesson_order": 1,
  "page_start": 1,
  "page_end": 6,
  "knowledge_points": ["识字", "朗读"]
}
```

电子教材正文再通过 `textbook_id` 和 `chapter_id` 与目录关联。正文语料建议单独放入教材知识库目录，不放在本目录里。
