const nodemailer = require("nodemailer");
const { resume } = require("../data/resume");

function getEmailConfig() {
  const web3formsKey = (process.env.WEB3FORMS_ACCESS_KEY || "").trim();
  const host = (process.env.SMTP_HOST || "").trim();
  const port = Number(process.env.SMTP_PORT) || 587;
  const secure =
    String(process.env.SMTP_SECURE || "").toLowerCase() === "true" || port === 465;
  const user = (process.env.SMTP_USER || "").trim();
  const pass = (process.env.SMTP_PASS || "").replace(/\s+/g, "").trim();
  const notifyTo = (process.env.NOTIFY_EMAIL || resume.email).trim();
  const fromEmail = (process.env.SMTP_FROM || user || notifyTo).trim();
  const sendAutoReply = String(process.env.SEND_AUTO_REPLY || "false").toLowerCase() === "true";

  const smtpConfigured = Boolean(host && user && pass && notifyTo);
  const web3formsConfigured = Boolean(web3formsKey);
  const configured = smtpConfigured || web3formsConfigured;
  const method = web3formsConfigured ? "web3forms" : smtpConfigured ? "smtp" : "none";

  return {
    configured,
    method,
    web3formsKey,
    host,
    port,
    secure,
    user,
    pass,
    notifyTo,
    fromEmail,
    sendAutoReply
  };
}

function getEmailStatus() {
  const cfg = getEmailConfig();
  return {
    configured: cfg.configured,
    method: cfg.method,
    recipient: cfg.notifyTo,
    // Web3Forms access keys are designed as public client-side form keys so the
    // browser submits directly to api.web3forms.com without server-side WAF blocks.
    web3formsKey: cfg.method === "web3forms" ? cfg.web3formsKey : null
  };
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

let cachedTransport = null;
let cachedTransportKey = "";

function getTransporter(cfg) {
  const key = `${cfg.host}|${cfg.port}|${cfg.secure}|${cfg.user}|${cfg.pass}`;
  if (cachedTransport && cachedTransportKey === key) {
    return cachedTransport;
  }
  cachedTransport = nodemailer.createTransport({
    host: cfg.host,
    port: cfg.port,
    secure: cfg.secure,
    auth: {
      user: cfg.user,
      pass: cfg.pass
    }
  });
  cachedTransportKey = key;
  return cachedTransport;
}

async function sendContactEmail({ id, name, email, message, createdAt }) {
  const cfg = getEmailConfig();
  if (!cfg.configured) {
    return {
      sent: false,
      reason: "not_configured"
    };
  }

  // Option 1: Web3Forms (no Gmail App Password needed)
  if (cfg.method === "web3forms") {
    const res = await fetch("https://api.web3forms.com/submit", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json"
      },
      body: JSON.stringify({
        access_key: cfg.web3formsKey,
        subject: `New Portfolio Message from ${name}`,
        from_name: name,
        email,
        message: `${message}\n\n---\nFrom: ${name} (${email})\nRef #${id}`,
        replyto: email
      }),
      signal: AbortSignal.timeout(15000)
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      throw new Error(data.message || `Web3Forms error (${res.status})`);
    }
    return {
      sent: true,
      method: "web3forms",
      recipient: cfg.notifyTo
    };
  }

  // Option 2: Nodemailer SMTP

  const transporter = getTransporter(cfg);
  const formattedTime = new Date(createdAt).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    timeStyle: "short"
  });

  const safeName = escapeHtml(name);
  const safeEmail = escapeHtml(email);
  const safeMessage = escapeHtml(message).replace(/\r?\n/g, "<br>");

  const subject = `New Portfolio Message from ${name}`;
  const text = [
    `You received a new message from your portfolio website.`,
    ``,
    `Name: ${name}`,
    `Email: ${email}`,
    `Received: ${formattedTime} IST`,
    `Reference ID: ${id}`,
    ``,
    `Message:`,
    message,
    ``,
    `---`,
    `Reply directly to this email to respond to ${name}.`
  ].join("\n");

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; background: #0f172a; color: #e2e8f0; border-radius: 14px; overflow: hidden; border: 1px solid #1e293b;">
      <div style="background: linear-gradient(135deg, #0284c7, #6366f1); padding: 22px 26px;">
        <h2 style="margin: 0; color: #ffffff; font-size: 20px;">New Portfolio Message</h2>
        <p style="margin: 6px 0 0; color: rgba(255,255,255,0.88); font-size: 13px;">${escapeHtml(formattedTime)} IST &middot; Ref #${escapeHtml(id)}</p>
      </div>
      <div style="padding: 24px 26px;">
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 18px; font-size: 14px;">
          <tr>
            <td style="padding: 6px 0; color: #94a3b8; width: 90px;">From</td>
            <td style="padding: 6px 0; color: #f8fafc; font-weight: 600;">${safeName}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #94a3b8;">Email</td>
            <td style="padding: 6px 0;"><a href="mailto:${safeEmail}" style="color: #38bdf8; text-decoration: none;">${safeEmail}</a></td>
          </tr>
        </table>
        <div style="background: #1e293b; border: 1px solid #334155; border-left: 3px solid #38bdf8; border-radius: 8px; padding: 16px; font-size: 14px; line-height: 1.6; color: #f1f5f9;">
          ${safeMessage}
        </div>
        <p style="margin: 18px 0 0; font-size: 12px; color: #94a3b8;">
          Hit <strong>Reply</strong> in your mail client to respond directly to ${safeName}.
        </p>
      </div>
    </div>
  `;

  await transporter.sendMail({
    from: `"Portfolio Contact" <${cfg.fromEmail}>`,
    to: cfg.notifyTo,
    replyTo: `"${name.replace(/["\r\n]/g, "")}" <${email}>`,
    subject,
    text,
    html
  });

  if (cfg.sendAutoReply) {
    try {
      await transporter.sendMail({
        from: `"${resume.name}" <${cfg.fromEmail}>`,
        to: email,
        subject: `Thanks for reaching out, ${name}!`,
        text:
          `Hi ${name},\n\n` +
          `Thank you for contacting me through my portfolio website. I've received your message and will get back to you soon.\n\n` +
          `Your message:\n"${message}"\n\n` +
          `Best regards,\n${resume.name}\n${resume.role} | ${resume.location}`,
        html: `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; color: #0f172a; line-height: 1.6;">
            <p>Hi <strong>${safeName}</strong>,</p>
            <p>Thank you for reaching out through my portfolio website! I have received your message and will respond as soon as possible.</p>
            <blockquote style="margin: 16px 0; padding: 12px 16px; background: #f1f5f9; border-left: 3px solid #0284c7; border-radius: 6px; color: #334155;">
              ${safeMessage}
            </blockquote>
            <p>Best regards,<br><strong>${escapeHtml(resume.name)}</strong><br>${escapeHtml(resume.role)} &middot; ${escapeHtml(resume.location)}</p>
          </div>
        `
      });
    } catch (autoErr) {
      console.error("[emailService] Auto-reply failed:", autoErr.message);
    }
  }

  return {
    sent: true,
    recipient: cfg.notifyTo
  };
}

module.exports = {
  getEmailStatus,
  sendContactEmail
};
