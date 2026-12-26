(() => {
  const $ = id => document.getElementById(id);
  const today = new Date();
  const dayKey = today.toLocaleDateString("en-CA");
  const storage = {
    get(key, fallback) {
      try {
        const value = JSON.parse(localStorage.getItem(key));
        return value ?? fallback;
      } catch {
        return fallback;
      }
    },
    set(key, value) {
      try {
        localStorage.setItem(key, JSON.stringify(value));
      } catch {
        showToast("Could not save in this browser");
      }
    }
  };

  let tasks = storage.get("daylight.tasks", []);
  let filter = "all";
  let weekOffset = 0;
  let toastTimer;
  let clickCount = 0;

  function showToast(message) {
    clearTimeout(toastTimer);
    $("toast").textContent = message;
    $("toast").classList.add("show");
    toastTimer = setTimeout(() => $("toast").classList.remove("show"), 1800);
  }

  function saveStatus(element) {
    element.textContent = "Saved just now";
    clearTimeout(element.saveTimer);
    element.saveTimer = setTimeout(() => {
      element.textContent = "Saved automatically";
    }, 1600);
  }

  function switchView(view) {
    document.querySelectorAll(".view").forEach(section => {
      section.classList.toggle("active", section.id === `${view}View`);
    });
    document.querySelectorAll(".nav-item").forEach(button => {
      button.classList.toggle("active", button.dataset.view === view);
    });
    $("pageTitle").textContent = view === "today" ? greeting() : view === "weekly" ? "Weekly planner" : "Daily notes";
    $("sidebar").classList.remove("open");
  }

  function greeting() {
    const hour = new Date().getHours();
    if (hour < 12) return "Good morning!";
    if (hour < 18) return "Good afternoon!";
    return "Good evening!";
  }

  function renderTasks() {
    const visible = tasks.filter(task =>
      filter === "all" || (filter === "done" ? task.done : !task.done)
    );
    const list = $("taskList");
    list.replaceChildren();

    visible.forEach(task => {
      const item = document.createElement("li");
      item.className = `task-item${task.done ? " done" : ""}`;

      const check = document.createElement("input");
      check.type = "checkbox";
      check.checked = task.done;
      check.setAttribute("aria-label", `Mark ${task.text} complete`);
      check.addEventListener("change", () => {
        task.done = check.checked;
        storage.set("daylight.tasks", tasks);
        renderTasks();
      });

      const label = document.createElement("span");
      label.textContent = task.text;

      const remove = document.createElement("button");
      remove.className = "delete-task";
      remove.textContent = "×";
      remove.setAttribute("aria-label", `Delete ${task.text}`);
      remove.addEventListener("click", () => {
        tasks = tasks.filter(itemTask => itemTask !== task);
        storage.set("daylight.tasks", tasks);
        renderTasks();
        showToast("Task removed");
      });

      item.append(check, label, remove);
      list.append(item);
    });

    const done = tasks.filter(task => task.done).length;
    const percent = tasks.length ? Math.round(done / tasks.length * 100) : 0;
    $("taskCount").textContent = tasks.length;
    $("taskEmpty").hidden = visible.length > 0;
    $("sidebarPercent").textContent = `${percent}%`;
    $("sidebarProgress").style.width = `${percent}%`;
    $("sidebarCount").textContent = `${done} of ${tasks.length} completed`;
  }

  function renderSchedule() {
    const schedule = storage.get("daylight.schedule", {});
    const container = $("schedule");
    container.replaceChildren();
    for (let hour = 8; hour <= 20; hour++) {
      const row = document.createElement("div");
      row.className = "time-row";
      const label = document.createElement("span");
      label.className = "time-label";
      label.textContent = `${hour > 12 ? hour - 12 : hour}:00 ${hour >= 12 ? "PM" : "AM"}`;
      const input = document.createElement("input");
      input.placeholder = hour === 12 ? "Lunch break..." : "Plan this time...";
      input.value = schedule[hour] || "";
      input.setAttribute("aria-label", `Plan for ${label.textContent}`);
      input.addEventListener("input", () => {
        schedule[hour] = input.value;
        storage.set("daylight.schedule", schedule);
      });
      row.append(label, input);
      container.append(row);
    }
  }

  function startOfWeek(date) {
    const result = new Date(date);
    const day = result.getDay();
    result.setDate(result.getDate() - (day === 0 ? 6 : day - 1));
    result.setHours(0, 0, 0, 0);
    return result;
  }

  function formatKey(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  function renderWeek() {
    const base = startOfWeek(today);
    base.setDate(base.getDate() + weekOffset * 7);
    const end = new Date(base);
    end.setDate(end.getDate() + 6);
    const monthFormat = { month: "short", day: "numeric" };
    $("weekRange").textContent = `${base.toLocaleDateString(undefined, monthFormat)} — ${end.toLocaleDateString(undefined, monthFormat)}`;

    const weekly = storage.get("daylight.weekly", {});
    const grid = $("weekGrid");
    grid.replaceChildren();

    for (let i = 0; i < 7; i++) {
      const date = new Date(base);
      date.setDate(date.getDate() + i);
      const key = formatKey(date);
      const card = document.createElement("article");
      card.className = "week-day";
      if (key === dayKey) card.classList.add("today");

      const name = document.createElement("h3");
      name.textContent = date.toLocaleDateString(undefined, { weekday: "long" });
      const dateLabel = document.createElement("small");
      dateLabel.textContent = date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
      const textarea = document.createElement("textarea");
      textarea.placeholder = "Add plans...";
      textarea.value = weekly[key] || "";
      textarea.setAttribute("aria-label", `Plans for ${name.textContent}`);
      textarea.addEventListener("input", () => {
        weekly[key] = textarea.value;
        storage.set("daylight.weekly", weekly);
      });
      card.append(name, dateLabel, textarea);
      grid.append(card);
    }
  }

  function initializeNotes() {
    const notes = storage.get("daylight.notes", {});
    const note = notes[dayKey] || { title: "", text: "" };
    $("noteTitle").value = note.title;
    $("dailyNote").value = note.text;
    $("quickNote").value = storage.get("daylight.quickNote", "");

    const saveNote = () => {
      notes[dayKey] = { title: $("noteTitle").value, text: $("dailyNote").value };
      storage.set("daylight.notes", notes);
      saveStatus($("noteStatus"));
    };

    $("noteTitle").addEventListener("input", saveNote);
    $("dailyNote").addEventListener("input", saveNote);
    $("quickNote").addEventListener("input", () => {
      storage.set("daylight.quickNote", $("quickNote").value);
      saveStatus($("quickNoteStatus"));
    });
  }

  function setTheme(theme) {
    document.documentElement.dataset.theme = theme;
    $("themeToggle").textContent = theme === "dark" ? "☀" : "☾";
    $("themeToggle").setAttribute("aria-label", `Switch to ${theme === "dark" ? "light" : "dark"} mode`);
  }

  function setupCrazyInteractions() {
    const finePointer = matchMedia("(pointer:fine)").matches;
    let cursor;
    let cursorRing;
    let ringX = innerWidth / 2;
    let ringY = innerHeight / 2;
    let targetX = ringX;
    let targetY = ringY;

    if (finePointer) {
      cursor = document.createElement("div");
      cursor.className = "crazy-cursor";
      cursorRing = document.createElement("div");
      cursorRing.className = "crazy-cursor-ring";
      document.body.append(cursor, cursorRing);

      document.addEventListener("pointermove", event => {
        targetX = event.clientX;
        targetY = event.clientY;
        cursor.style.transform = `translate3d(${targetX}px, ${targetY}px, 0)`;
      });

      document.addEventListener("pointerover", event => {
        const target = event.target.closest("button, a, input, textarea, .task-item, .week-day");
        cursorRing.classList.toggle("is-hovering", Boolean(target));
      });

      document.addEventListener("pointerdown", () => cursorRing.classList.add("is-clicking"));
      document.addEventListener("pointerup", () => cursorRing.classList.remove("is-clicking"));

      const moveRing = () => {
        ringX += (targetX - ringX) * .16;
        ringY += (targetY - ringY) * .16;
        cursorRing.style.transform = `translate3d(${ringX}px, ${ringY}px, 0)`;
        requestAnimationFrame(moveRing);
      };
      moveRing();
    }

    const reactions = [
      "NICE!", "BOOM!", "OH SNAP!", "YES!", "WHOOSH!",
      "YOU DID THAT!", "KEEP GOING!", "CHAOS!", "GOTCHA!"
    ];
    const colors = ["#e5ff55", "#ff6b4a", "#33b7bd", "#6f55e8"];

    const makeSpark = (x, y, index) => {
      const spark = document.createElement("i");
      spark.className = "click-spark";
      spark.style.left = `${x}px`;
      spark.style.top = `${y}px`;
      spark.style.setProperty("--spark-x", `${Math.cos(index * 1.25) * (28 + index * 5)}px`);
      spark.style.setProperty("--spark-y", `${Math.sin(index * 1.25) * (28 + index * 5)}px`);
      spark.style.setProperty("--spark-color", colors[index % colors.length]);
      document.body.append(spark);
      spark.addEventListener("animationend", () => spark.remove());
    };

    const makeSurpriseCard = () => {
      if (document.querySelector(".surprise-card")) return;
      const card = document.createElement("section");
      card.className = "surprise-card";
      card.innerHTML = `
        <div class="surprise-head">
          <span>WILD NOTE APPEARED!</span>
          <button aria-label="Close surprise">×</button>
        </div>
        <p>${reactions[Math.floor(Math.random() * reactions.length)]} You found the chaos button.</p>
        <small>grab this card and drag it around</small>
      `;
      document.body.append(card);

      const close = card.querySelector("button");
      close.addEventListener("pointerdown", event => event.stopPropagation());
      close.addEventListener("click", event => {
        event.stopPropagation();
        card.remove();
      });

      let dragging = false;
      let offsetX = 0;
      let offsetY = 0;
      const head = card.querySelector(".surprise-head");
      head.addEventListener("pointerdown", event => {
        if (event.target.closest("button")) return;
        dragging = true;
        const rect = card.getBoundingClientRect();
        offsetX = event.clientX - rect.left;
        offsetY = event.clientY - rect.top;
        card.setPointerCapture(event.pointerId);
      });
      card.addEventListener("pointermove", event => {
        if (!dragging) return;
        card.style.left = `${event.clientX - offsetX}px`;
        card.style.top = `${event.clientY - offsetY}px`;
        card.style.right = "auto";
        card.style.bottom = "auto";
        card.style.transform = "rotate(-2deg)";
      });
      card.addEventListener("pointerup", () => { dragging = false; });
      card.addEventListener("click", event => event.stopPropagation());
    };

    document.addEventListener("click", event => {
      clickCount++;
      const x = event.clientX;
      const y = event.clientY;
      const target = event.target;
      const pop = document.createElement("div");
      pop.className = "click-pop";
      pop.style.left = `${x}px`;
      pop.style.top = `${y}px`;
      pop.style.setProperty("--pop-color", colors[clickCount % colors.length]);
      pop.style.setProperty("--pop-rotation", `${-12 + Math.random() * 24}deg`);

      let message = reactions[Math.floor(Math.random() * reactions.length)];
      if (target.closest("[data-view='notes']")) message = "THINK!";
      if (target.closest("[data-view='weekly']")) message = "PLAN!";
      if (target.closest("[data-filter='done']")) message = "DONE!";
      if (target.closest("#themeToggle")) message = "MOOD!";
      if (target.closest(".delete-task")) message = "POOF!";
      pop.textContent = message;
      document.body.append(pop);
      pop.addEventListener("animationend", () => pop.remove());

      for (let i = 0; i < 7; i++) makeSpark(x, y, i);
      if (clickCount % 7 === 0) makeSurpriseCard();
    });
  }

  function initialize() {
    const theme = storage.get("daylight.theme", matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    setTheme(theme);
    $("pageTitle").textContent = greeting();
    $("todayLabel").textContent = today.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" }).toUpper();
    $("fullDate").textContent = today.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" });
    const quotes = [
      "Small steps every day become remarkable results.",
      "The secret of getting ahead is getting started.",
      "Focus on progress, not perfection.",
      "A calm mind brings inner strength.",
      "Do what matters. Let the rest wait."
    ];
    $("dailyQuote").textContent = quotes[today.getDate() % quotes.length];

    renderTasks();
    renderSchedule();
    renderWeek();
    initializeNotes();
  }

  $("taskForm").addEventListener("submit", event => {
    event.preventDefault();
    const text = $("taskInput").value.trim();
    if (!text) return;
    tasks.unshift({ text, done: false });
    storage.set("daylight.tasks", tasks);
    $("taskInput").value = "";
    renderTasks();
  });

  document.querySelectorAll("[data-filter]").forEach(button => {
    button.addEventListener("click", () => {
      filter = button.dataset.filter;
      document.querySelectorAll("[data-filter]").forEach(item => item.classList.toggle("active", item === button));
      renderTasks();
    });
  });

  document.querySelectorAll(".nav-item").forEach(button => {
    button.addEventListener("click", () => switchView(button.dataset.view));
  });

  document.querySelectorAll("[data-open-notes]").forEach(button => {
    button.addEventListener("click", () => switchView("notes"));
  });

  $("themeToggle").addEventListener("click", () => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    setTheme(next);
    storage.set("daylight.theme", next);
  });

  $("menuButton").addEventListener("click", () => $("sidebar").classList.toggle("open"));
  $("focusButton").addEventListener("click", () => {
    document.body.classList.toggle("focus-mode");
    showToast(document.body.classList.contains("focus-mode") ? "Focus mode on" : "Focus mode off");
  });

  $("clearSchedule").addEventListener("click", () => {
    storage.set("daylight.schedule", {});
    renderSchedule();
    showToast("Schedule cleared");
  });

  $("previousWeek").addEventListener("click", () => { weekOffset--; renderWeek(); });
  $("nextWeek").addEventListener("click", () => { weekOffset++; renderWeek(); });

  document.querySelectorAll("[data-prompt]").forEach(button => {
    button.addEventListener("click", () => {
      const note = $("dailyNote");
      note.value += `${note.value && !note.value.endsWith("\n") ? "\n\n" : ""}${button.dataset.prompt}\n`;
      note.dispatchEvent(new Event("input"));
      note.focus();
    });
  });

  setupCrazyInteractions();
  initialize();
})();
