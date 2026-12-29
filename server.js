require("dotenv").config();

const express = require("express");
const path = require("path");
const fs = require("fs");
const { resume } = require("./data/resume");
const {
  getAIStatus,
  chatWithAI,
  matchJobDescription,
  draftRecruiterEmail
} = require("./services/aiService");
const { getEmailStatus, sendContactEmail } = require("./services/emailService");

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const MESSAGES_FILE = path.join(__dirname, "data", "messages.json");

app.disable("x-powered-by");

// Basic security headers
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  next();
});

app.use(express.json({ limit: "64kb" }));

// Lightweight in-memory rate limiter
function createRateLimit(maxRequests, windowMs, errorMessage) {
  const bucket = new Map();
  return function rateLimit(req, res, next) {
    const now = Date.now();
    const key = req.ip || "local";
    const record = bucket.get(key) || { count: 0, resetAt: now + windowMs };

    if (now > record.resetAt) {
      record.count = 0;
      record.resetAt = now + windowMs;
    }

    record.count += 1;
    bucket.set(key, record);

    if (record.count > maxRequests) {
      return res.status(429).json({ error: errorMessage });
    }
    next();
  };
}

const aiRateLimit = createRateLimit(
  30,
  60 * 1000,
  "Too many AI requests. Please wait a minute and try again."
);
const contactRateLimit = createRateLimit(
  10,
  60 * 1000,
  "Too many messages sent. Please wait a minute before sending another."
);

// Serve static frontend
app.use(express.static(path.join(__dirname, "public")));

app.get("/api/health", (req, res) => {
  res.json({
    ok: true,
    service: "aditya-chavan-ai-portfolio",
    ai: getAIStatus(),
    email: getEmailStatus(),
    timestamp: new Date().toISOString()
  });
});

app.get("/api/profile", (req, res) => {
  res.json({
    profile: resume,
    ai: getAIStatus(),
    email: getEmailStatus()
  });
});

app.get("/api/resume/download", (req, res) => {
  const resumePath = path.join(__dirname, "public", "Aditya_Rajesh_Chavan_Resume.pdf");
  if (!fs.existsSync(resumePath)) {
    return res.status(404).json({ error: "Resume file not found." });
  }
  res.download(resumePath, "Aditya_Rajesh_Chavan_Resume.pdf");
});

app.post("/api/ai/chat", aiRateLimit, async (req, res) => {
  try {
    const message = typeof req.body?.message === "string" ? req.body.message.trim() : "";
    const history = Array.isArray(req.body?.history) ? req.body.history : [];

    if (!message) {
      return res.status(400).json({ error: "Please enter a question." });
    }
    if (message.length > 1000) {
      return res.status(400).json({ error: "Message is too long (max 1000 characters)." });
    }

    const result = await chatWithAI(message, history);
    res.json(result);
  } catch (err) {
    console.error("[/api/ai/chat] Error:", err.message);
    res.status(502).json({
      error: "The AI provider failed to respond. Check your API key in .env or try again."
    });
  }
});

app.post("/api/ai/match", aiRateLimit, async (req, res) => {
  try {
    const jobDescription =
      typeof req.body?.jobDescription === "string" ? req.body.jobDescription.trim() : "";

    if (jobDescription.length < 20) {
      return res.status(400).json({
        error: "Please paste a job description (at least 20 characters)."
      });
    }
    if (jobDescription.length > 6000) {
      return res.status(400).json({
        error: "Job description is too long (max 6000 characters)."
      });
    }

    const result = await matchJobDescription(jobDescription);
    res.json(result);
  } catch (err) {
    console.error("[/api/ai/match] Error:", err.message);
    res.status(502).json({
      error: "Unable to analyze the job description right now. Please try again."
    });
  }
});

app.post("/api/ai/draft-email", aiRateLimit, async (req, res) => {
  try {
    const company = typeof req.body?.company === "string" ? req.body.company.trim() : "";
    const role = typeof req.body?.role === "string" ? req.body.role.trim() : "";
    const tone = typeof req.body?.tone === "string" ? req.body.tone.trim() : "professional";

    if (!company || !role) {
      return res.status(400).json({
        error: "Please provide both a company name and a role title."
      });
    }
    if (company.length > 100 || role.length > 120) {
      return res.status(400).json({
        error: "Company name or role title is too long."
      });
    }

    const result = await draftRecruiterEmail({ company, role, tone });
    res.json(result);
  } catch (err) {
    console.error("[/api/ai/draft-email] Error:", err.message);
    res.status(502).json({
      error: "Unable to generate the outreach email right now. Please try again."
    });
  }
});

app.post("/api/contact", contactRateLimit, async (req, res) => {
  const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
  const email = typeof req.body?.email === "string" ? req.body.email.trim() : "";
  const message = typeof req.body?.message === "string" ? req.body.message.trim() : "";

  if (!name || !email || !message) {
    return res.status(400).json({ error: "Name, email, and message are required." });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: "Please enter a valid email address." });
  }
  if (name.length > 100 || email.length > 160 || message.length > 2000) {
    return res.status(400).json({ error: "One or more fields exceed the allowed length." });
  }

  const entry = {
    id: Date.now().toString(36),
    name,
    email,
    message,
    createdAt: new Date().toISOString(),
    emailSent: false
  };

  const skipEmail = Boolean(req.body?.skipEmail);

  let emailResult = { sent: false, reason: skipEmail ? "client_handled" : "not_configured" };
  if (!skipEmail) {
    try {
      emailResult = await sendContactEmail(entry);
      entry.emailSent = Boolean(emailResult.sent);
    } catch (mailErr) {
      console.error("[/api/contact] Email delivery failed:", mailErr.message);
      emailResult = { sent: false, reason: "send_failed" };
    }
  }

  try {
    let existing = [];
    if (fs.existsSync(MESSAGES_FILE)) {
      const raw = fs.readFileSync(MESSAGES_FILE, "utf8");
      existing = JSON.parse(raw);
      if (!Array.isArray(existing)) existing = [];
    }
    existing.unshift(entry);
    fs.writeFileSync(MESSAGES_FILE, JSON.stringify(existing.slice(0, 100), null, 2), "utf8");
  } catch (err) {
    console.error("[/api/contact] Failed to persist message:", err.message);
    if (!emailResult.sent) {
      return res.status(500).json({ error: "Could not save or email your message right now." });
    }
  }

  if (emailResult.sent) {
    return res.status(201).json({
      ok: true,
      emailSent: true,
      emailStatus: "sent",
      message: `Message sent! Aditya received an email notification at ${emailResult.recipient}.`
    });
  }

  if (emailResult.reason === "send_failed") {
    return res.status(201).json({
      ok: true,
      emailSent: false,
      emailStatus: "failed",
      message: "Your message was saved, but automatic email delivery failed. Check your SMTP_PASS in .env and server logs."
    });
  }

  return res.status(201).json({
    ok: true,
    emailSent: false,
    emailStatus: "not_configured",
    message: "Your message was saved! Add WEB3FORMS_ACCESS_KEY (or SMTP_PASS) in .env to enable automatic email delivery."
  });
});

// Fallback for SPA navigation
app.get("*", (req, res) => {
  if (req.path.startsWith("/api/")) {
    return res.status(404).json({ error: "API route not found." });
  }
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.listen(PORT, () => {
  const ai = getAIStatus();
  const mail = getEmailStatus();
  console.log(`Portfolio server running at http://localhost:${PORT}`);
  console.log(`AI Engine: ${ai.provider} (${ai.mode === "live" ? ai.model : "demo fallback — set GEMINI_API_KEY in .env for live AI"})`);
  console.log(`Email Alerts: ${mail.configured ? `Enabled (${mail.method}) → ${mail.recipient}` : "Not configured (set WEB3FORMS_ACCESS_KEY or SMTP_PASS in .env)"}`);
});
