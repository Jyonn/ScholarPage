(() => {
    // ---------- Mock API Data (UTC/ISO; server should return UTC-based instants) ----------
    const MOCK_EVENTS = [
        {
            id: "p1",
            title: "Research Meeting",
            visibility: "public",
            start: "2025-12-19T01:00:00Z", // 09:00 in Asia/Shanghai
            end:   "2025-12-19T02:30:00Z",
            description: "Discuss next-step experiments and paper outline.",
            link: "https://example.com/meeting-notes"
        },
        {
            id: "n1",
            type: "news",
            date: "2025-12-18",
            start: "2025-12-19T01:00:00Z", // 09:00 in Asia/Shanghai
            end:   "2025-12-19T02:30:00Z",
            title: "COMP PhD Thesis Merit Award",
        },
        {
            id: "p2",
            title: "Office Hours",
            visibility: "public",
            start: "2025-12-19T06:00:00Z", // 14:00 in Asia/Shanghai
            end:   "2025-12-19T07:30:00Z",
            link: "https://example.com/office-hours"
        },
        {
            id: "b1",
            visibility: "private",
            start: "2025-12-19T04:00:00Z", // 12:00 in Asia/Shanghai
            end:   "2025-12-19T05:00:00Z",
        },
    ];

    const NEWS_EVENTS = [
        {
            id: "n1",
            type: "news",
            date: "2025-12-18",
            title: "Launched a new personal website project",
            link: "#",
        },
        {
            id: "n2",
            type: "news",
            date: "2025-12-10",
            title: "Drafted schema for Home and Nav",
            link: "#",
        },
        {
            id: "n3",
            type: "news",
            date: "2025-11-20",
            title: "Preparing a submission",
            link: "#",
        },
        {
            id: "n4",
            type: "news",
            date: "2025-10-01",
            title: "Joined PolyU as Postdoctoral Fellow",
            link: "#",
        },
    ];

    function shiftMonthUTC(viewUTC, displayTZ, delta) {
        const p = partsInTZ(viewUTC, displayTZ); // p.mo: 1–12
        let y = p.y;
        let m = p.mo + delta; // may go <1 or >12

        if (m > 12) {
            y += Math.floor((m - 1) / 12);
            m = ((m - 1) % 12) + 1;
        }
        if (m < 1) {
            const k = Math.ceil((1 - m) / 12);
            y -= k;
            m += 12 * k;
        }

        // anchor at UTC noon to avoid TZ edge cases
        return new Date(Date.UTC(y, m - 1, 1, 12, 0, 0));
    }

    const pad2 = (n) => String(n).padStart(2, "0");
    const parseISO = (iso) => new Date(iso);
    const parseYMD = (dateStr) => {
        const [y, m, d] = (dateStr || "").split("-").map(Number);
        return { y, m, d };
    };

    // ---------- Timezone helpers (NO libs) ----------
    // Extract YYYY-MM-DD, HH, MM in a specific IANA timezone using Intl.formatToParts
    function partsInTZ(date, tz) {
        const fmt = new Intl.DateTimeFormat("en-CA", {
            timeZone: tz,
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
            hour12: false,
            weekday: "short",
        });
        const parts = fmt.formatToParts(date);
        const get = (type) => parts.find(p => p.type === type)?.value;
        return {
            y: Number(get("year")),
            mo: Number(get("month")),
            d: Number(get("day")),
            hh: Number(get("hour")),
            mm: Number(get("minute")),
            wk: get("weekday"), // Mon/Tue...
        };
    }

    function dateKeyInTZ(date, tz) {
        const p = partsInTZ(date, tz);
        return `${p.y}-${pad2(p.mo)}-${pad2(p.d)}`;
    }

    function dateKeyFromYMD(dateStr, tz) {
        const { y, m, d } = parseYMD(dateStr);
        if (!y || !m || !d) return "";
        const anchorUTC = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
        return dateKeyInTZ(anchorUTC, tz);
    }

    function minutesSinceMidnightInTZ(date, tz) {
        const p = partsInTZ(date, tz);
        return p.hh * 60 + p.mm;
    }

    function formatTimeInTZ(date, tz) {
        const p = partsInTZ(date, tz);
        return `${pad2(p.hh)}:${pad2(p.mm)}`;
    }

    // Monday week start computed in DISPLAY TZ (important!)
    function startOfWeekMondayInTZ(year, monthIndex, day, tz) {
        // Create a UTC noon anchor for safety, then derive weekday in tz
        const anchorUTC = new Date(Date.UTC(year, monthIndex, day, 12, 0, 0));
        const p = partsInTZ(anchorUTC, tz);
        // Map weekday string -> index Mon=0..Sun=6
        const map = { Mon:0, Tue:1, Wed:2, Thu:3, Fri:4, Sat:5, Sun:6 };
        const idx = map[p.wk] ?? 0;

        // We need the DISPLAY-TZ date object for that Y-M-D at 00:00.
        // We'll represent "calendar cells" by their Y-M-D string in tz, and for rendering use a Date constructed from those parts.
        // To step days, we step a UTC date and re-read parts in tz.
        const start = new Date(Date.UTC(year, monthIndex, day, 12, 0, 0));
        start.setUTCDate(start.getUTCDate() - idx);
        return start; // UTC date used as stepping cursor
    }

    function addDaysUTC(d, days) {
        const x = new Date(d);
        x.setUTCDate(x.getUTCDate() + days);
        return x;
    }

    function monthTitleFromView(viewUTC, tz) {
        // viewUTC is a UTC date cursor; we want its month/year in tz
        const p = partsInTZ(viewUTC, tz);
        const monthNames = ["January","February","March","April","May","June","July","August","September","October","November","December"];
        return `${monthNames[p.mo - 1]} ${p.y}`;
    }

    function clamp(n, a, b) {
        return Math.max(a, Math.min(b, n));
    }

    // Bucket by DISPLAY TZ dateKey (so day panel matches what user sees)
    function bucketEventsByDayTZ(events, tz) {
        const map = new Map();
        for (const e of events) {
            if (e.type === "news") continue;
            const s = parseISO(e.start);
            const key = dateKeyInTZ(s, tz);
            if (!map.has(key)) map.set(key, []);
            map.get(key).push(e);
        }
        for (const [k, arr] of map.entries()) {
            arr.sort((a, b) => parseISO(a.start) - parseISO(b.start));
        }
        return map;
    }

    function collectNewsItems(displayTZ) {
        const items = [];

        for (const n of NEWS_EVENTS) {
            const key = dateKeyFromYMD(n.date, displayTZ);
            if (!key) continue;
            items.push({
                id: n.id,
                type: "news",
                date: n.date,
                key,
                title: n.title,
                link: n.link,
                description: n.description || "",
            });
        }

        for (const e of MOCK_EVENTS) {
            if (e.type !== "news") continue;
            const key = dateKeyInTZ(parseISO(e.start), displayTZ);
            items.push({
                id: e.id,
                type: "news",
                date: key,
                key,
                title: e.title || "News",
                link: e.link || "",
                description: e.description || "",
            });
        }

        items.sort((a, b) => (a.key < b.key ? 1 : -1));
        return items;
    }

    function bucketNewsByDay(newsItems) {
        const map = new Map();
        for (const n of newsItems) {
            if (!map.has(n.key)) map.set(n.key, []);
            map.get(n.key).push(n);
        }
        return map;
    }

    function renderNewsList(newsItems) {
        const containers = document.querySelectorAll("[data-news-list]");
        if (!containers.length) return;

        containers.forEach((container) => {
            const limit = Number(container.getAttribute("data-limit") || "4");
            const list = newsItems.slice(0, limit);
            const empty = container.parentElement?.querySelector(".news-empty");

            if (list.length === 0) {
                container.innerHTML = "";
                if (empty) empty.hidden = false;
                return;
            }

            if (empty) empty.hidden = true;
            container.innerHTML = list.map((item) => {
                const title = item.title || "News";
                const date = item.date || item.key;
                const link = item.link || "#";
                return `
<div class="news-item">
  <div class="news-date">${date}</div>
  <div class="news-text">
    <a class="news-link" href="${link}">${title}</a>
  </div>
</div>`;
            }).join("");
        });
    }

    function initCalendar(calEl) {
        const titleEl = calEl.querySelector(".cal-title");
        const dowEl = calEl.querySelector(".cal-dow");
        const gridEl = calEl.querySelector(".cal-grid");
        const btnPrev = calEl.querySelector('[data-action="prev"]');
        const btnNext = calEl.querySelector('[data-action="next"]');

        const tzBtn = calEl.querySelector(".tz-btn");

        const panelEl = calEl.querySelector(".day-panel");
        const panelTitleEl = calEl.querySelector(".day-panel-title");
        const panelClose = calEl.querySelector(".day-panel-close");
        const summaryEl = calEl.querySelector(".day-summary");

        const btnFit = calEl.querySelector('.day-mode[data-mode="fit"]');
        const btnFull = calEl.querySelector('.day-mode[data-mode="full"]');

        const timeColEl = calEl.querySelector(".day-timecol");
        const trackEl = calEl.querySelector(".day-track");
        const gridLinesEl = calEl.querySelector(".day-gridlines");
        const eventsEl = calEl.querySelector(".day-events");

        const detailsEl = calEl.querySelector(".evt-details");
        const detailsTitle = calEl.querySelector(".evt-details-title");
        const detailsMeta = calEl.querySelector(".evt-details-meta");
        const detailsDesc = calEl.querySelector(".evt-details-desc");
        const detailsLinks = calEl.querySelector(".evt-details-links");
        const detailsClose = calEl.querySelector(".evt-details-close");

        // config
        const homeTZ = calEl.dataset.homeTz || "Asia/Shanghai";
        const localTZ = Intl.DateTimeFormat().resolvedOptions().timeZone || homeTZ;
        let displayTZ = localTZ;

        const SLOT_MIN = Number(calEl.dataset.slotMinutes || 30);
        const BUF = Number(calEl.dataset.bufferMinutes || 90);

        const defStart = calEl.dataset.defaultStart || "08:00";
        const defEnd = calEl.dataset.defaultEnd || "20:00";
        const defStartMin = Number(defStart.split(":")[0]) * 60 + Number(defStart.split(":")[1] || 0);
        const defEndMin = Number(defEnd.split(":")[0]) * 60 + Number(defEnd.split(":")[1] || 0);

        // timeline pixels (match CSS)
        const HOUR_PX = 48;
        const PX_PER_MIN = HOUR_PX / 60;

        // state
        const now = new Date();
        const todayKeyLocal = dateKeyInTZ(now, displayTZ);

        // month view cursor: use UTC noon of "today in displayTZ"
        // we anchor on current instant but read month/year in displayTZ
        let viewUTC = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 12, 0, 0));

        let selectedKey = null;
        let selectedDayUTC = null;
        let timelineMode = "fit";
        let windowStartMin = 0;
        let windowEndMin = 1440;

        let eventsByDay = bucketEventsByDayTZ(MOCK_EVENTS, displayTZ);
        let newsItems = collectNewsItems(displayTZ);
        let newsByDay = bucketNewsByDay(newsItems);

        // Show tz button only when local != home
        function updateTZButton() {
            if (localTZ === homeTZ) {
                tzBtn.hidden = true;
                return;
            }
            tzBtn.hidden = false;
            tzBtn.textContent = (displayTZ === localTZ) ? `My time (UTC+8)` : `Local time`;
        }

        function rebuildBucketsAndRerender() {
            eventsByDay = bucketEventsByDayTZ(MOCK_EVENTS, displayTZ);
            newsItems = collectNewsItems(displayTZ);
            newsByDay = bucketNewsByDay(newsItems);
            renderNewsList(newsItems);
            selectedKey = null;
            selectedDayUTC = null;
            closeDetails();
            panelEl.hidden = true;
            renderMonth();
        }

        // DOW header (Mon..Sun)
        const DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
        dowEl.innerHTML = DOW.map(x => `<div>${x}</div>`).join("");

        function closeDetails() {
            detailsEl.hidden = true;
            detailsTitle.textContent = "";
            detailsMeta.textContent = "";
            detailsDesc.textContent = "";
            detailsLinks.innerHTML = "";
        }

        function showDetails(e) {
            if (e.visibility !== "public") return;
            const s = parseISO(e.start);
            const t = parseISO(e.end);
            detailsTitle.textContent = e.title || "Public Event";
            detailsMeta.textContent = `${formatTimeInTZ(s, displayTZ)}–${formatTimeInTZ(t, displayTZ)} (${displayTZ})`;

            const desc = (e.description || "").trim();
            detailsDesc.textContent = desc;
            detailsDesc.style.display = desc ? "block" : "none";

            detailsLinks.innerHTML = "";
            if (e.link) {
                const a = document.createElement("a");
                a.className = "evt-linkbtn";
                a.href = e.link;
                a.target = "_blank";
                a.rel = "noopener";
                a.textContent = "Open link ↗";
                detailsLinks.appendChild(a);
            }

            detailsEl.hidden = false;
            detailsEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }

        function setWindowForDay(dayEvents) {
            if (timelineMode === "full") {
                windowStartMin = 0;
                windowEndMin = 1440;
                return;
            }

            if (!dayEvents || dayEvents.length === 0) {
                windowStartMin = defStartMin;
                windowEndMin = defEndMin;
                return;
            }

            let minS = 1440, maxE = 0;
            for (const e of dayEvents) {
                minS = Math.min(minS, minutesSinceMidnightInTZ(e._s, displayTZ));
                maxE = Math.max(maxE, minutesSinceMidnightInTZ(e._e, displayTZ));
            }

            windowStartMin = clamp(minS - BUF, 0, 1440);
            windowEndMin = clamp(maxE + BUF, 0, 1440);

            // ensure at least 4 hours
            if (windowEndMin - windowStartMin < 240) {
                const mid = (windowStartMin + windowEndMin) / 2;
                windowStartMin = clamp(Math.floor(mid - 120), 0, 1440);
                windowEndMin = clamp(windowStartMin + 240, 0, 1440);
            }
            if (windowEndMin <= windowStartMin) {
                windowStartMin = defStartMin;
                windowEndMin = defEndMin;
            }
        }

        function renderTimeColumnAndGridlines() {
            const windowMins = windowEndMin - windowStartMin;
            trackEl.style.height = `${windowMins * PX_PER_MIN}px`;

            // time labels
            const rows = [];
            const firstHour = Math.floor(windowStartMin / 60);
            const lastHour = Math.ceil(windowEndMin / 60);
            for (let h = firstHour; h <= lastHour; h++) {
                const minuteAt = h * 60;
                if (minuteAt < windowStartMin || minuteAt > windowEndMin) continue;
                const top = (minuteAt - windowStartMin) * PX_PER_MIN;
                rows.push(`<div class="t" style="position:absolute;top:${top}px">${pad2(h % 24)}:00</div>`);
            }
            timeColEl.innerHTML = `<div class="time-layer" style="position:relative;height:${windowMins * PX_PER_MIN}px">${rows.join("")}</div>`;

            // grid lines
            const lines = [];
            for (let m = windowStartMin; m <= windowEndMin; m += SLOT_MIN) {
                const top = (m - windowStartMin) * PX_PER_MIN;
                const cls = (m % 60 === 0) ? "hl hour" : "hl";
                lines.push(`<div class="${cls}" style="top:${top}px"></div>`);
            }
            gridLinesEl.innerHTML = lines.join("");
        }

        function openDayPanel(dayKey, dayUTC) {
            selectedKey = dayKey;
            selectedDayUTC = dayUTC;
            closeDetails();

            // Title: use displayTZ
            const p = partsInTZ(dayUTC, displayTZ);
            const dow = p.wk;
            const monthShort = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
            panelTitleEl.textContent = `${monthShort[p.mo - 1]} ${p.d} (${dow})`;

            const raw = (eventsByDay.get(dayKey) || []);
            const dayEvents = raw.map(e => ({ ...e, _s: parseISO(e.start), _e: parseISO(e.end) }));
            const dayNews = newsByDay.get(dayKey) || [];

            const dayNewsWrap = calEl.querySelector(".day-news");
            const dayNewsList = calEl.querySelector(".day-news-list");
            if (dayNewsWrap && dayNewsList) {
                if (dayNews.length === 0) {
                    dayNewsWrap.hidden = true;
                    dayNewsList.innerHTML = "";
                } else {
                    dayNewsWrap.hidden = false;
                    dayNewsList.innerHTML = dayNews.map((n) => {
                        const link = n.link || "#";
                        return `
<a class="day-news-item" href="${link}">
  <span class="day-news-date">${n.date || n.key}</span>
  <span class="day-news-item-title">${n.title}</span>
</a>`;
                    }).join("");
                }
            }

            // summary (in displayTZ)
            const busyBlocks = dayEvents.length;
            const publicCount = dayEvents.filter(e => e.visibility === "public").length;

            let minStart = null, maxEnd = null;
            for (const e of dayEvents) {
                minStart = (minStart === null) ? e._s : new Date(Math.min(minStart, e._s));
                maxEnd = (maxEnd === null) ? e._e : new Date(Math.max(maxEnd, e._e));
            }
            const spanText = (minStart && maxEnd)
                ? `${formatTimeInTZ(minStart, displayTZ)}–${formatTimeInTZ(maxEnd, displayTZ)}`
                : "No events";

            summaryEl.textContent = `${busyBlocks} busy blocks · ${publicCount} public events · ${spanText} · ${displayTZ}`;

            setWindowForDay(dayEvents);
            renderTimeColumnAndGridlines();

            // events blocks (position computed in displayTZ)
            eventsEl.innerHTML = "";
            if (dayEvents.length === 0) {
                const div = document.createElement("div");
                div.className = "evt private";
                div.style.top = `8px`;
                div.style.height = `44px`;
                div.innerHTML = `<div class="evt-title">Free</div>`;
                eventsEl.appendChild(div);
            } else {
                for (const e of dayEvents) {
                    const sMin = minutesSinceMidnightInTZ(e._s, displayTZ);
                    const eMin = minutesSinceMidnightInTZ(e._e, displayTZ);

                    const topMin = Math.max(sMin, windowStartMin);
                    const botMin = Math.min(eMin, windowEndMin);

                    const top = (topMin - windowStartMin) * PX_PER_MIN;
                    const height = clamp((botMin - topMin) * PX_PER_MIN, 18, 99999);

                    const isPublic = e.visibility === "public";
                    const title = isPublic ? (e.title || "Public Event") : "Busy";
                    const timeStr = `${formatTimeInTZ(e._s, displayTZ)}–${formatTimeInTZ(e._e, displayTZ)}`;

                    const hasExtra = isPublic && (!!e.link || !!(e.description && e.description.trim()));

                    const div = document.createElement("div");
                    div.className = `evt ${isPublic ? "public" : "private"}`;
                    div.style.top = `${top}px`;
                    div.style.height = `${height}px`;
                    div.innerHTML = `
            <div class="evt-title">${title}</div>
            <div class="evt-meta">${timeStr}</div>
            ${hasExtra ? `<div class="evt-icon" title="Details">i</div>` : ``}
          `;

                    // Click to open details (public only)
                    div.addEventListener("click", (ev) => {
                        ev.stopPropagation();
                        showDetails(e);
                    });

                    eventsEl.appendChild(div);
                }
            }

            panelEl.hidden = false;
            panelEl.scrollIntoView({ behavior: "smooth", block: "start" });
        }

        function renderMonth() {
            titleEl.textContent = monthTitleFromView(viewUTC, displayTZ);

            // get "first day of displayed month" in displayTZ
            const p = partsInTZ(viewUTC, displayTZ);
            const firstDayUTC = new Date(Date.UTC(p.y, p.mo - 1, 1, 12, 0, 0));
            const gridStartUTC = startOfWeekMondayInTZ(p.y, p.mo - 1, 1, displayTZ);

            gridEl.innerHTML = "";
            // month number in displayTZ for out-of-month check
            const displayMonth = p.mo;

            for (let i = 0; i < 42; i++) {
                const cellUTC = addDaysUTC(gridStartUTC, i);
                const cp = partsInTZ(cellUTC, displayTZ);
                const key = `${cp.y}-${pad2(cp.mo)}-${pad2(cp.d)}`;

                const isOut = cp.mo !== displayMonth;
                const isToday = (key === dateKeyInTZ(new Date(), displayTZ));

                const dayEvents = eventsByDay.get(key) || [];
                const hasPublic = dayEvents.some(e => e.visibility === "public");
                const hasPrivate = dayEvents.some(e => e.visibility === "private");
                const hasNews = (newsByDay.get(key) || []).length > 0;

                const cell = document.createElement("div");
                cell.className = "cal-cell" + (isOut ? " is-out" : "") + (isToday ? " is-today" : "");
                if (selectedKey && selectedKey === key) cell.classList.add("is-selected");

                cell.innerHTML = `<div class="cal-date">${cp.d}</div>`;

                if (hasPublic || hasPrivate || hasNews) {
                    const dots = document.createElement("div");
                    dots.className = "cal-dots";
                    if (hasPublic) {
                        const dot = document.createElement("span");
                        dot.className = "cal-dot public";
                        dots.appendChild(dot);
                    }
                    if (hasPrivate) {
                        const dot = document.createElement("span");
                        dot.className = "cal-dot private";
                        dots.appendChild(dot);
                    }
                    if (hasNews) {
                        const dot = document.createElement("span");
                        dot.className = "cal-dot news";
                        dots.appendChild(dot);
                    }
                    cell.appendChild(dots);
                }

                cell.addEventListener("click", () => {
                    gridEl.querySelectorAll(".cal-cell.is-selected").forEach(el => el.classList.remove("is-selected"));
                    cell.classList.add("is-selected");
                    openDayPanel(key, cellUTC);
                });

                gridEl.appendChild(cell);
            }
        }

        function closePanel() {
            panelEl.hidden = true;
            selectedKey = null;
            selectedDayUTC = null;
            closeDetails();
            gridEl.querySelectorAll(".cal-cell.is-selected").forEach(el => el.classList.remove("is-selected"));
        }

        // month nav
        btnPrev.addEventListener("click", () => {
            viewUTC = shiftMonthUTC(viewUTC, displayTZ, -1);
            closePanel();
            renderMonth();
        });

        btnNext.addEventListener("click", () => {
            viewUTC = shiftMonthUTC(viewUTC, displayTZ, +1);
            closePanel();
            renderMonth();
        });

        panelClose.addEventListener("click", closePanel);
        detailsClose.addEventListener("click", closeDetails);

        function setMode(mode) {
            timelineMode = mode;
            btnFit.classList.toggle("is-on", mode === "fit");
            btnFull.classList.toggle("is-on", mode === "full");
            if (selectedKey && selectedDayUTC) openDayPanel(selectedKey, selectedDayUTC);
        }
        btnFit.addEventListener("click", () => setMode("fit"));
        btnFull.addEventListener("click", () => setMode("full"));

        // tz toggle
        tzBtn.addEventListener("click", () => {
            displayTZ = (displayTZ === localTZ) ? homeTZ : localTZ;
            updateTZButton();
            rebuildBucketsAndRerender();
        });

        // init
        updateTZButton();
        btnFit.classList.add("is-on");
        renderMonth();
    }

    document.addEventListener("DOMContentLoaded", () => {
        const newsItems = collectNewsItems(Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Shanghai");
        renderNewsList(newsItems);
        const cal = document.querySelector(".cal");
        if (!cal) return;
        initCalendar(cal);
    });
})();
