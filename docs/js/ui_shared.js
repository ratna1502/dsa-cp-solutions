/**
 * Shared UI helpers: HTML escaping, SVG spark/bar charts, and unified Internal Notes + External Links widget.
 */

import { validateHttpUrl } from "./store.js";

export function escapeHtml(str) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/**
 * Render formatted lightweight markdown-like preview (headings, bullets, inline code) safely.
 */
export function renderFormattedNotesPreview(text) {
  const lines = String(text || "").split("\n");
  const out = [];
  let inList = false;

  const closeList = () => {
    if (inList) {
      out.push("</ul>");
      inList = false;
    }
  };

  for (const raw of lines) {
    const line = raw.trimEnd();
    if (!line.trim()) {
      closeList();
      continue;
    }
    if (line.startsWith("### ")) {
      closeList();
      out.push(`<h5>${escapeHtml(line.slice(4))}</h5>`);
    } else if (line.startsWith("## ")) {
      closeList();
      out.push(`<h4>${escapeHtml(line.slice(3))}</h4>`);
    } else if (line.startsWith("# ")) {
      closeList();
      out.push(`<h3>${escapeHtml(line.slice(2))}</h3>`);
    } else if (line.trim().startsWith("- ") || line.trim().startsWith("* ")) {
      if (!inList) {
        out.push("<ul>");
        inList = true;
      }
      out.push(`<li>${escapeHtml(line.trim().slice(2))}</li>`);
    } else {
      closeList();
      out.push(`<p>${escapeHtml(line)}</p>`);
    }
  }
  closeList();
  return out.join("") || `<p class="muted">No internal notes written yet.</p>`;
}

/**
 * Reusable Internal Notes + External MY NOTES / DOCUMENT LINK manager.
 * Binds directly to the caller's `noteObj` and `linksArr` and invokes `onSave()` on mutation.
 */
export function mountNotesAndLinksEditor(container, { title, noteObj, linksArr, onSave }) {
  if (!container) return;

  const render = (editingLinkIdx = -1, errorMsg = "") => {
    const fav = Boolean(noteObj.favorite);
    container.innerHTML = `
      <div class="notes-panel">
        <div class="notes-panel-head">
          <strong>📝 ${escapeHtml(title || "Notes & Links")}</strong>
          <div class="notes-head-actions">
            <button type="button" class="btn btn-secondary btn-sm fav-toggle-btn">
              ${fav ? "★ Favourite" : "☆ Mark Favourite"}
            </button>
          </div>
        </div>

        <div class="notes-tabs-grid">
          <div class="note-field">
            <label>Internal Notes (supports # Heading and - Bullets)</label>
            <textarea class="note-input" data-field="body" rows="3" placeholder="# Key Concepts&#10;- Bullet point...">${escapeHtml(noteObj.body || "")}</textarea>
          </div>
          <div class="note-field">
            <label>Formula Sheet</label>
            <textarea class="note-input" data-field="formulas" rows="2" placeholder="Key equations / complexity bounds...">${escapeHtml(noteObj.formulas || "")}</textarea>
          </div>
          <div class="note-field">
            <label>Code Snippets</label>
            <textarea class="note-input code-area" data-field="code" rows="2" placeholder="Reusable implementation snippet...">${escapeHtml(noteObj.code || "")}</textarea>
          </div>
          <div class="note-field">
            <label>Revision Summary</label>
            <textarea class="note-input" data-field="summary" rows="2" placeholder="30-second takeaway for quick revision...">${escapeHtml(noteObj.summary || "")}</textarea>
          </div>
          <div class="note-field">
            <label>Important Interview Questions</label>
            <textarea class="note-input" data-field="interview_qs" rows="2" placeholder="Questions to rehearse aloud...">${escapeHtml(noteObj.interview_qs || "")}</textarea>
          </div>
        </div>

        <div class="note-preview-box">
          <span class="muted">Formatted Note Preview:</span>
          <div class="note-preview-body">${renderFormattedNotesPreview(noteObj.body)}</div>
        </div>

        <div class="ext-links-box">
          <div class="ext-links-head">
            <strong>🔗 MY NOTES / DOCUMENT LINK</strong>
            <span class="muted">Google Docs, Drive, Notion, GitHub, PDFs, OneNote</span>
          </div>
          <div class="ext-links-list">
            ${
              linksArr.length === 0
                ? `<span class="muted">No external document links attached to this item yet.</span>`
                : linksArr
                    .map(
                      (lk, idx) => `
                  <div class="ext-link-row">
                    <a class="chip-link ext-open-link" href="${escapeHtml(lk.url)}" target="_blank" rel="noopener noreferrer">
                      [${escapeHtml(lk.label || "Open Link")}] ↗
                    </a>
                    <span class="muted ext-cat">${escapeHtml(lk.category || "Resource")}</span>
                    <div class="ext-row-actions">
                      <button type="button" class="btn btn-secondary btn-xs edit-link-btn" data-idx="${idx}">Edit</button>
                      <button type="button" class="btn btn-secondary btn-xs del-link-btn" data-idx="${idx}">Delete</button>
                    </div>
                  </div>`
                    )
                    .join("")
            }
          </div>

          <div class="ext-link-form">
            <input type="text" class="link-label-input" placeholder="Label (e.g. Open my Google Docs notes)" value="${
              editingLinkIdx >= 0 ? escapeHtml(linksArr[editingLinkIdx]?.label || "") : ""
            }" />
            <input type="url" class="link-url-input" placeholder="https://docs.google.com/..." value="${
              editingLinkIdx >= 0 ? escapeHtml(linksArr[editingLinkIdx]?.url || "") : ""
            }" />
            <select class="link-cat-select">
              ${["My Notes", "Google Docs", "Google Drive", "Notion", "GitHub", "PDF", "OneNote", "Additional Resource"]
                .map((cat) => {
                  const sel = editingLinkIdx >= 0 && linksArr[editingLinkIdx]?.category === cat ? "selected" : "";
                  return `<option value="${cat}" ${sel}>${cat}</option>`;
                })
                .join("")}
            </select>
            <button type="button" class="btn btn-primary btn-sm save-link-btn">
              ${editingLinkIdx >= 0 ? "Save Link" : "+ Add Link"}
            </button>
            ${
              editingLinkIdx >= 0
                ? `<button type="button" class="btn btn-secondary btn-sm cancel-edit-link-btn">Cancel</button>`
                : ""
            }
          </div>
          ${errorMsg ? `<p class="form-error">${escapeHtml(errorMsg)}</p>` : ""}
        </div>
      </div>
    `;

    container.querySelector(".fav-toggle-btn")?.addEventListener("click", () => {
      noteObj.favorite = !noteObj.favorite;
      onSave();
      render(editingLinkIdx);
    });

    container.querySelectorAll(".note-input").forEach((el) => {
      el.addEventListener("input", () => {
        const field = el.getAttribute("data-field");
        noteObj[field] = el.value;
        onSave();
        if (field === "body") {
          const prev = container.querySelector(".note-preview-body");
          if (prev) prev.innerHTML = renderFormattedNotesPreview(noteObj.body);
        }
      });
    });

    container.querySelector(".save-link-btn")?.addEventListener("click", () => {
      const label = container.querySelector(".link-label-input").value.trim() || "Open Document";
      const rawUrl = container.querySelector(".link-url-input").value;
      const category = container.querySelector(".link-cat-select").value;
      const check = validateHttpUrl(rawUrl);
      if (!check.valid) {
        render(editingLinkIdx, check.error);
        return;
      }
      if (editingLinkIdx >= 0 && linksArr[editingLinkIdx]) {
        linksArr[editingLinkIdx] = { ...linksArr[editingLinkIdx], label, url: check.url, category };
      } else {
        linksArr.push({ id: `lk-${Date.now()}`, label, url: check.url, category });
      }
      onSave();
      render(-1, "");
    });

    container.querySelector(".cancel-edit-link-btn")?.addEventListener("click", () => render(-1, ""));

    container.querySelectorAll(".edit-link-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.getAttribute("data-idx"));
        render(idx, "");
      });
    });

    container.querySelectorAll(".del-link-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.getAttribute("data-idx"));
        linksArr.splice(idx, 1);
        onSave();
        render(-1, "");
      });
    });
  };

  render();
}
