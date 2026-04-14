function escapeHtml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function renderInline(text) {
  return text
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/`(.+?)`/g, "<code>$1</code>");
}

function parseTable(lines, startIndex) {
  const rows = [];
  let index = startIndex;
  while (index < lines.length && lines[index].includes("|")) {
    rows.push(lines[index]);
    index += 1;
  }

  if (rows.length < 2 || !rows[1].includes("---")) {
    return null;
  }

  const headers = rows[0]
    .split("|")
    .map((v) => v.trim())
    .filter(Boolean);
  const bodyRows = rows.slice(2).map((line) =>
    line
      .split("|")
      .map((v) => v.trim())
      .filter(Boolean)
  );

  const html = `
    <table>
      <thead><tr>${headers.map((h) => `<th>${renderInline(escapeHtml(h))}</th>`).join("")}</tr></thead>
      <tbody>
        ${bodyRows
          .map((row) => `<tr>${row.map((c) => `<td>${renderInline(escapeHtml(c))}</td>`).join("")}</tr>`)
          .join("")}
      </tbody>
    </table>
  `;
  return { html, nextIndex: index };
}

export function renderMarkdown(markdown) {
  const lines = markdown.split("\n");
  const htmlParts = [];
  let inList = false;
  let inOrderedList = false;

  const closeLists = () => {
    if (inList) {
      htmlParts.push("</ul>");
      inList = false;
    }
    if (inOrderedList) {
      htmlParts.push("</ol>");
      inOrderedList = false;
    }
  };

  for (let i = 0; i < lines.length; i += 1) {
    const rawLine = lines[i];
    const line = rawLine.trim();

    if (!line) {
      closeLists();
      continue;
    }

    const table = parseTable(lines, i);
    if (table) {
      closeLists();
      htmlParts.push(table.html);
      i = table.nextIndex - 1;
      continue;
    }

    if (line.startsWith("### ")) {
      closeLists();
      htmlParts.push(`<h3>${renderInline(escapeHtml(line.slice(4)))}</h3>`);
      continue;
    }
    if (line.startsWith("## ")) {
      closeLists();
      htmlParts.push(`<h2>${renderInline(escapeHtml(line.slice(3)))}</h2>`);
      continue;
    }

    if (line.startsWith("- ")) {
      if (!inList) {
        closeLists();
        htmlParts.push("<ul>");
        inList = true;
      }
      htmlParts.push(`<li>${renderInline(escapeHtml(line.slice(2)))}</li>`);
      continue;
    }

    if (/^\d+\.\s/.test(line)) {
      if (!inOrderedList) {
        closeLists();
        htmlParts.push("<ol>");
        inOrderedList = true;
      }
      htmlParts.push(`<li>${renderInline(escapeHtml(line.replace(/^\d+\.\s/, "")))}</li>`);
      continue;
    }

    closeLists();
    htmlParts.push(`<p>${renderInline(escapeHtml(line))}</p>`);
  }

  closeLists();
  return htmlParts.join("");
}
