const { resume, getResumeContextText } = require("../data/resume");

const RESUME_CONTEXT = getResumeContextText();

const SYSTEM_PROMPT = `You are the AI Portfolio Assistant for Aditya Rajesh Chavan, a .NET Developer based in Pune, Maharashtra.
Your job is to help recruiters, hiring managers, and visitors learn about Aditya accurately and concisely.

Rules:
- Answer ONLY using the verified resume facts below. Never invent employers, dates, years, URLs, degrees, metrics, technologies, or projects not listed.
- If asked something not covered in the resume (e.g., salary expectations, notice period, availability, relocate status), politely say it is not listed on the resume and suggest contacting Aditya at ${resume.email} or ${resume.phone}.
- Keep responses well-structured, concise, and friendly (2-6 short lines or clean bullet points).

VERIFIED RESUME:
${RESUME_CONTEXT}`;

function getAIStatus() {
  if (process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim()) {
    return {
      configured: true,
      mode: "live",
      provider: "Google Gemini",
      model: (process.env.GEMINI_MODEL || "gemini-3.5-flash-lite").trim()
    };
  }
  if (process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY.trim()) {
    return {
      configured: true,
      mode: "live",
      provider: "OpenAI",
      model: (process.env.OPENAI_MODEL || "gpt-4o-mini").trim()
    };
  }
  return {
    configured: false,
    mode: "local",
    provider: "Local Resume AI",
    model: "Built-in Grounded Fallback"
  };
}

async function callGemini(contents, systemInstruction, { json = false, maxTokens = 700, temperature = 0.4 } = {}) {
  const apiKey = process.env.GEMINI_API_KEY.trim();
  const model = (process.env.GEMINI_MODEL || "gemini-3.5-flash-lite").trim();
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const body = {
    system_instruction: { parts: [{ text: systemInstruction }] },
    contents,
    generationConfig: {
      temperature,
      maxOutputTokens: maxTokens
    }
  };
  if (json) {
    body.generationConfig.responseMimeType = "application/json";
  }

  let res;
  for (let attempt = 0; attempt < 2; attempt++) {
    res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(25000)
    });
    if (res.status !== 503 || attempt === 1) break;
    await new Promise((r) => setTimeout(r, 900));
  }

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Gemini API error (${res.status}): ${errText.slice(0, 200)}`);
  }

  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts
    ?.map((p) => p.text || "")
    .join("")
    .trim();

  if (!text) {
    throw new Error("Gemini API returned an empty response.");
  }
  return text;
}

async function callOpenAI(messages, { json = false, maxTokens = 700, temperature = 0.4 } = {}) {
  const apiKey = process.env.OPENAI_API_KEY.trim();
  const model = (process.env.OPENAI_MODEL || "gpt-4o-mini").trim();

  const body = {
    model,
    messages,
    temperature,
    max_tokens: maxTokens
  };
  if (json) {
    body.response_format = { type: "json_object" };
  }

  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(25000)
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`OpenAI API error (${res.status}): ${errText.slice(0, 200)}`);
  }

  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content?.trim();
  if (!text) {
    throw new Error("OpenAI API returned an empty response.");
  }
  return text;
}

function formatProjectDetail(project) {
  const header = project.url
    ? `**${project.title}** (${project.duration}) — ${project.url}`
    : `**${project.title}** (${project.duration})`;
  const tagsLine = Array.isArray(project.tags) && project.tags.length
    ? `- **Tech / Focus:** ${project.tags.join(", ")}`
    : "";
  const bullets = project.points.map((pt) => `- ${pt}`).join("\n");
  return [
    header,
    project.overview,
    tagsLine,
    bullets,
    `**Outcome:** ${project.outcome}`
  ].filter(Boolean).join("\n");
}

function localChatFallback(message) {
  const q = message.toLowerCase();
  const [dealerProject, meeraProject] = resume.projects;

  if (/\b(hello|hi|hey|good morning|good afternoon|good evening|who are you)\b/.test(q)) {
    return (
      `Hi! I'm the AI assistant for **${resume.name}**, a **${resume.role}** based in ${resume.location}.\n\n` +
      `You can ask me about his skills (C#, ASP.NET Core, SQL Server), experience at CodeReach Software and Meera Associates, his Dealer Client Management System project, education, certifications, or contact details.`
    );
  }

  if (/(dealer|sales|order|purchase|crm|main project|first project)/.test(q)) {
    return formatProjectDetail(dealerProject);
  }

  if (/(meeraassociates|pre-ipo|unlisted|web platform|live site|live website|live project|second project)/.test(q) || (/meera/.test(q) && /(project|website|site|platform|url|link)/.test(q))) {
    return formatProjectDetail(meeraProject);
  }

  if (/(contact|email|phone|call|linkedin|github|reach|hire|location|pune|where)/.test(q)) {
    return (
      `You can reach **${resume.name}** directly:\n` +
      `- **Email:** ${resume.email}\n` +
      `- **Phone:** ${resume.phone}\n` +
      `- **Location:** ${resume.location}\n` +
      `- **LinkedIn:** linkedin.com/in/${resume.linkedin.handle}\n` +
      `- **GitHub:** github.com/${resume.github.handle}`
    );
  }

  if (/(project|projects|portfolio|built)/.test(q)) {
    return (
      `Here are Aditya's featured projects:\n\n` +
      `1. ${formatProjectDetail(dealerProject)}\n\n` +
      `2. ${formatProjectDetail(meeraProject)}`
    );
  }

  if (/(skill|tech|stack|language|framework|database|orm|tool|c#|asp|sql|python|entity|linq|ado|microservice|rest|bootstrap|js|javascript)/.test(q)) {
    const lines = resume.skills.map((s) => `- **${s.category}:** ${s.items.join(", ")}`);
    return `Here is Aditya's technical skill set from his resume:\n${lines.join("\n")}`;
  }

  if (/(experience|work|intern|job|company|codereach|meera|trainee|career|history)/.test(q)) {
    return (
      `Aditya has **12 months of hands-on experience** across two 6-month roles:\n\n` +
      `1. **${resume.experience[0].role} — ${resume.experience[0].company} (${resume.experience[0].duration})**\n` +
      `   - Assisted in developing web applications using C# and ASP.NET.\n` +
      `   - Worked with Microsoft SQL Server for database operations.\n` +
      `   - Developed and maintained modules, debugged issues, and collaborated with senior developers.\n\n` +
      `2. **${resume.experience[1].role} — ${resume.experience[1].company} (${resume.experience[1].duration})**\n` +
      `   - Developed dealer and client management functionalities with database-driven CRUD operations.\n` +
      `   - Integrated frontend interfaces with backend functionality and built search/filtering features.`
    );
  }

  if (/(education|degree|college|msc|m\.sc|bsc|b\.sc|hsc|ssc|score|percentage|study|academic)/.test(q)) {
    const lines = resume.education.map((e) => `- **${e.degree}:** ${e.status}`);
    return `Aditya's educational background:\n${lines.join("\n")}`;
  }

  if (/(certif|course|credential)/.test(q)) {
    const lines = resume.certifications.map((c) => `- ${c}`);
    return `Aditya's certifications:\n${lines.join("\n")}`;
  }

  if (/(codechef|leetcode|dsa|algorithm|competitive|coding profile)/.test(q)) {
    return (
      `Aditya's coding profiles:\n` +
      `- **CodeChef:** Solved coding problems using .NET.\n` +
      `- **LeetCode:** Actively practicing Data Structures and Algorithms (DSA).`
    );
  }

  if (/(salary|ctc|package|notice|relocate|availability|available|remote|visa|expected)/.test(q)) {
    return (
      `That detail isn't listed in Aditya's resume. Please reach out directly at **${resume.email}** or **${resume.phone}** to discuss availability, role preferences, and compensation.`
    );
  }

  if (/(summary|about|overview|introduce|intro|why hire|strength|fit)/.test(q)) {
    return (
      `${resume.summary}\n\n` +
      `**Key strengths:** C# / ASP.NET Core backend modules, Microsoft SQL Server database design, CRUD & RESTful API fundamentals, two 6-month industry roles (CodeReach Software & Meera Associates), and ongoing DSA practice on LeetCode.`
    );
  }

  return (
    `Based on Aditya's resume, he is a **${resume.role}** from ${resume.location} with hands-on experience in **C#, ASP.NET Core, ASP.NET MVC, Microsoft SQL Server, Entity Framework Core, ADO.NET, LINQ, and RESTful APIs**.\n\n` +
    `Try asking about:\n` +
    `- His **experience** at CodeReach Software & Meera Associates\n` +
    `- The **Dealer Client Management System** project\n` +
    `- **Technical skills**, **education**, **certifications**, or **contact details**`
  );
}

const KNOWN_SKILLS = [
  { label: "C#", patterns: [/(?:^|[\s,;/(\[])c#(?=$|[\s,;.)/\]])/i, /\bcsharp\b/i] },
  { label: "ASP.NET Core", patterns: [/asp\.net\s*core/i] },
  { label: "ASP.NET MVC", patterns: [/asp\.net\s*mvc/i] },
  { label: "ASP.NET", patterns: [/asp\.net(?!\s*(?:core|mvc))/i, /(?:^|[\s,;/(\[])\.net(?=$|[\s,;.)/\]])/i, /\bdotnet\b/i] },
  { label: "RESTful APIs", patterns: [/rest\b/i, /restful/i, /\bapi(s)?\b/i] },
  { label: "Microservices", patterns: [/microservice/i] },
  { label: "Microsoft SQL Server", patterns: [/sql\s*server/i, /mssql/i] },
  { label: "SQL", patterns: [/\bsql\b(?!\s*server)/i] },
  { label: "Database Design", patterns: [/database\s*design/i, /\bdbms\b/i, /schema/i] },
  { label: "Entity Framework Core", patterns: [/entity\s*framework/i, /\bef\s*core\b/i] },
  { label: "ADO.NET", patterns: [/ado\.net/i] },
  { label: "LINQ", patterns: [/\blinq\b/i] },
  { label: "CRUD Operations", patterns: [/\bcrud\b/i] },
  { label: "HTML5", patterns: [/\bhtml5?\b/i] },
  { label: "CSS3", patterns: [/\bcss3?\b/i] },
  { label: "JavaScript", patterns: [/\bjavascript\b/i, /\bjs\b/i] },
  { label: "Bootstrap", patterns: [/bootstrap/i] },
  { label: "Python", patterns: [/python/i] },
  { label: "C / C++", patterns: [/(?:^|[\s,;/(\[])c\+\+(?=$|[\s,;.)/\]])/i] },
  { label: "Git & GitHub", patterns: [/\bgit\b/i, /github/i] },
  { label: "Postman", patterns: [/postman/i] },
  { label: "Visual Studio", patterns: [/visual\s*studio/i] },
  { label: "OOP", patterns: [/\boop\b/i, /object[- ]oriented/i] },
  { label: "DSA", patterns: [/\bdsa\b/i, /data\s*structures/i, /algorithms/i] },
  { label: "Debugging & Testing", patterns: [/debug/i, /\btest(ing)?\b/i, /troubleshoot/i] },
  { label: "SDLC", patterns: [/\bsdlc\b/i, /software\s*development\s*lifecycle/i] }
];

const COMMON_GAPS = [
  { label: "React / Angular", patterns: [/\breact\b/i, /\bangular\b/i, /\bvue\b/i] },
  { label: "Docker / Kubernetes", patterns: [/docker/i, /kubernetes/i, /\bk8s\b/i] },
  { label: "Azure / AWS Cloud", patterns: [/\bazure\b/i, /\baws\b/i, /\bgcp\b/i, /\bcloud\b/i] },
  { label: "CI/CD Pipelines", patterns: [/ci\/cd/i, /devops/i, /jenkins/i, /github\s*actions/i] },
  { label: "TypeScript", patterns: [/typescript/i] },
  { label: "Redis / Caching", patterns: [/redis/i, /caching/i] },
  { label: "Unit Testing Frameworks (xUnit/NUnit)", patterns: [/xunit/i, /nunit/i, /mstest/i] },
  { label: "SignalR / GraphQL / gRPC", patterns: [/signalr/i, /graphql/i, /grpc/i] },
  { label: "PostgreSQL / MongoDB", patterns: [/postgres/i, /mongodb/i, /nosql/i] },
  { label: "Message Queues (RabbitMQ/Kafka)", patterns: [/rabbitmq/i, /kafka/i] }
];

function localMatchFallback(jobDescription) {
  const matched = KNOWN_SKILLS
    .filter((s) => s.patterns.some((p) => p.test(jobDescription)))
    .map((s) => s.label);

  const gaps = COMMON_GAPS
    .filter((g) => g.patterns.some((p) => p.test(jobDescription)))
    .map((g) => g.label);

  const totalChecked = matched.length + gaps.length;
  let score = 70;
  if (totalChecked > 0) {
    const ratio = matched.length / totalChecked;
    score = Math.round(45 + ratio * 50);
  }
  if (matched.length === 0 && gaps.length > 0) {
    score = Math.max(25, 50 - gaps.length * 6);
  }
  score = Math.max(20, Math.min(96, score));

  const fitLabel =
    score >= 80 ? "Strong Match" : score >= 62 ? "Good Match" : "Partial Match";

  const summary =
    matched.length > 0
      ? `Aditya aligns well with ${matched.length} core requirement${matched.length > 1 ? "s" : ""} found in this job description, backed by 12 months of hands-on .NET and SQL Server experience across CodeReach Software Pvt. Ltd. and Meera Associates.`
      : `This role mentions fewer exact .NET/SQL Server keywords, so Aditya's transferable foundations in OOP, DSA, DBMS, and backend CRUD development should be reviewed alongside the listed requirements.`;

  const recommendations = [
    matched.length
      ? `Ask Aditya to walk through the architecture and SQL Server schema of the Dealer Client Management System focusing on ${matched.slice(0, 3).join(", ")}.`
      : `Explore Aditya's core C#, SQL Server, and RESTful API projects to gauge ramp-up speed for this stack.`,
    gaps.length
      ? `Discuss familiarity and ramp-up plans for: ${gaps.slice(0, 3).join(", ")}, which are not explicitly listed on his resume.`
      : `Verify hands-on depth in debugging, unit testing, and SDLC collaboration from his internship at CodeReach Software.`
  ];

  return {
    score,
    fitLabel,
    summary,
    matchedSkills: matched.length ? matched : ["C#", "ASP.NET Core", "Microsoft SQL Server", "OOP & DSA"],
    gapAreas: gaps,
    recommendations
  };
}

function localDraftEmailFallback({ company, role, tone }) {
  const safeCompany = company || "your company";
  const safeRole = role || ".NET Developer";

  if (tone === "concise") {
    return {
      subject: `Opportunity: ${safeRole} at ${safeCompany}`,
      body:
        `Hi Aditya,\n\n` +
        `I came across your profile and hands-on .NET, ASP.NET Core, and SQL Server experience from CodeReach Software and Meera Associates. We're hiring for a ${safeRole} role at ${safeCompany} and your Dealer Client Management System project stood out.\n\n` +
        `Would you be open to a quick 15-minute chat this week?\n\n` +
        `Best regards,\n[Your Name]\n${safeCompany}`
    };
  }

  if (tone === "friendly") {
    return {
      subject: `Let's chat about the ${safeRole} role at ${safeCompany}!`,
      body:
        `Hi Aditya,\n\n` +
        `Hope you're doing well! I checked out your portfolio and really liked your work on the Dealer Client Management System and your hands-on background with C#, ASP.NET Core, and Microsoft SQL Server.\n\n` +
        `We're currently looking for a ${safeRole} to join our team at ${safeCompany}, and I think your mix of backend fundamentals and active DSA practice would be a great fit. Would you like to hop on a quick intro call sometime this week?\n\n` +
        `Looking forward to hearing from you!\n\n` +
        `Warm regards,\n[Your Name]\n${safeCompany}`
    };
  }

  return {
    subject: `Interview Opportunity — ${safeRole} at ${safeCompany}`,
    body:
      `Dear Aditya,\n\n` +
      `I recently reviewed your portfolio and resume highlighting your experience in C#, ASP.NET Core, ASP.NET MVC, Entity Framework Core, and Microsoft SQL Server. Your contributions at CodeReach Software Pvt. Ltd. and Meera Associates, as well as the Dealer Client Management System project, align closely with what our team is building.\n\n` +
      `We currently have an opening for a ${safeRole} at ${safeCompany} and would be pleased to discuss the opportunity with you. Could you please share your availability for a brief introductory conversation?\n\n` +
      `Best regards,\n[Your Name]\nHiring Team, ${safeCompany}`
  };
}

function parseJsonSafe(rawText) {
  try {
    return JSON.parse(rawText);
  } catch {
    const cleaned = rawText
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();
    return JSON.parse(cleaned);
  }
}

async function chatWithAI(message, history = []) {
  const status = getAIStatus();
  const cleanHistory = Array.isArray(history)
    ? history
        .filter((h) => h && (h.role === "user" || h.role === "assistant") && typeof h.content === "string")
        .slice(-8)
        .map((h) => ({ role: h.role, content: h.content.slice(0, 1000) }))
    : [];

  if (status.provider === "Google Gemini") {
    const contents = [
      ...cleanHistory.map((h) => ({
        role: h.role === "assistant" ? "model" : "user",
        parts: [{ text: h.content }]
      })),
      { role: "user", parts: [{ text: message }] }
    ];
    const reply = await callGemini(contents, SYSTEM_PROMPT, { maxTokens: 550, temperature: 0.4 });
    return { reply, ...status };
  }

  if (status.provider === "OpenAI") {
    const messages = [
      { role: "system", content: SYSTEM_PROMPT },
      ...cleanHistory,
      { role: "user", content: message }
    ];
    const reply = await callOpenAI(messages, { maxTokens: 550, temperature: 0.4 });
    return { reply, ...status };
  }

  return {
    reply: localChatFallback(message),
    ...status
  };
}

async function matchJobDescription(jobDescription) {
  const status = getAIStatus();
  const prompt = `Analyze how well Aditya Rajesh Chavan matches the following job description.
Return ONLY valid JSON with this exact schema:
{
  "score": number (0 to 100 integer),
  "fitLabel": "Strong Match" | "Good Match" | "Partial Match",
  "summary": string (2 concise sentences grounded strictly in Aditya's resume),
  "matchedSkills": string[] (up to 8 verified matching skills/concepts from the resume),
  "gapAreas": string[] (up to 5 job requirements NOT listed on the resume),
  "recommendations": string[] (2 practical interview talking points or questions)
}

JOB DESCRIPTION:
${jobDescription}`;

  if (status.provider === "Google Gemini") {
    const text = await callGemini(
      [{ role: "user", parts: [{ text: prompt }] }],
      SYSTEM_PROMPT,
      { json: true, maxTokens: 650, temperature: 0.2 }
    );
    const parsed = parseJsonSafe(text);
    return { ...normalizeMatch(parsed), ...status };
  }

  if (status.provider === "OpenAI") {
    const text = await callOpenAI(
      [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: prompt }
      ],
      { json: true, maxTokens: 650, temperature: 0.2 }
    );
    const parsed = parseJsonSafe(text);
    return { ...normalizeMatch(parsed), ...status };
  }

  return { ...localMatchFallback(jobDescription), ...status };
}

function normalizeMatch(raw) {
  const score = Math.max(0, Math.min(100, Math.round(Number(raw?.score) || 0)));
  const fitLabel =
    typeof raw?.fitLabel === "string" && raw.fitLabel.trim()
      ? raw.fitLabel.trim()
      : score >= 80
        ? "Strong Match"
        : score >= 62
          ? "Good Match"
          : "Partial Match";

  return {
    score,
    fitLabel,
    summary: typeof raw?.summary === "string" ? raw.summary.trim() : "",
    matchedSkills: Array.isArray(raw?.matchedSkills) ? raw.matchedSkills.slice(0, 8).map(String) : [],
    gapAreas: Array.isArray(raw?.gapAreas) ? raw.gapAreas.slice(0, 5).map(String) : [],
    recommendations: Array.isArray(raw?.recommendations) ? raw.recommendations.slice(0, 3).map(String) : []
  };
}

async function draftRecruiterEmail({ company, role, tone }) {
  const status = getAIStatus();
  const safeTone = ["professional", "friendly", "concise"].includes(tone) ? tone : "professional";
  const prompt = `Draft a short outreach email from a recruiter/hiring manager to Aditya Rajesh Chavan about a "${role}" opportunity at "${company}".
Tone: ${safeTone}.
Reference only verified facts from his resume (e.g., C#, ASP.NET Core, SQL Server, CodeReach Software Pvt. Ltd., Meera Associates, Dealer Client Management System).
Return ONLY valid JSON with this exact schema:
{
  "subject": string,
  "body": string
}`;

  if (status.provider === "Google Gemini") {
    const text = await callGemini(
      [{ role: "user", parts: [{ text: prompt }] }],
      SYSTEM_PROMPT,
      { json: true, maxTokens: 450, temperature: 0.5 }
    );
    const parsed = parseJsonSafe(text);
    return {
      subject: String(parsed?.subject || `Opportunity: ${role} at ${company}`),
      body: String(parsed?.body || ""),
      ...status
    };
  }

  if (status.provider === "OpenAI") {
    const text = await callOpenAI(
      [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: prompt }
      ],
      { json: true, maxTokens: 450, temperature: 0.5 }
    );
    const parsed = parseJsonSafe(text);
    return {
      subject: String(parsed?.subject || `Opportunity: ${role} at ${company}`),
      body: String(parsed?.body || ""),
      ...status
    };
  }

  return {
    ...localDraftEmailFallback({ company, role, tone: safeTone }),
    ...status
  };
}

module.exports = {
  getAIStatus,
  chatWithAI,
  matchJobDescription,
  draftRecruiterEmail
};
