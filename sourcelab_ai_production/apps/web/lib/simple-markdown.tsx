import type { ReactNode } from "react";

/** Minimal, dependency-free markdown rendering for trusted local API content. */
function parseInline(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const regex = /(`[^`]+`|\*\*[^*]+\*\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let i = 0;
  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith("`")) {
      nodes.push(<code key={`${keyPrefix}-c${i}`}>{token.slice(1, -1)}</code>);
    } else {
      nodes.push(<strong key={`${keyPrefix}-b${i}`}>{token.slice(2, -2)}</strong>);
    }
    lastIndex = match.index + token.length;
    i += 1;
  }
  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }
  return nodes;
}

export function renderSimpleMarkdown(md: string): ReactNode[] {
  const lines = md.replace(/\r\n/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let para: string[] = [];
  let list: string[] | null = null;
  let listType: "ul" | "ol" = "ul";
  let key = 0;

  const flushPara = () => {
    if (para.length) {
      blocks.push(<p key={`b${key}`}>{parseInline(para.join(" "), `p${key}`)}</p>);
      key += 1;
      para = [];
    }
  };
  const flushList = () => {
    if (list && list.length) {
      const items = list.map((item, idx) => (
        <li key={`li${key}-${idx}`}>{parseInline(item, `li${key}-${idx}`)}</li>
      ));
      blocks.push(
        listType === "ul" ? <ul key={`b${key}`}>{items}</ul> : <ol key={`b${key}`}>{items}</ol>,
      );
      key += 1;
    }
    list = null;
  };

  for (const raw of lines) {
    const line = raw.trimEnd();
    if (!line.trim()) {
      flushPara();
      flushList();
      continue;
    }
    const heading = /^(#{1,3})\s+(.*)$/.exec(line);
    if (heading) {
      flushPara();
      flushList();
      const level = heading[1].length;
      const content = parseInline(heading[2], `h${key}`);
      if (level === 1) {
        blocks.push(<h1 key={`b${key}`}>{content}</h1>);
      } else if (level === 2) {
        blocks.push(<h2 key={`b${key}`}>{content}</h2>);
      } else {
        blocks.push(<h3 key={`b${key}`}>{content}</h3>);
      }
      key += 1;
      continue;
    }
    const ul = /^[-*]\s+(.*)$/.exec(line);
    const ol = /^\d+\.\s+(.*)$/.exec(line);
    if (ul) {
      flushPara();
      if (!list || listType !== "ul") {
        flushList();
        list = [];
        listType = "ul";
      }
      list.push(ul[1]);
      continue;
    }
    if (ol) {
      flushPara();
      if (!list || listType !== "ol") {
        flushList();
        list = [];
        listType = "ol";
      }
      list.push(ol[1]);
      continue;
    }
    flushList();
    para.push(line.trim());
  }
  flushPara();
  flushList();
  return blocks;
}
