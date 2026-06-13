(function () {
    const panel = document.querySelector(".pubs-panel");
    const list = document.getElementById("pubsList");
    if (!panel || !list) return;

    const items = Array.from(list.querySelectorAll(".pub-item"));
    const yearHeads = Array.from(list.querySelectorAll(".pub-year"));

    const selectedOnlyEl = panel.querySelector(".pubs-selected-only");
    const firstOnlyEl = panel.querySelector(".pubs-first-only");
    const filterBtn = panel.querySelector(".pubs-filter-btn");
    const facetsWrap = panel.querySelector(".pubs-facets");

    const searchEl = panel.querySelector(".pubs-search");
    const clearEl = panel.querySelector(".pubs-clear");
    const countEl = panel.querySelector(".pubs-count");

    const facetBodies = {};
    panel.querySelectorAll(".facet").forEach((f) => {
        const key = f.dataset.facet;
        const body = f.querySelector(".facet-body");
        if (key && body) facetBodies[key] = body;
    });

    const norm = (s) =>
        (s || "")
            .toString()
            .toLowerCase()
            .replace(/\s+/g, " ")
            .trim();

    const splitPipeRaw = (s) =>
        (s || "")
            .toString()
            .split("|")
            .map((x) => x.trim())
            .filter(Boolean);

    const uniq = (arr) => Array.from(new Set(arr));

    function parseJSONAttr(name) {
        try {
            const raw = panel.getAttribute(name) || "{}";
            const obj = JSON.parse(raw);
            return obj && typeof obj === "object" ? obj : {};
        } catch {
            return {};
        }
    }

    const facetOrder = parseJSONAttr("data-facet-order");
    const facetAllow = parseJSONAttr("data-facet-allow");
    const facetDisplay = parseJSONAttr("data-facet-display");
    const defaultView = (panel.getAttribute("data-default-view") || "selected").toLowerCase();

    function displayText(facetName, rawValue) {
        const map = facetDisplay && facetDisplay[facetName];
        if (map && typeof map === "object") {
            if (map[rawValue]) return map[rawValue];
            const k = norm(rawValue);
            if (map[k]) return map[k];
        }
        return rawValue;
    }

    function allowValue(facetName, rawValue) {
        const allow = facetAllow && facetAllow[facetName];
        if (!allow || !Array.isArray(allow) || allow.length === 0) return true;
        const set = new Set(allow.map((x) => norm(x)));
        return set.has(norm(rawValue));
    }

    function orderValues(facetName, values) {
        const order = facetOrder && facetOrder[facetName];
        if (!order || !Array.isArray(order) || order.length === 0) {
            return values.sort((a, b) => a.localeCompare(b));
        }
        const rank = new Map(order.map((v, i) => [norm(v), i]));
        return values.sort((a, b) => {
            const ra = rank.has(norm(a)) ? rank.get(norm(a)) : 1e9;
            const rb = rank.has(norm(b)) ? rank.get(norm(b)) : 1e9;
            if (ra !== rb) return ra - rb;
            return a.localeCompare(b);
        });
    }

    function makeCheckbox(facetName, rawValue) {
        const id = `cb-${facetName}-${rawValue}`.replace(/[^a-z0-9_-]/gi, "_");
        const wrap = document.createElement("label");
        wrap.className = "facet-opt";
        wrap.htmlFor = id;

        const cb = document.createElement("input");
        cb.type = "checkbox";
        cb.id = id;
        cb.name = facetName;
        cb.value = rawValue;

        const txt = document.createElement("span");
        txt.textContent = displayText(facetName, rawValue);

        wrap.appendChild(cb);
        wrap.appendChild(txt);
        return wrap;
    }

    function collectUniverse() {
        const U = { rank: [], area: [], presentation: [], tags: [] };

        for (const it of items) {
            U.rank.push(...splitPipeRaw(it.dataset.rank));
            U.area.push(...splitPipeRaw(it.dataset.area));
            U.presentation.push(...splitPipeRaw(it.dataset.presentation));
            U.tags.push(...splitPipeRaw(it.dataset.tags));
        }

        for (const k of Object.keys(U)) {
            U[k] = orderValues(
                k,
                uniq(U[k].filter(Boolean).filter((v) => allowValue(k, v)))
            );
        }
        return U;
    }

    function renderFacets(U) {
        const renderOne = (facetName, values) => {
            const body = facetBodies[facetName];
            if (!body) return;
            body.innerHTML = "";
            values.forEach((v) => body.appendChild(makeCheckbox(facetName, v)));
        };

        renderOne("rank", U.rank);
        renderOne("area", U.area);
        renderOne("presentation", U.presentation);
        renderOne("tags", U.tags);
    }

    function getCheckedSet(facetName) {
        const root = panel.querySelector(`.facet[data-facet="${facetName}"]`);
        if (!root) return new Set();
        const checked = Array.from(root.querySelectorAll('input[type="checkbox"]:checked')).map((x) =>
            norm(x.value)
        );
        return new Set(checked);
    }

    function matchFacet(it, facetName, selectedSet) {
        if (!selectedSet || selectedSet.size === 0) return true;
        const vals = new Set(splitPipeRaw(it.dataset[facetName] || "").map(norm));
        for (const s of selectedSet) if (vals.has(s)) return true;
        return false;
    }

    function matchSelected(it) {
        if (!selectedOnlyEl) return true;
        if (!selectedOnlyEl.checked) return true;
        return norm(it.dataset.selected) === "true";
    }

    function matchFirst(it) {
        if (!firstOnlyEl) return true;
        if (!firstOnlyEl.checked) return true;
        return norm(it.dataset.first) === "true";
    }

    function matchSearch(it, q) {
        if (!q) return true;
        const hay = norm(
            [it.dataset.title, it.dataset.authors, it.dataset.venue, it.dataset.tags].join(" | ")
        );
        return hay.includes(q);
    }

    function updateYearHeaders() {
        for (const yh of yearHeads) {
            let node = yh.nextElementSibling;
            let hasVisible = false;
            while (node && !node.classList.contains("pub-year")) {
                if (node.classList.contains("pub-item") && !node.classList.contains("is-hidden")) {
                    hasVisible = true;
                    break;
                }
                node = node.nextElementSibling;
            }
            yh.classList.toggle("is-hidden", !hasVisible);
        }
    }

    function hasActiveFilters() {
        const q = norm(searchEl.value);
        const selectedIsAll = selectedOnlyEl && !selectedOnlyEl.checked;
        const firstIsFirst = firstOnlyEl && firstOnlyEl.checked;

        if (q) return true;
        if (selectedIsAll) return true;
        if (firstIsFirst) return true;

        const anyChecked = panel.querySelector('.facet input[type="checkbox"]:checked');
        return !!anyChecked;
    }

    function updateLastVisibleBorder() {
        items.forEach((it) => it.classList.remove("is-last-visible"));
        const visible = items.filter((it) => !it.classList.contains("is-hidden"));
        if (visible.length > 0) visible[visible.length - 1].classList.add("is-last-visible");
    }

    function apply() {
        const q = norm(searchEl.value);

        const selRank = getCheckedSet("rank");
        const selArea = getCheckedSet("area");
        const selPres = getCheckedSet("presentation");
        const selTags = getCheckedSet("tags");

        let visibleCount = 0;
        for (const it of items) {
            const ok =
                matchSelected(it) &&
                matchFirst(it) &&
                matchFacet(it, "rank", selRank) &&
                matchFacet(it, "area", selArea) &&
                matchFacet(it, "presentation", selPres) &&
                matchFacet(it, "tags", selTags) &&
                matchSearch(it, q);

            it.classList.toggle("is-hidden", !ok);
            if (ok) visibleCount++;
        }

        if (countEl) countEl.textContent = `${visibleCount} / ${items.length}`;
        updateYearHeaders();
        updateLastVisibleBorder();

        const active = hasActiveFilters();
        panel.classList.toggle("is-active", active);
        if (filterBtn) filterBtn.classList.toggle("is-active", active);
    }

    function setDefault() {
        searchEl.value = "";
        panel.querySelectorAll('.facet input[type="checkbox"]').forEach((cb) => (cb.checked = false));

        if (selectedOnlyEl) selectedOnlyEl.checked = defaultView === "selected";
        if (firstOnlyEl) firstOnlyEl.checked = false;

        apply();
    }

    function toggleFacets() {
        const collapsed = facetsWrap.classList.toggle("is-collapsed");
        if (filterBtn) filterBtn.setAttribute("aria-expanded", String(!collapsed));
    }

    // init
    const U = collectUniverse();
    renderFacets(U);

    if (facetsWrap) facetsWrap.classList.add("is-collapsed");
    if (filterBtn) filterBtn.setAttribute("aria-expanded", "false");

    panel.addEventListener("change", (e) => {
        if (e.target && e.target.matches('.facet input[type="checkbox"]')) apply();
    });
    if (selectedOnlyEl) selectedOnlyEl.addEventListener("change", apply);
    if (firstOnlyEl) firstOnlyEl.addEventListener("change", apply);
    searchEl.addEventListener("input", apply);
    clearEl.addEventListener("click", setDefault);
    if (filterBtn) filterBtn.addEventListener("click", toggleFacets);

    setDefault();
})();
