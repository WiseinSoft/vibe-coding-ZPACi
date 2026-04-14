sap.ui.define([], function () {
  "use strict";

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
    var rows = [];
    var index = startIndex;
    while (index < lines.length && lines[index].includes("|")) {
      rows.push(lines[index]);
      index += 1;
    }

    if (rows.length < 2 || !rows[1].includes("---")) {
      return null;
    }

    var headers = rows[0]
      .split("|")
      .map(function (value) {
        return value.trim();
      })
      .filter(Boolean);

    var bodyRows = rows.slice(2).map(function (line) {
      return line
        .split("|")
        .map(function (value) {
          return value.trim();
        })
        .filter(Boolean);
    });

    var headerHtml = headers
      .map(function (header) {
        return "<th>" + renderInline(escapeHtml(header)) + "</th>";
      })
      .join("");

    var bodyHtml = bodyRows
      .map(function (row) {
        var rowHtml = row
          .map(function (cell) {
            return "<td>" + renderInline(escapeHtml(cell)) + "</td>";
          })
          .join("");
        return "<tr>" + rowHtml + "</tr>";
      })
      .join("");

    return {
      html:
        "<table><thead><tr>" +
        headerHtml +
        "</tr></thead><tbody>" +
        bodyHtml +
        "</tbody></table>",
      nextIndex: index,
    };
  }

  function renderMarkdown(markdown) {
    var lines = markdown.split("\n");
    var htmlParts = [];
    var inList = false;
    var inOrdered = false;

    function closeLists() {
      if (inList) {
        htmlParts.push("</ul>");
        inList = false;
      }
      if (inOrdered) {
        htmlParts.push("</ol>");
        inOrdered = false;
      }
    }

    for (var i = 0; i < lines.length; i += 1) {
      var rawLine = lines[i];
      var line = rawLine.trim();
      if (!line) {
        closeLists();
        continue;
      }

      var table = parseTable(lines, i);
      if (table) {
        closeLists();
        htmlParts.push(table.html);
        i = table.nextIndex - 1;
        continue;
      }

      if (line.startsWith("### ")) {
        closeLists();
        htmlParts.push("<h3>" + renderInline(escapeHtml(line.slice(4))) + "</h3>");
        continue;
      }
      if (line.startsWith("## ")) {
        closeLists();
        htmlParts.push("<h2>" + renderInline(escapeHtml(line.slice(3))) + "</h2>");
        continue;
      }
      if (line.startsWith("- ")) {
        if (!inList) {
          closeLists();
          htmlParts.push("<ul>");
          inList = true;
        }
        htmlParts.push("<li>" + renderInline(escapeHtml(line.slice(2))) + "</li>");
        continue;
      }
      if (/^\d+\.\s/.test(line)) {
        if (!inOrdered) {
          closeLists();
          htmlParts.push("<ol>");
          inOrdered = true;
        }
        htmlParts.push("<li>" + renderInline(escapeHtml(line.replace(/^\d+\.\s/, ""))) + "</li>");
        continue;
      }

      closeLists();
      htmlParts.push("<p>" + renderInline(escapeHtml(line)) + "</p>");
    }

    closeLists();
    return htmlParts.join("");
  }

  return {
    renderMarkdown: renderMarkdown,
  };
});
