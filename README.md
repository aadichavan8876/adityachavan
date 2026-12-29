# Aditya Rajesh Chavan — Node.js AI Portfolio

A responsive portfolio website for **Aditya Rajesh Chavan (.NET Developer)** built with **Node.js**, **Express**, and integrated AI endpoints powered by **Google Gemini** (with optional **OpenAI** support and an automatic **Local Resume AI** fallback so every AI feature works right out of the box).

## Features

- **Verified Portfolio Sections**: Hero snapshot, technical skills, professional experience timeline (`CodeReach Software Pvt. Ltd.` and `Meera Associates`), featured project (`Dealer Client Management System`), education, certifications, coding profiles (`CodeChef` & `LeetCode`), and contact form.
- **AI Resume Chat (`POST /api/ai/chat`)**: Multi-turn portfolio assistant strictly grounded in Aditya's resume.
- **AI Job Fit Analyzer (`POST /api/ai/match`)**: Paste a job description to get a match score, fit label, matched skills, gap areas, and interview talking points.
- **AI Outreach Email Drafter (`POST /api/ai/draft-email`)**: Drafts tailored recruiter emails (`professional`, `friendly`, or `concise`) with one-click copy and `mailto:` launch.
- **Contact Form with Email Alerts (`POST /api/contact`)**: Validates and saves submissions locally in `data/messages.json` and sends formatted email notifications via **Nodemailer** (SMTP) to `NOTIFY_EMAIL` (default `aadichavan8876@gmail.com`). Includes an optional visitor auto-reply (`SEND_AUTO_REPLY=true`).
- **Upgraded Visual Polish**: Animated engineering grid & aurora backdrop, typewriter role subtitle, C# developer snapshot card, tech marquee, cursor spotlight cards, scroll-reveal animations, scroll progress bar, architecture flow diagram, and dark/light theme toggle.

## Project Structure

```text
e:\portfolio\
├── data/
│   └── resume.js          # Single source of truth for portfolio & AI context
├── public/
│   ├── index.html         # Main UI layout
│   ├── styles.css         # Responsive dark/light theme styling
│   └── app.js             # Frontend hydration & AI lab client logic
├── services/
│   └── aiService.js       # Gemini / OpenAI / Local fallback AI service
├── .env.example           # Environment template for AI API keys
├── package.json
└── server.js              # Express server & API routes
```

## Quick Start

1. Install dependencies (if not already installed):
   ```powershell
   npm.cmd install
   ```
   *(On PowerShell with restricted script execution, use `npm.cmd` instead of `npm`.)*

2. *(Optional — enable live LLM & email alerts)* Copy `.env.example` to `.env`:
   ```powershell
   Copy-Item .env.example .env
   ```
   - **AI**: Set `GEMINI_API_KEY` (default `gemini-3.5-flash-lite`) or `OPENAI_API_KEY`.
   - **Email alerts (Gmail)**: Enable 2-Step Verification on your Google account, create a 16-character App Password at [myaccount.google.com/apppasswords](https://myaccount.google.com/apppasswords), and paste it into `SMTP_PASS` inside `.env`.
   - Set `SEND_AUTO_REPLY=true` if you also want the sender to receive an automated confirmation email.

3. Start the server:
   ```powershell
   npm.cmd start
   ```
   Or with auto-reload during development:
   ```powershell
   npm.cmd run dev
   ```

4. Open `http://localhost:3000` in your browser.
