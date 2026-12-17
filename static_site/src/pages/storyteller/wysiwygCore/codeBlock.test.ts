import { Editor } from "@tiptap/core";
import { describe, expect, it } from "vitest";

import { wysiwygCoreExtensions } from "./extensions";
import {
  groupParagraphsByBlockKind,
  markdownToDoc,
  parseMarkdownToParagraphs,
} from "./parser";
import { serializeDocToMarkdown } from "./serializer";
import { getStorytellerCodeBlockHighlightTokens } from "./storytellerCodeBlockHighlight";

describe("storyteller code block", () => {
  it("把 fenced code block 解析成單一 storytellerCodeBlock node", () => {
    const doc = markdownToDoc(
      [
        '```go id="code_1"',
        "func main() {",
        '\tfmt.Println("hi")',
        "}",
        "```",
      ].join("\n"),
    );

    expect(doc.content).toHaveLength(1);
    expect(doc.content?.[0]).toEqual({
      type: "storytellerCodeBlock",
      attrs: { markerId: "code_1", language: "go" },
      content: [
        {
          type: "text",
          text: 'func main() {\n\tfmt.Println("hi")\n}',
        },
      ],
    });
  });

  it("序列化 storytellerCodeBlock 時輸出 GFM fence 與 id 屬性", () => {
    expect(
      serializeDocToMarkdown({
        type: "doc",
        content: [
          {
            type: "storytellerCodeBlock",
            attrs: { markerId: "code_1", language: "json" },
            content: [{ type: "text", text: '{ "ok": true }' }],
          },
        ],
      }),
    ).toBe(['```json id="code_1"', '{ "ok": true }', "```"].join("\n"));
  });

  it("code block 內容不解析行內 mark", () => {
    const [paragraph] = parseMarkdownToParagraphs(
      ["```typescript", "**not bold**", "```"].join("\n"),
    );

    expect(paragraph.codeBlock).toBe(true);
    expect(paragraph.runs).toEqual([{ text: "**not bold**", marks: [] }]);
  });

  // 回歸：表格列曾漏帶 sourceLineIndex，code block 之後的表格在閱讀頁會被前面的行取代。
  it("code block 之後的表格列仍對應到原始行號", () => {
    const content = [
      "```",
      "a",
      "b",
      "```",
      '⟦table tableId="tbl_a" rowId="row_1"⟧| 角色 | 任務 |⟦/table⟧',
    ].join("\n");
    const groups = groupParagraphsByBlockKind(parseMarkdownToParagraphs(content));

    expect(groups[1].blockKind).toBe("table");
    expect(groups[1].items[0].index).toBe(4);
  });

  it("常見語言縮寫與 toml 也能上色", () => {
    for (const [language, code] of [
      ["ts", "const a: number = 1"],
      ["js", 'const a = "x"'],
      ["py", "def f(): return 1"],
      ["sh", 'echo "hi"'],
      ["yml", "a: 1"],
      ["golang", "func main() {}"],
      ["toml", '[server]\nport = 8080\nname = "x"'],
    ]) {
      expect(
        getStorytellerCodeBlockHighlightTokens(language, code).length,
        language,
      ).toBeGreaterThan(0);
    }
    expect(getStorytellerCodeBlockHighlightTokens("java", "class A {}")).toEqual([]);
  });

  it("insert command 建立真正 code block", () => {
    const editor = new Editor({
      extensions: wysiwygCoreExtensions,
      content: markdownToDoc(""),
    });

    try {
      expect(
        editor.commands.insertStorytellerCodeBlock({ language: "go" }),
      ).toBe(true);
      expect(editor.state.selection.$from.parent.type.name).toBe(
        "storytellerCodeBlock",
      );
    } finally {
      editor.destroy();
    }
  });
});
