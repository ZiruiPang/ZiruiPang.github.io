(function () {
  "use strict";
  var root = document.getElementById("publication-results");
  if (!root) return;
  var input = document.getElementById("publication-query");
  var clear = document.getElementById("publication-search-clear");
  var status = document.getElementById("publication-search-status");
  var empty = document.getElementById("publication-search-empty");
  if (!input) return;

  var groups = [];
  var papers = [];

  Array.prototype.forEach.call(root.querySelectorAll(".pub-year-group"), function (groupEl) {
    var yearName = groupEl.getAttribute("data-year") || "";
    var headingEl = groupEl.querySelector(".pub-year-heading");
    var navEl = root.querySelector('.pub-year-nav[data-year-nav="' + yearName + '"]');
    var group = { element: groupEl, heading: headingEl, nav: navEl, papers: [] };
    Array.prototype.forEach.call(groupEl.querySelectorAll(".pub-item-wrapper"), function (itemEl) {
      // Ensure lazy images resolve their src immediately so filtered results always display covers
      Array.prototype.forEach.call(itemEl.querySelectorAll("img.lazy[data-src]"), function (img) {
        if (img.getAttribute("data-src")) {
          img.setAttribute("src", img.getAttribute("data-src"));
        }
      });
      var text = (yearName + " " + itemEl.textContent).toLowerCase().replace(/\s+/g, " ");
      var paper = { element: itemEl, text: text };
      papers.push(paper);
      group.papers.push(paper);
    });
    groups.push(group);
  });

  function removeHighlights(container) {
    Array.prototype.forEach.call(container.querySelectorAll("mark.search-match"), function (mark) {
      mark.parentNode.replaceChild(document.createTextNode(mark.textContent), mark);
    });
    container.normalize();
  }

  function highlight(element, terms) {
    if (!terms.length || !element) return;
    var walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT, {
      acceptNode: function (node) {
        return node.parentElement.closest("script, style, mark")
          ? NodeFilter.FILTER_REJECT
          : NodeFilter.FILTER_ACCEPT;
      }
    });
    var nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(function (node) {
      var text = node.nodeValue;
      var lower = text.toLowerCase();
      var ranges = [];
      terms.forEach(function (term) {
        var start = lower.indexOf(term);
        while (start !== -1) {
          ranges.push([start, start + term.length]);
          start = lower.indexOf(term, start + 1);
        }
      });
      if (!ranges.length) return;
      ranges.sort(function (a, b) { return a[0] - b[0]; });
      var merged = [];
      ranges.forEach(function (range) {
        var last = merged[merged.length - 1];
        if (last && range[0] <= last[1]) last[1] = Math.max(last[1], range[1]);
        else merged.push(range.slice());
      });
      var fragment = document.createDocumentFragment();
      var cursor = 0;
      merged.forEach(function (range) {
        fragment.appendChild(document.createTextNode(text.slice(cursor, range[0])));
        var mark = document.createElement("mark");
        mark.className = "search-match";
        mark.textContent = text.slice(range[0], range[1]);
        fragment.appendChild(mark);
        cursor = range[1];
      });
      fragment.appendChild(document.createTextNode(text.slice(cursor)));
      node.parentNode.replaceChild(fragment, node);
    });
  }

  function filter() {
    var query = input.value.trim().toLowerCase();
    var terms = query.split(/\s+/).filter(Boolean);
    var count = 0;

    groups.forEach(function (g) { removeHighlights(g.element); });

    papers.forEach(function (paper) {
      var matches = terms.every(function (term) { return paper.text.indexOf(term) !== -1; });
      paper.element.hidden = !matches;
      if (matches) {
        count++;
        highlight(paper.element, terms);
      }
    });

    groups.forEach(function (group) {
      var anyVisible = group.papers.some(function (p) { return !p.element.hidden; });
      group.element.hidden = !anyVisible;
      if (group.nav) group.nav.hidden = !anyVisible;
      if (anyVisible && group.heading) highlight(group.heading, terms);
    });

    status.textContent = query
      ? count + " of " + papers.length + " publications"
      : papers.length + " publications";
    clear.hidden = input.value.length === 0;
    empty.hidden = count !== 0;
  }

  input.addEventListener("input", filter);
  clear.addEventListener("click", function () {
    input.value = "";
    filter();
    input.focus();
  });
  input.addEventListener("keydown", function (event) {
    if (event.key === "Escape") {
      input.value = "";
      filter();
    }
  });

  filter();
})();
