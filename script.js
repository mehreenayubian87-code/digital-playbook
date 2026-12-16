const sections = [...document.querySelectorAll(".page-section")];
const chapterLinks = [...document.querySelectorAll(".chapter-link")];
const pageJump = document.getElementById("page-jump");
const pageTotal = document.getElementById("page-total");
const previous = document.getElementById("previous-chapter");
const next = document.getElementById("next-chapter");
const progressBar = document.getElementById("progress-bar");
const contents = document.getElementById("contents");
const bookShell = document.querySelector(".book-shell");
const bookStage = document.getElementById("book");
const menuToggle = document.getElementById("menu-toggle");
const contentsTool = document.getElementById("contents-tool");
const contentsClose = document.getElementById("contents-close");
const printButton = document.getElementById("print-book");
const fullscreenButton = document.getElementById("fullscreen-book");
const readerMessage = document.getElementById("reader-message");
let activeIndex = 0;
let isTurning = false;
let messageTimer;

function preparePage(section, index) {
  const content = document.createElement("div");
  content.className = "page-content";
  while (section.firstChild) content.appendChild(section.firstChild);
  section.appendChild(content);

  const firstPage = index === 0 ? 1 : index * 2;
  const lastPage = index === 0 ? 1 : firstPage + 1;
  const folios = document.createElement("div");
  folios.className = `page-folios${index === 0 ? " folio-cover" : ""}`;
  folios.setAttribute("aria-label", index === 0 ? "Printed page 1" : `Printed pages ${firstPage} and ${lastPage}`);

  if (index === 0) {
    folios.innerHTML = `<span>${String(firstPage).padStart(2, "0")}</span>`;
  } else {
    folios.innerHTML = `<span>${String(firstPage).padStart(2, "0")}</span><span>${String(lastPage).padStart(2, "0")}</span>`;
    const spine = document.createElement("span");
    spine.className = "page-spine";
    spine.setAttribute("aria-hidden", "true");
    section.appendChild(spine);
  }

  section.appendChild(folios);
}

sections.forEach(preparePage);

function titleAt(index) {
  const link = chapterLinks.find((item) => item.getAttribute("href") === `#${sections[index].id}`);
  return link.innerText
    .replace(/^\s*(?:\d+\.?|↳)\s*/, "")
    .replace(/\s+\d{2}(?:[–-]\d{2})?\s*$/, "")
    .replace(/\s+/g, " ")
    .trim();
}

function showMessage(message) {
  window.clearTimeout(messageTimer);
  readerMessage.textContent = message;
  messageTimer = window.setTimeout(() => {
    readerMessage.textContent = "";
  }, 5000);
}

function setContentsOpen(open) {
  const isMobile = window.matchMedia("(max-width: 800px)").matches;
  contents.classList.toggle("is-open", isMobile && open);
  contents.classList.toggle("is-closed", !open);
  bookShell.classList.toggle("contents-closed", !isMobile && !open);
  menuToggle.setAttribute("aria-expanded", String(open));
}

function updateControls(index) {
  activeIndex = index;
  const section = sections[index];
  window.clearTimeout(messageTimer);
  readerMessage.textContent = "";

  chapterLinks.forEach((link) => {
    const active = link.getAttribute("href") === `#${section.id}`;
    link.classList.toggle("is-active", active);
    if (active) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });

  const firstPage = index === 0 ? 1 : index * 2;
  const lastPage = index === 0 ? 1 : firstPage + 1;
  const pageCount = sections.length * 2 - 1;
  pageJump.removeAttribute("aria-invalid");
  pageJump.value = index === 0
    ? String(firstPage).padStart(2, "0")
    : `${String(firstPage).padStart(2, "0")}–${String(lastPage).padStart(2, "0")}`;
  pageTotal.textContent = `/ ${pageCount}`;
  previous.setAttribute("aria-label", index === 0 ? "You are on the cover" : `Previous spread: ${titleAt(index - 1)}`);
  next.setAttribute("aria-label", index === sections.length - 1 ? "You are on the last page" : `Next spread: ${titleAt(index + 1)}`);
  previous.setAttribute("aria-disabled", String(index === 0));
  next.setAttribute("aria-disabled", String(index === sections.length - 1));
  previous.disabled = index === 0;
  next.disabled = index === sections.length - 1;
  progressBar.style.width = `${sections.length > 1 ? (index / (sections.length - 1)) * 100 : 100}%`;
}

function loadPageImages(section) {
  section.querySelectorAll('img[loading="lazy"]').forEach((image) => {
    image.loading = "eager";
  });
}

function showPage(index, direction, animate, updateHistory = true) {
  if (index < 0 || index >= sections.length || index === activeIndex || isTurning) return;

  const outgoing = sections[activeIndex];
  const incoming = sections[index];
  let turningLeaf;
  if (animate && direction) {
    turningLeaf = outgoing.cloneNode(true);
    turningLeaf.removeAttribute("id");
    turningLeaf.setAttribute("aria-hidden", "true");
    turningLeaf.classList.remove("is-current");
    turningLeaf.classList.add("page-turn-overlay", direction === "forward" ? "turn-forward" : "turn-backward");
    turningLeaf.querySelectorAll("[id]").forEach((element) => element.removeAttribute("id"));
    turningLeaf.querySelectorAll("a, button, input, select, textarea, [tabindex]").forEach((element) => {
      element.setAttribute("tabindex", "-1");
    });

    const originalContent = outgoing.querySelector(".page-content");
    const overlayContent = turningLeaf.querySelector(".page-content");
    overlayContent.scrollTop = originalContent.scrollTop;
    overlayContent.scrollLeft = originalContent.scrollLeft;
    bookStage.appendChild(turningLeaf);
  }

  sections.forEach((section) => section.classList.remove("is-current", "is-turning-out", "turn-forward", "turn-backward"));
  incoming.classList.add("is-current");
  loadPageImages(incoming);
  updateControls(index);
  if (updateHistory) history.pushState({ pageIndex: index }, "", `#${incoming.id}`);

  if (!animate || !direction) return;

  isTurning = true;
  outgoing.classList.add("is-turning-out", direction === "forward" ? "turn-forward" : "turn-backward");
  window.setTimeout(() => {
    outgoing.classList.remove("is-turning-out", "turn-forward", "turn-backward");
    turningLeaf.remove();
    isTurning = false;
  }, 720);
}

function jumpToPrintedPage() {
  const match = /^(\d{1,2})(?:\s*[–-]\s*(\d{1,2}))?$/.exec(pageJump.value.trim());
  const requestedPage = match ? Number(match[1]) : NaN;
  const pageCount = sections.length * 2 - 1;
  if (!Number.isInteger(requestedPage) || requestedPage < 1 || requestedPage > pageCount) {
    pageJump.setAttribute("aria-invalid", "true");
    showMessage(`Enter a page number from 1 to ${pageCount}.`);
    return;
  }

  const targetIndex = requestedPage === 1 ? 0 : Math.ceil((requestedPage - 1) / 2);
  const expectedLastPage = targetIndex === 0 ? 1 : targetIndex * 2 + 1;
  if (match[2] && Number(match[2]) !== expectedLastPage) {
    pageJump.setAttribute("aria-invalid", "true");
    showMessage("Enter a page number or a printed spread such as 02–03.");
    return;
  }

  pageJump.removeAttribute("aria-invalid");
  if (targetIndex === activeIndex) {
    updateControls(activeIndex);
    return;
  }
  showPage(targetIndex, targetIndex > activeIndex ? "forward" : "backward", true);
}

const initialSection = sections.findIndex((section) => `#${section.id}` === window.location.hash);
const startIndex = initialSection < 0 ? 0 : initialSection;
sections.forEach((section) => section.classList.remove("is-current"));
sections[startIndex].classList.add("is-current");
loadPageImages(sections[startIndex]);
updateControls(startIndex);
setContentsOpen(!window.matchMedia("(max-width: 1100px)").matches);

previous.addEventListener("click", () => {
  showPage(activeIndex - 1, "backward", true);
});

next.addEventListener("click", () => {
  showPage(activeIndex + 1, "forward", true);
});

pageJump.addEventListener("focus", () => pageJump.select());
pageJump.addEventListener("input", () => pageJump.removeAttribute("aria-invalid"));
pageJump.addEventListener("change", jumpToPrintedPage);
pageJump.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    jumpToPrintedPage();
    pageJump.blur();
  }
});

document.addEventListener("click", (event) => {
  const link = event.target.closest('a[href^="#"]');
  if (!link) return;

  const targetId = link.getAttribute("href").slice(1);
  const targetIndex = sections.findIndex((section) => section.id === targetId);
  if (targetIndex < 0) return;

  event.preventDefault();
  if (targetIndex !== activeIndex) {
    showPage(targetIndex, targetIndex > activeIndex ? "forward" : "backward", true);
  }
  if (window.matchMedia("(max-width: 800px)").matches) setContentsOpen(false);
});

function toggleContents() {
  setContentsOpen(menuToggle.getAttribute("aria-expanded") !== "true");
}

menuToggle.addEventListener("click", toggleContents);
contentsTool.addEventListener("click", toggleContents);
contentsClose.addEventListener("click", () => setContentsOpen(false));
printButton.addEventListener("click", () => window.print());

fullscreenButton.addEventListener("click", async () => {
  try {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
    } else if (document.documentElement.requestFullscreen) {
      await document.documentElement.requestFullscreen();
    } else {
      throw new Error("Full-screen mode is not supported by this browser.");
    }
  } catch (error) {
    const detail = error instanceof Error ? ` ${error.message}` : "";
    showMessage(`Could not change full-screen mode.${detail}`);
  }
});

document.addEventListener("fullscreenchange", () => {
  const isFullscreen = Boolean(document.fullscreenElement);
  fullscreenButton.setAttribute("aria-label", isFullscreen ? "Exit full screen" : "Enter full screen");
  fullscreenButton.title = isFullscreen ? "Exit full screen" : "Full screen";
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && menuToggle.getAttribute("aria-expanded") === "true" && window.matchMedia("(max-width: 800px)").matches) {
    setContentsOpen(false);
  }
});

window.addEventListener("resize", () => {
  setContentsOpen(menuToggle.getAttribute("aria-expanded") === "true");
});

window.addEventListener("popstate", () => {
  const index = sections.findIndex((section) => `#${section.id}` === window.location.hash);
  if (index >= 0 && index !== activeIndex) {
    showPage(index, index > activeIndex ? "forward" : "backward", true, false);
  }
});
