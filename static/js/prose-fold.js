document.addEventListener("DOMContentLoaded", () => {
  const proseBlocks = document.querySelectorAll(".prose");
  if (!proseBlocks.length) {
    return;
  }

  const headingLevels = {
    H2: 2,
    H3: 3,
    H4: 4,
  };

  proseBlocks.forEach((prose) => {
    const nodes = Array.from(prose.childNodes);
    const root = document.createElement("div");
    root.className = "prose-root";

    const stack = [];
    let sectionId = 0;

    nodes.forEach((node) => {
      if (
        node.nodeType === Node.ELEMENT_NODE &&
        headingLevels[node.tagName]
      ) {
        const level = headingLevels[node.tagName];
        while (stack.length && stack[stack.length - 1].level >= level) {
          stack.pop();
        }

        const section = document.createElement("section");
        section.className = `prose-sec prose-sec-${node.tagName.toLowerCase()}`;

        const head = document.createElement("div");
        head.className = "prose-head";

        const toggle = document.createElement("button");
        toggle.className = "prose-toggle";
        toggle.type = "button";
        toggle.setAttribute("aria-expanded", "true");

        const triangle = document.createElement("span");
        triangle.className = "prose-triangle";
        toggle.appendChild(triangle);
        head.appendChild(toggle);

        const prefix = document.createElement("span");
        prefix.className = "prose-prefix";
        prefix.textContent = "#".repeat(level);
        node.insertBefore(prefix, node.firstChild);

        const title = document.createElement("span");
        title.className = "prose-title";
        while (prefix.nextSibling) {
          title.appendChild(prefix.nextSibling);
        }
        node.appendChild(title);

        head.appendChild(node);
        section.appendChild(head);

        const content = document.createElement("div");
        content.className = "prose-content";
        sectionId += 1;
        content.id = `prose-sec-${sectionId}`;
        toggle.setAttribute("aria-controls", content.id);
        section.appendChild(content);

        const parent = stack.length ? stack[stack.length - 1].content : root;
        parent.appendChild(section);
        stack.push({ level, content });

        toggle.addEventListener("click", () => {
          const expanded = toggle.getAttribute("aria-expanded") === "true";
          toggle.setAttribute("aria-expanded", expanded ? "false" : "true");
          content.hidden = expanded;
        });
      } else {
        const parent = stack.length ? stack[stack.length - 1].content : root;
        parent.appendChild(node);
      }
    });

    prose.textContent = "";
    while (root.firstChild) {
      prose.appendChild(root.firstChild);
    }
  });
});
