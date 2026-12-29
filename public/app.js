const SAMPLE_JDS = {
  dotnet: `We are hiring a Junior .NET Developer in Pune.
Requirements:
- Strong knowledge of C#, ASP.NET Core, ASP.NET MVC, and OOP concepts.
- Hands-on experience with Microsoft SQL Server, SQL queries, and database design.
- Experience with Entity Framework Core, ADO.NET, LINQ, and RESTful APIs.
- Familiarity with CRUD operations, debugging, testing, Git, GitHub, and Postman.
- Bonus: Good understanding of Data Structures and Algorithms (DSA).`,
  fullstack: `Full-Stack ASP.NET Core Developer
We're looking for a developer to build business management web apps.
Must have:
- C#, ASP.NET Core, RESTful APIs, and Microservices fundamentals.
- Microsoft SQL Server and Entity Framework Core.
- Frontend skills: HTML5, CSS3, JavaScript, Bootstrap.
- Experience with React / Angular, Azure Cloud, Docker, and CI/CD pipelines.
- Unit testing with xUnit or NUnit.`
};

const ROLES = [
  ".NET Developer",
  "ASP.NET Core Engineer",
  "SQL Server & Backend Dev",
  "RESTful API Developer"
];

const chatHistory = [];
let profileEmail = "aadichavan8876@gmail.com";
let emailConfig = { configured: false, method: "none", recipient: profileEmail, web3formsKey: null };

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderMarkdownSafe(text) {
  const escaped = escapeHtml(text);
  const lines = escaped.split(/\r?\n/);
  const out = [];
  let inList = false;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (/^[-*]\s+/.test(line)) {
      if (!inList) {
        out.push("<ul>");
        inList = true;
      }
      const item = line.replace(/^[-*]\s+/, "").replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
      out.push(`<li>${item}</li>`);
    } else {
      if (inList) {
        out.push("</ul>");
        inList = false;
      }
      if (line) {
        const formatted = line
          .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
          .replace(/`([^`]+)`/g, "<code class=\"mono\">$1</code>");
        out.push(`<p>${formatted}</p>`);
      }
    }
  }
  if (inList) out.push("</ul>");
  return out.join("") || `<p>${escaped}</p>`;
}

function updateAIStatus(ai) {
  const pill = document.getElementById("ai-status-pill");
  const pillText = document.getElementById("ai-status-text");
  const banner = document.getElementById("ai-mode-banner");
  const detail = document.getElementById("ai-mode-detail");

  if (!ai) return;
  if (ai.mode === "live") {
    pill.classList.add("live");
    banner.classList.add("live");
    pillText.textContent = `${ai.provider} Live`;
    detail.textContent = `Live AI: ${ai.provider} (${ai.model})`;
  } else {
    pill.classList.remove("live");
    banner.classList.remove("live");
    pillText.textContent = "Local AI Mode";
    detail.textContent = "Local Resume AI (add GEMINI_API_KEY in .env for live AI)";
  }
}

function updateEmailStatus(email) {
  const pill = document.getElementById("email-delivery-pill");
  const text = document.getElementById("email-delivery-text");
  if (!pill || !text || !email) return;

  emailConfig = email;
  if (email.configured) {
    pill.classList.add("live");
    text.textContent = `Auto Email Delivery Active → ${email.recipient}`;
  } else {
    pill.classList.remove("live");
    text.textContent = "Add WEB3FORMS_ACCESS_KEY or SMTP_PASS in .env";
  }
}

function bindSpotlightCards(root = document) {
  root.querySelectorAll(".spotlight-card").forEach((card) => {
    if (card.dataset.spotlightBound) return;
    card.dataset.spotlightBound = "1";
    card.addEventListener("mousemove", (e) => {
      const rect = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${e.clientX - rect.left}px`);
      card.style.setProperty("--my", `${e.clientY - rect.top}px`);
    });
  });
}

let revealObserver;
function observeReveals(root = document) {
  if (!revealObserver) {
    revealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("in-view");
            revealObserver.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1 }
    );
  }
  root.querySelectorAll(".reveal:not(.in-view)").forEach((el) => revealObserver.observe(el));
}

function renderProfile(profile) {
  profileEmail = profile.email || profileEmail;

  const titleEl = document.getElementById("hero-name");
  titleEl.innerHTML = `Hi, I'm <span class="gradient-text">${escapeHtml(profile.name)}</span>`;
  document.getElementById("hero-location").textContent = profile.location;
  document.getElementById("hero-summary").textContent = profile.summary;

  const phoneEl = document.getElementById("hero-phone");
  phoneEl.textContent = profile.phone;
  phoneEl.href = `tel:${profile.phone.replace(/\s+/g, "")}`;

  document.getElementById("link-github").href = profile.github.url;
  document.getElementById("link-linkedin").href = profile.linkedin.url;
  document.getElementById("link-email").href = `mailto:${profile.email}`;

  if (profile.whatsapp?.url) {
    ["link-whatsapp", "contact-whatsapp", "footer-whatsapp"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.href = profile.whatsapp.url;
    });
  }
  if (profile.instagram?.url) {
    ["link-instagram", "contact-instagram", "footer-instagram"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.href = profile.instagram.url;
    });
  }
  if (profile.facebook?.url) {
    ["link-facebook", "contact-facebook", "footer-facebook"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.href = profile.facebook.url;
    });
  }

  // Highlights
  document.getElementById("highlights-grid").innerHTML = profile.highlights
    .map(
      (h) => `
      <div class="highlight-box">
        <div class="highlight-label">${escapeHtml(h.label)}</div>
        <div class="highlight-value">${escapeHtml(h.value)}</div>
        <div class="highlight-detail">${escapeHtml(h.detail)}</div>
      </div>`
    )
    .join("");

  // Skills
  const skillsGrid = document.getElementById("skills-grid");
  skillsGrid.innerHTML = profile.skills
    .map(
      (group) => `
      <article class="skill-card glass spotlight-card reveal">
        <h3><span class="skill-dot" aria-hidden="true"></span>${escapeHtml(group.category)}</h3>
        <div class="chip-group">
          ${group.items.map((item) => `<span class="tag">${escapeHtml(item)}</span>`).join("")}
        </div>
      </article>`
    )
    .join("");

  // Experience
  const expList = document.getElementById("experience-list");
  expList.innerHTML = profile.experience
    .map(
      (exp) => `
      <article class="exp-card glass spotlight-card reveal">
        <div class="exp-head">
          <div>
            <h3>${escapeHtml(exp.role)}</h3>
            <div class="exp-company">${escapeHtml(exp.company)}</div>
            <div class="small muted">${escapeHtml(exp.focus)}</div>
          </div>
          <span class="badge-accent">${escapeHtml(exp.duration)}</span>
        </div>
        <ul class="exp-points">
          ${exp.points.map((pt) => `<li>${escapeHtml(pt)}</li>`).join("")}
        </ul>
      </article>`
    )
    .join("");

  // Projects
  const projGrid = document.getElementById("projects-grid");
  projGrid.innerHTML = profile.projects
    .map((p) => {
      const liveBtn = p.url
        ? `<a href="${escapeHtml(p.url)}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-sm project-live-link">
            ${escapeHtml(p.urlLabel || "Visit Live Site")} ↗
          </a>`
        : "";

      const archSteps = Array.isArray(p.architecture) ? p.architecture : [];
      const archHtml = archSteps.length
        ? `<aside class="arch-panel" aria-label="System flow overview">
            <div class="arch-title mono">system.architecture</div>
            ${archSteps
              .map(
                (step, i) => `
                ${i > 0 ? `<div class="arch-arrow">↓</div>` : ""}
                <div class="arch-node">${escapeHtml(step.title)}<div class="small muted">${escapeHtml(step.sub)}</div></div>`
              )
              .join("")}
          </aside>`
        : "";

      return `
      <article class="project-card glass spotlight-card reveal">
        <div>
          <div class="project-head">
            <div>
              <span class="small muted">${escapeHtml(p.category)}</span>
              <h3>${escapeHtml(p.title)}</h3>
            </div>
            <div class="project-head-meta">
              <span class="badge-accent">Duration: ${escapeHtml(p.duration)}</span>
              ${liveBtn}
            </div>
          </div>
          <p class="muted">${escapeHtml(p.overview)}</p>
          <div class="chip-group" style="margin-bottom: 1rem;">
            ${p.tags.map((t) => `<span class="tag">${escapeHtml(t)}</span>`).join("")}
          </div>
          <ul class="exp-points">
            ${p.points.map((pt) => `<li>${escapeHtml(pt)}</li>`).join("")}
          </ul>
          <div class="project-outcome">
            <strong>Outcome:</strong> ${escapeHtml(p.outcome)}
          </div>
        </div>
        ${archHtml}
      </article>`;
    })
    .join("");

  // Education
  document.getElementById("education-list").innerHTML = profile.education
    .map(
      (ed) => `
      <li>
        <strong>${escapeHtml(ed.degree)}</strong>
        <div class="small muted">${escapeHtml(ed.status)}</div>
      </li>`
    )
    .join("");

  // Certifications
  document.getElementById("certifications-list").innerHTML = profile.certifications
    .map((c) => `<li>${escapeHtml(c)}</li>`)
    .join("");

  // Coding profiles
  document.getElementById("coding-list").innerHTML = profile.codingProfiles
    .map(
      (cp) => `
      <li>
        <strong>${escapeHtml(cp.platform)}</strong>
        <div class="small muted">${escapeHtml(cp.description)}</div>
      </li>`
    )
    .join("");

  bindSpotlightCards();
  observeReveals();
}

function startRoleTypewriter() {
  const el = document.getElementById("hero-role-typed");
  if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  let roleIdx = 0;
  let charIdx = ROLES[0].length;
  let deleting = true;

  function tick() {
    const current = ROLES[roleIdx];
    if (deleting) {
      charIdx -= 1;
      el.textContent = current.slice(0, charIdx);
      if (charIdx === 0) {
        deleting = false;
        roleIdx = (roleIdx + 1) % ROLES.length;
        setTimeout(tick, 320);
        return;
      }
      setTimeout(tick, 38);
    } else {
      charIdx += 1;
      el.textContent = current.slice(0, charIdx);
      if (charIdx === current.length) {
        deleting = true;
        setTimeout(tick, 2200);
        return;
      }
      setTimeout(tick, 68);
    }
  }

  setTimeout(tick, 2000);
}

function initScrollUI() {
  const bar = document.getElementById("scroll-progress");
  const navLinks = Array.from(document.querySelectorAll(".nav-link"));
  const sections = navLinks
    .map((a) => document.querySelector(a.getAttribute("href")))
    .filter(Boolean);

  window.addEventListener(
    "scroll",
    () => {
      const scrollTop = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      if (bar && docHeight > 0) {
        bar.style.width = `${Math.min(100, (scrollTop / docHeight) * 100)}%`;
      }

      let activeId = sections[0]?.id;
      for (const sec of sections) {
        if (sec.getBoundingClientRect().top <= 140) {
          activeId = sec.id;
        }
      }
      navLinks.forEach((a) => {
        a.classList.toggle("active", a.getAttribute("href") === `#${activeId}`);
      });
    },
    { passive: true }
  );
}

function activateTab(tabName) {
  document.querySelectorAll(".ai-tab").forEach((btn) => {
    const isActive = btn.dataset.tab === tabName;
    btn.classList.toggle("active", isActive);
    btn.setAttribute("aria-selected", String(isActive));
  });
  document.querySelectorAll(".ai-panel").forEach((panel) => {
    panel.classList.toggle("active", panel.id === `panel-${tabName}`);
  });
}

function appendChatMessage(role, content, metaLabel) {
  const container = document.getElementById("chat-messages");
  const bubble = document.createElement("div");
  bubble.className = `chat-bubble ${role}`;
  bubble.innerHTML = `
    <div class="bubble-meta">${escapeHtml(metaLabel || (role === "user" ? "You" : "AI Assistant"))}</div>
    <div class="bubble-body">${role === "user" ? escapeHtml(content) : renderMarkdownSafe(content)}</div>
  `;
  container.appendChild(bubble);
  container.scrollTop = container.scrollHeight;
  return bubble;
}

async function sendChatMessage(text) {
  const trimmed = text.trim();
  if (!trimmed) return;

  const input = document.getElementById("chat-input");
  const sendBtn = document.getElementById("chat-send");
  input.value = "";
  sendBtn.disabled = true;

  appendChatMessage("user", trimmed, "You");
  const thinkingBubble = appendChatMessage("assistant", "Thinking…", "AI Assistant");

  try {
    const res = await fetch("/api/ai/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: trimmed, history: chatHistory })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Request failed");

    chatHistory.push({ role: "user", content: trimmed });
    chatHistory.push({ role: "assistant", content: data.reply });
    if (chatHistory.length > 10) chatHistory.splice(0, chatHistory.length - 10);

    thinkingBubble.querySelector(".bubble-meta").textContent = data.provider || "AI Assistant";
    thinkingBubble.querySelector(".bubble-body").innerHTML = renderMarkdownSafe(data.reply);
    updateAIStatus(data);
  } catch (err) {
    thinkingBubble.querySelector(".bubble-body").innerHTML =
      `<p style="color: var(--danger);">${escapeHtml(err.message)}</p>`;
  } finally {
    sendBtn.disabled = false;
    input.focus();
  }
}

async function runJobMatch() {
  const jd = document.getElementById("jd-input").value.trim();
  const errEl = document.getElementById("match-error");
  const btn = document.getElementById("analyze-jd-btn");
  const resultEl = document.getElementById("match-result");

  errEl.textContent = "";
  if (jd.length < 20) {
    errEl.textContent = "Please paste a job description (at least 20 characters).";
    return;
  }

  btn.disabled = true;
  btn.textContent = "Analyzing…";
  resultEl.innerHTML = `<div class="empty-state"><p class="strong">Evaluating role fit…</p></div>`;

  try {
    const res = await fetch("/api/ai/match", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jobDescription: jd })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Analysis failed");

    updateAIStatus(data);

    const matchedHtml = data.matchedSkills.length
      ? data.matchedSkills.map((s) => `<span class="tag tag-match">${escapeHtml(s)}</span>`).join("")
      : `<span class="small muted">No direct keyword matches listed.</span>`;

    const gapHtml = data.gapAreas.length
      ? data.gapAreas.map((g) => `<span class="tag tag-gap">${escapeHtml(g)}</span>`).join("")
      : `<span class="small muted">No major missing skills flagged.</span>`;

    const recsHtml = data.recommendations.length
      ? `<ul>${data.recommendations.map((r) => `<li>${escapeHtml(r)}</li>`).join("")}</ul>`
      : "";

    resultEl.innerHTML = `
      <div class="match-top">
        <div class="score-ring" style="--pct: ${Number(data.score) || 0};">
          <span>${Number(data.score) || 0}%</span>
        </div>
        <div>
          <span class="badge-accent">${escapeHtml(data.fitLabel)}</span>
          <p class="small muted" style="margin: 0.35rem 0 0;">Powered by ${escapeHtml(data.provider)}</p>
        </div>
      </div>
      <p style="margin: 0 0 0.7rem; font-size: 0.92rem;">${escapeHtml(data.summary)}</p>
      <div class="result-block">
        <h4>Matched Skills</h4>
        <div class="chip-group">${matchedHtml}</div>
      </div>
      <div class="result-block">
        <h4>Potential Gaps / Topics to Discuss</h4>
        <div class="chip-group">${gapHtml}</div>
      </div>
      ${recsHtml ? `<div class="result-block"><h4>Suggested Interview Talking Points</h4>${recsHtml}</div>` : ""}
    `;
  } catch (err) {
    errEl.textContent = err.message;
    resultEl.innerHTML = `<div class="empty-state"><p class="muted small">Try again after checking your input or API key.</p></div>`;
  } finally {
    btn.disabled = false;
    btn.textContent = "Analyze Resume Match";
  }
}

async function runEmailDraft(e) {
  e.preventDefault();
  const company = document.getElementById("email-company").value.trim();
  const role = document.getElementById("email-role").value.trim();
  const tone = document.getElementById("email-tone").value;
  const errEl = document.getElementById("email-error");
  const btn = document.getElementById("draft-email-btn");
  const resultEl = document.getElementById("email-result");

  errEl.textContent = "";
  if (!company || !role) {
    errEl.textContent = "Please enter both company name and role title.";
    return;
  }

  btn.disabled = true;
  btn.textContent = "Generating…";

  try {
    const res = await fetch("/api/ai/draft-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ company, role, tone })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed to generate email");

    updateAIStatus(data);

    const mailtoUrl = `mailto:${encodeURIComponent(profileEmail)}?subject=${encodeURIComponent(data.subject)}&body=${encodeURIComponent(data.body)}`;

    resultEl.innerHTML = `
      <div class="email-preview-box">
        <div class="small muted">Generated via ${escapeHtml(data.provider)}</div>
        <div>
          <div class="small muted" style="margin-bottom: 0.2rem;">Subject</div>
          <div class="email-subject">${escapeHtml(data.subject)}</div>
        </div>
        <div>
          <div class="small muted" style="margin-bottom: 0.2rem;">Body</div>
          <div class="email-body">${escapeHtml(data.body)}</div>
        </div>
        <div class="email-actions">
          <button type="button" class="btn btn-secondary btn-sm" id="copy-email-btn">Copy Email</button>
          <a href="${mailtoUrl}" class="btn btn-primary btn-sm">Open in Mail App</a>
        </div>
      </div>
    `;

    document.getElementById("copy-email-btn").addEventListener("click", async (ev) => {
      const fullText = `Subject: ${data.subject}\n\n${data.body}`;
      try {
        await navigator.clipboard.writeText(fullText);
        ev.currentTarget.textContent = "Copied!";
        setTimeout(() => {
          ev.currentTarget.textContent = "Copy Email";
        }, 1800);
      } catch {
        ev.currentTarget.textContent = "Copy manually";
      }
    });
  } catch (err) {
    errEl.textContent = err.message;
  } finally {
    btn.disabled = false;
    btn.textContent = "Generate Outreach Email";
  }
}

async function submitContactForm(e) {
  e.preventDefault();
  const statusEl = document.getElementById("contact-status");
  const btn = document.getElementById("contact-submit");
  const name = document.getElementById("contact-name").value.trim();
  const email = document.getElementById("contact-email").value.trim();
  const message = document.getElementById("contact-message").value.trim();

  statusEl.innerHTML = "";
  btn.disabled = true;
  const originalLabel = btn.innerHTML;
  btn.textContent = "Sending…";

  try {
    // When Web3Forms is configured, submit directly from the browser (Web3Forms blocks server-side Node fetch via WAF)
    if (emailConfig.method === "web3forms" && emailConfig.web3formsKey) {
      const savePromise = fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, message, skipEmail: true })
      }).catch(() => null);

      const web3Res = await fetch("https://api.web3forms.com/submit", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json"
        },
        body: JSON.stringify({
          access_key: emailConfig.web3formsKey,
          subject: `New Portfolio Message from ${name}`,
          from_name: name,
          email,
          message: `${message}\n\n---\nFrom: ${name} (${email})`,
          replyto: email
        })
      });

      const web3Data = await web3Res.json().catch(() => ({}));
      await savePromise;

      if (!web3Res.ok || !web3Data.success) {
        throw new Error(web3Data.message || "Email delivery failed via Web3Forms.");
      }

      statusEl.innerHTML = `
        <div class="feedback-box ok">
          <strong>✓ Email Sent Automatically</strong><br>
          Your message has been delivered to ${escapeHtml(emailConfig.recipient)}.
        </div>`;
      e.target.reset();
      return;
    }

    // Fallback: server-side SMTP (or local save if not configured)
    const res = await fetch("/api/contact", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, message })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Could not send message.");

    if (data.emailSent) {
      statusEl.innerHTML = `
        <div class="feedback-box ok">
          <strong>✓ Email Sent Automatically</strong><br>
          ${escapeHtml(data.message)}
        </div>`;
      e.target.reset();
    } else {
      statusEl.innerHTML = `
        <div class="feedback-box warn">
          <strong>⚠ Message Saved — Email Not Sent Yet</strong><br>
          ${escapeHtml(data.message)}
        </div>`;
    }
  } catch (err) {
    statusEl.innerHTML = `
      <div class="feedback-box err">
        ${escapeHtml(err.message)}
      </div>`;
  } finally {
    btn.disabled = false;
    btn.innerHTML = originalLabel;
  }
}

function initTheme() {
  const saved = localStorage.getItem("portfolio-theme");
  const theme = saved === "light" || saved === "dark" ? saved : "dark";
  document.documentElement.setAttribute("data-theme", theme);

  document.getElementById("theme-toggle").addEventListener("click", () => {
    const current = document.documentElement.getAttribute("data-theme");
    const next = current === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem("portfolio-theme", next);
  });
}

async function init() {
  document.getElementById("year").textContent = new Date().getFullYear();
  initTheme();
  initScrollUI();
  bindSpotlightCards();
  observeReveals();
  startRoleTypewriter();

  // Mobile nav
  const mobileBtn = document.getElementById("mobile-menu-btn");
  const navLinks = document.querySelector(".nav-links");
  mobileBtn.addEventListener("click", () => {
    const open = navLinks.classList.toggle("open");
    mobileBtn.setAttribute("aria-expanded", String(open));
  });
  navLinks.querySelectorAll("a").forEach((a) =>
    a.addEventListener("click", () => {
      navLinks.classList.remove("open");
      mobileBtn.setAttribute("aria-expanded", "false");
    })
  );

  // Tabs & deep links
  document.querySelectorAll(".ai-tab").forEach((btn) => {
    btn.addEventListener("click", () => activateTab(btn.dataset.tab));
  });
  document.querySelectorAll("[data-open-tab]").forEach((link) => {
    link.addEventListener("click", () => activateTab(link.dataset.openTab));
  });

  // Chat events
  document.getElementById("chat-form").addEventListener("submit", (e) => {
    e.preventDefault();
    sendChatMessage(document.getElementById("chat-input").value);
  });
  document.getElementById("chat-clear").addEventListener("click", () => {
    chatHistory.length = 0;
    const container = document.getElementById("chat-messages");
    container.innerHTML = "";
    appendChatMessage(
      "assistant",
      "Conversation reset! Ask me anything about Aditya's .NET skills, experience, Dealer Client Management System project, education, or contact info.",
      "AI Assistant"
    );
  });
  document.querySelectorAll("[data-prompt]").forEach((chip) => {
    chip.addEventListener("click", () => sendChatMessage(chip.dataset.prompt));
  });

  // Match events
  document.querySelectorAll("[data-sample]").forEach((chip) => {
    chip.addEventListener("click", () => {
      document.getElementById("jd-input").value = SAMPLE_JDS[chip.dataset.sample] || "";
    });
  });
  document.getElementById("analyze-jd-btn").addEventListener("click", runJobMatch);

  // Email & contact events
  document.getElementById("email-form").addEventListener("submit", runEmailDraft);
  document.getElementById("contact-form").addEventListener("submit", submitContactForm);

  // Load profile from Node.js backend
  try {
    const res = await fetch("/api/profile");
    if (!res.ok) throw new Error("Failed to load profile");
    const data = await res.json();
    renderProfile(data.profile);
    updateAIStatus(data.ai);
    updateEmailStatus(data.email);
  } catch (err) {
    console.error("Profile fetch error:", err);
  }
}

document.addEventListener("DOMContentLoaded", init);
