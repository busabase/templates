// Paging and search for the Bases this app browses, sized for Bases far larger
// than one page.
//
// - A page number is one `records.listPage` request, however deep the page is.
// - A server without `records.listPage` gets Prev/Next on the `records.list`
//   cursor and no page numbers: reaching a distant page by following cursors
//   would read the whole table.
// - Search asks `records.listPage` with `find`, so it matches records on every
//   page. A server older than `find` drops the parameter and answers with an
//   unfiltered page, so support is probed before any answer is believed; without
//   it the search box keeps filtering the loaded rows.
//
// The provider supplies `fetchPage(key, cursor)` and, against Busabase,
// `listPage(key, { page, pageSize, query })`.

// Page numbers reach this many records; past it `records.listPage` says `pagesCapped`.
const PAGE_DEPTH_LIMIT = 100_000;
const SEARCH_DELAY_MS = 300;
const MAX_QUERY_LENGTH = 500;

const fallbackLabels = {
  en: {
    pagination: "Pagination",
    prevPage: "Prev",
    nextPage: "Next",
    pageOf: "Page {current} of {total}",
    pagerPageNumber: "Page {current}",
    pagerPagesCapped: "Page numbers reach the first 100,000 records. Search to find older ones.",
    pagerSearching: "Searching all records…",
    pagerMatches: "Matches: {total}",
    pagerLoadedOnly: "Searching the loaded rows only.",
  },
  zh: {
    pagination: "分页",
    prevPage: "上一页",
    nextPage: "下一页",
    pageOf: "第 {current} / {total} 页",
    pagerPageNumber: "第 {current} 页",
    pagerPagesCapped: "页码最多翻到前 10 万条记录，更早的请用搜索查找。",
    pagerSearching: "正在搜索全部记录…",
    pagerMatches: "匹配 {total} 条",
    pagerLoadedOnly: "仅搜索已加载的记录。",
  },
};

// "This server has no such endpoint", as opposed to a request that failed.
function isUnavailable(error) {
  if (["NOT_FOUND", "METHOD_NOT_SUPPORTED", "NOT_IMPLEMENTED"].includes(error?.code)) return true;
  if ([404, 405, 501].includes(error?.status)) return true;
  return String(error?.message || "").startsWith("PROCEDURE_DENIED");
}

const errorText = (error) => (error instanceof Error ? error.message : String(error));

const escapeHtml = (value) =>
  String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);

function pageNumbers(current, last) {
  if (last <= 7) return Array.from({ length: last }, (_, index) => index + 1);
  return [...new Set([1, last, current - 1, current, current + 1].filter((page) => page >= 1 && page <= last))].sort(
    (a, b) => a - b,
  );
}

export function createPagination({ getProvider, pageSizes, applyPage, render, label, onError }) {
  // Per Base key: the page on screen, the cursors in hand (`cursors[n - 1]` loads
  // page n) and the server's page count once it has given one.
  let pages = {};
  let totals = {};
  // Per Base key: the query in the search box and the server's answer for it.
  const searches = {};
  // Per Base key: the rows of an answer the search box has since moved on from,
  // so a record opened from them stays open.
  let pastRows = {};
  // What this server can do; null until it has answered.
  let numbered = null;
  let findable = null;
  let numberedProbe = null;
  let findProbe = null;

  const size = (key) => pageSizes[key] || 100;

  const text = (key) => {
    const translated = label(key);
    if (translated && translated !== key) return translated;
    const lang = typeof document !== "undefined" && document.documentElement.lang.toLowerCase().startsWith("zh") ? "zh" : "en";
    return fallbackLabels[lang][key] || key;
  };

  function probeNumbered() {
    if (numbered !== null || numberedProbe) return numberedProbe;
    const key = Object.keys(pages).find((candidate) => pages[candidate].cursors[1]);
    // No Base has a second page: there are no page numbers to show yet.
    if (!key) return null;
    numberedProbe = (async () => {
      try {
        const provider = await getProvider();
        if (typeof provider.listPage !== "function") {
          numbered = false;
          return;
        }
        await provider.listPage(key, { page: 1, pageSize: 1 });
        numbered = true;
      } catch (error) {
        // Anything else (offline, a 500) says nothing about the server: the next load asks again.
        if (isUnavailable(error)) numbered = false;
      } finally {
        numberedProbe = null;
        render();
      }
    })();
    return numberedProbe;
  }

  async function findSupported(provider, key) {
    if (findable !== null) return findable;
    findProbe ||= (async () => {
      const token = `no-such-record-${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
      const probe = await provider.listPage(key, { page: 1, pageSize: 1, query: token });
      // The parameter was dropped: every record "matched".
      if (probe.total > 0) return false;
      // Nothing matched, which only proves something if there was anything to match.
      const all = await provider.listPage(key, { page: 1, pageSize: 1 });
      return all.total > 0 ? true : null;
    })().finally(() => {
      findProbe = null;
    });
    const verdict = await findProbe;
    if (verdict !== null) findable = verdict;
    return verdict !== false;
  }

  async function runSearch(key, page) {
    const search = searches[key];
    if (!search) return;
    clearTimeout(search.timer);
    const request = ++search.request;
    const current = () => searches[key] === search && search.request === request;
    search.status = "loading";
    search.error = "";
    try {
      const provider = await getProvider();
      if (typeof provider.listPage !== "function" || !(await findSupported(provider, key))) {
        if (current()) search.status = "unsupported";
        return;
      }
      if (!current()) return;
      const result = await provider.listPage(key, { page, pageSize: size(key), query: search.query });
      // A newer keystroke, page or reload owns the screen now.
      if (!current()) return;
      Object.assign(search, {
        status: "ready",
        answered: search.query,
        rows: result.rows,
        page: result.page,
        total: result.total,
        totalPages: result.totalPages,
        totalCapped: Boolean(result.totalCapped),
        pagesCapped: Boolean(result.pagesCapped),
      });
    } catch (error) {
      if (!current()) return;
      if (isUnavailable(error)) {
        numbered = false;
        findable = false;
        search.status = "unsupported";
      } else {
        search.status = "error";
        search.error = errorText(error);
        onError?.(error);
      }
    } finally {
      if (current()) render();
    }
  }

  // Call while rendering a list, with its Base key and the text in its search box.
  // The server is asked once typing pauses; an empty box puts the normal list back.
  function sync(key, value) {
    if (!key) return;
    const query = String(value || "")
      .trim()
      .slice(0, MAX_QUERY_LENGTH);
    const previous = searches[key];
    if ((previous?.query || "") === query) return;
    if (previous) {
      clearTimeout(previous.timer);
      if (previous.rows.length) pastRows[key] = previous.rows;
    }
    if (!query) {
      delete searches[key];
      return;
    }
    const search = {
      query,
      status: findable === false ? "unsupported" : "waiting",
      request: 0,
      answered: null,
      rows: [],
      page: 1,
      total: 0,
      totalPages: 0,
      error: "",
    };
    searches[key] = search;
    if (search.status === "waiting") search.timer = setTimeout(() => void runSearch(key, 1), SEARCH_DELAY_MS);
  }

  // The server's answer for the query in the box, or null while there is none.
  function answer(key) {
    const search = searches[key];
    return search && search.answered === search.query && search.status !== "unsupported" ? search : null;
  }

  // The rows a list shows. With an answer: the matching records (one that is also
  // loaded keeps its loaded row, which may carry joined data), plus on the first
  // page any loaded row `also` matches by something its Base does not hold.
  // Without one: the loaded rows that `matches`.
  function rows(key, loaded, { id, matches, also }) {
    const found = answer(key);
    if (!found) return loaded.filter(matches);
    const loadedById = new Map(loaded.map((row) => [id(row), row]));
    const result = found.rows.map((row) => loadedById.get(id(row)) || row);
    if (!also || found.page !== 1) return result;
    const shown = new Set(result.map(id));
    return [...loaded.filter((row) => !shown.has(id(row)) && also(row)), ...result];
  }

  // True while the list shows the server's matches rather than loaded rows.
  function answered(key) {
    return Boolean(answer(key));
  }

  // A record read through a search, for detail views: it is on no loaded page.
  function found(key, predicate) {
    return searches[key]?.rows.find(predicate) || pastRows[key]?.find(predicate) || null;
  }

  // True until the query in the box has an answer or has failed.
  function searching(key) {
    const search = searches[key];
    return Boolean(search && !answer(key) && (search.status === "waiting" || search.status === "loading"));
  }

  function reset(cursors = {}, counts = {}) {
    totals = { ...counts };
    pastRows = {};
    pages = Object.fromEntries(
      Object.entries(cursors).map(([key, nextCursor]) => [
        key,
        { current: 1, cursors: [undefined, nextCursor], totalPages: null, pagesCapped: false, loading: false, error: "" },
      ]),
    );
    // Records may have changed under a search on screen: ask again, keeping its rows up meanwhile.
    for (const [key, search] of Object.entries(searches)) {
      if (search.status !== "waiting" && search.status !== "unsupported") void runSearch(key, search.page);
    }
    return probeNumbered();
  }

  // The page a list is on, read again. Null when it cannot be read, which leaves
  // the list on its first page.
  async function reread(key, { current, cursors }) {
    try {
      const provider = await getProvider();
      if (numbered) {
        const result = await provider.listPage(key, { page: current, pageSize: size(key) });
        return {
          rows: result.rows,
          state: { current: result.page, totalPages: result.totalPages, pagesCapped: Boolean(result.pagesCapped) },
        };
      }
      const cursor = cursors[current - 1];
      if (!cursor) return null;
      const result = await provider.fetchPage(key, cursor);
      const known = cursors.slice(0, current);
      known[current] = result.nextCursor;
      return { rows: result.rows, state: { current, cursors: known } };
    } catch {
      return null;
    }
  }

  // `reset` for an app that has just read its first pages again, after a write or
  // a refresh. `apply` puts those first pages on the app's state; a list the person
  // had paged into is then put back on its page, so the record they just acted on
  // is still there. Await it before rendering.
  async function reload(cursors = {}, counts = {}, apply = () => {}) {
    const before = pages;
    const open = Object.keys(before)
      .filter((key) => before[key].current > 1 && key in cursors)
      .map((key) => ({ key, page: before[key].current }));
    const kept = await Promise.all(open.map(({ key }) => reread(key, before[key])));
    reset(cursors, counts);
    apply();
    open.forEach(({ key, page }, index) => {
      // Not read, or the person turned the page while it was being read.
      if (!kept[index] || before[key].current !== page) return;
      Object.assign(pages[key], kept[index].state);
      applyPage(key, kept[index].rows);
    });
  }

  function pageCount(key) {
    const page = pages[key];
    if (page?.totalPages != null) return Math.max(1, page.totalPages);
    const count = totals[key];
    if (count == null) return null;
    return Math.max(1, Math.ceil((numbered ? Math.min(count, PAGE_DEPTH_LIMIT) : count) / size(key)));
  }

  function total(key, fallback = 0) {
    if (totals[key] != null) return totals[key];
    return `${fallback}${pages[key]?.cursors[1] ? "+" : ""}`;
  }

  // The number beside a list's title: the matches while a search has an answer.
  function count(key, fallback = 0) {
    const found = answer(key);
    if (!found) return total(key, fallback);
    return found.totalCapped ? `${found.total}+` : found.total;
  }

  async function goToPage(key, targetPage) {
    const found = answer(key);
    if (found) {
      const target = Math.min(Math.max(1, Math.trunc(targetPage)), Math.max(1, found.totalPages));
      if (target === found.page || found.status === "loading") return;
      const request = runSearch(key, target);
      render();
      return request;
    }
    const state = pages[key];
    if (!state || state.loading) return;
    let target = Math.max(1, Math.trunc(targetPage));
    const last = pageCount(key);
    if (numbered && last != null) target = Math.min(target, last);
    if (target === state.current) return;
    state.loading = true;
    state.error = "";
    render();
    try {
      const provider = await getProvider();
      let loaded = null;
      if (numbered) {
        try {
          const result = await provider.listPage(key, { page: target, pageSize: size(key) });
          if (pages[key] !== state) return;
          loaded = result.rows;
          // The server's own page: past the end it answers with the last one.
          target = result.page;
          state.totalPages = result.totalPages;
          state.pagesCapped = Boolean(result.pagesCapped);
          if (!result.totalCapped) totals[key] = result.total;
        } catch (error) {
          if (!isUnavailable(error)) throw error;
          numbered = false;
          state.totalPages = null;
        }
      }
      if (!loaded) {
        // No page numbers on this server: only a page whose cursor is already in hand.
        const cursor = state.cursors[target - 1];
        if (target !== 1 && !cursor) return;
        const result = await provider.fetchPage(key, cursor);
        if (pages[key] !== state) return;
        loaded = result.rows;
        state.cursors[target] = result.nextCursor;
      }
      applyPage(key, loaded);
      state.current = target;
    } catch (error) {
      if (pages[key] !== state) return;
      state.error = errorText(error);
      onError?.(error);
    } finally {
      state.loading = false;
      if (pages[key] === state) render();
    }
  }

  function nav(key, { current = 1, last = null, numbers = false, hasNext = false, prev = current - 1, loading = false, bare = false, notes = [], error = "" }) {
    const parts = [];
    if (!bare) {
      parts.push(
        `<button type="button" class="pager-nav" data-goto-page="${key}:${prev}" ${loading || current <= 1 ? "disabled" : ""}>${text("prevPage")}</button>`,
      );
      let previous = 0;
      for (const page of numbers ? pageNumbers(current, last) : []) {
        if (previous && page - previous > 1) parts.push('<span class="pager-ellipsis">…</span>');
        parts.push(
          `<button type="button" class="pager-page ${page === current ? "active" : ""}" data-goto-page="${key}:${page}" ${loading || page === current ? "disabled" : ""}>${page}</button>`,
        );
        previous = page;
      }
      parts.push(
        `<button type="button" class="pager-nav" data-goto-page="${key}:${current + 1}" ${loading || !hasNext ? "disabled" : ""}>${text("nextPage")}</button>`,
      );
      const summary =
        last == null
          ? text("pagerPageNumber").replace("{current}", current)
          : text("pageOf").replace("{current}", current).replace("{total}", last);
      parts.push(`<span class="pager-summary">${summary}</span>`);
    }
    for (const note of notes) parts.push(`<span class="pager-summary" role="status">${escapeHtml(note)}</span>`);
    if (error) parts.push(`<span class="pager-error" role="alert">${escapeHtml(error)}</span>`);
    return `<nav class="pager" aria-label="${text("pagination")}">
      ${parts.join("\n      ")}
    </nav>`;
  }

  // The pager under a list. `searchOnly` is for lists that show no pager until
  // they are searched.
  function control(key, { searchOnly = false } = {}) {
    const search = searches[key];
    const found = answer(key);
    if (found) {
      const last = Math.max(1, found.totalPages);
      const notes = [text("pagerMatches").replace("{total}", found.totalCapped ? `${found.total}+` : found.total)];
      if (found.pagesCapped) notes.push(text("pagerPagesCapped"));
      return nav(key, {
        current: found.page,
        last,
        numbers: true,
        hasNext: found.page < last,
        loading: found.status === "loading",
        bare: last === 1,
        notes,
        error: found.error,
      });
    }
    const state = pages[key];
    const notes = [];
    if (searching(key)) notes.push(text("pagerSearching"));
    else if (search?.status === "unsupported" && state?.cursors[1]) notes.push(text("pagerLoadedOnly"));
    const searchError = search?.status === "error" ? search.error : "";
    if (!state || searchOnly) return notes.length || searchError ? nav(key, { bare: true, notes, error: searchError }) : "";
    const current = state.current;
    const last = pageCount(key);
    const numbers = numbered === true && last != null;
    const hasNext = numbers ? current < last : Boolean(state.cursors[current]);
    if (numbers && (state.pagesCapped || totals[key] > PAGE_DEPTH_LIMIT)) notes.push(text("pagerPagesCapped"));
    const error = searchError || state.error;
    const single = current === 1 && !hasNext && (last == null || last <= 1);
    if (single && !notes.length && !error) return "";
    return nav(key, {
      current,
      last,
      numbers,
      hasNext,
      // Without page numbers, Prev needs the previous page's cursor; failing that, page 1.
      prev: numbered || current === 2 || state.cursors[current - 2] ? current - 1 : 1,
      loading: state.loading,
      bare: single,
      notes,
      error,
    });
  }

  function bind(root) {
    root.addEventListener("click", (event) => {
      const button = event.target.closest("[data-goto-page]");
      if (!button) return;
      const [key, page] = button.dataset.gotoPage.split(":");
      void goToPage(key, Number(page));
    });
  }

  return { reset, reload, goToPage, control, bind, total, count, sync, rows, found, answered, searching };
}
