/* Opportunity Hub frontend: plain JavaScript, no build step.
   Served by Spring Boot from src/main/resources/static, so API calls are same-origin.
   If you serve this folder from another port, set window.HUB_API = "http://localhost:8080" in index.html. */
(() => {
  "use strict";

  const API = window.HUB_API || "";
  const $ = (sel, el = document) => el.querySelector(sel);
  const $$ = (sel, el = document) => Array.from(el.querySelectorAll(sel));

  // Everything that comes from users or the AI is escaped before it is put into the page.
  const esc = (s) =>
      String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  /* ---------------- storage and session ---------------- */
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch { /* storage blocked: session lasts until reload */ } },
    del(k) { try { localStorage.removeItem(k); } catch { /* ignore */ } },
  };
  let memoryToken = null; // fallback when localStorage is blocked

  function decodeJwt(token) {
    try {
      const part = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
      const json = decodeURIComponent(
          atob(part).split("").map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2)).join("")
      );
      return JSON.parse(json);
    } catch { return null; }
  }

  let session = null;
  function loadSession() {
    const token = store.get("hub_token") || memoryToken;
    if (!token) return null;
    const p = decodeJwt(token);
    if (!p || (p.exp && p.exp * 1000 < Date.now())) { store.del("hub_token"); memoryToken = null; return null; }
    return { token, email: p.sub, role: String(p.role || "").replace("ROLE_", ""), name: store.get("hub_name") || p.sub };
  }
  function saveToken(token, name) {
    memoryToken = token;
    store.set("hub_token", token);
    if (name) store.set("hub_name", name);
  }
  function logout(message) {
    store.del("hub_token"); store.del("hub_name"); memoryToken = null; session = null;
    if (message) toast(message);
    go("/login");
  }

  /* ---------------- API client ---------------- */
  class ApiError extends Error {
    constructor(status, message, fields) { super(message); this.status = status; this.fields = fields || {}; }
  }

  async function api(path, { method = "GET", body, auth = true } = {}) {
    const headers = {};
    const isForm = typeof FormData !== "undefined" && body instanceof FormData; // file upload: browser sets the type
    if (body && !isForm) headers["Content-Type"] = "application/json";
    if (auth && session) headers.Authorization = "Bearer " + session.token;

    let res;
    try {
      res = await fetch(API + path, { method, headers, body: body ? (isForm ? body : JSON.stringify(body)) : undefined });
    } catch {
      throw new ApiError(0, "Cannot reach the server. Check that the backend is running on port 8080.");
    }

    let data = null;
    const text = await res.text();
    if (text) { try { data = JSON.parse(text); } catch { data = null; } }

    if (!res.ok) {
      if (auth && session && (res.status === 401 || res.status === 403)) {
        logout("Your session ended. Sign in again to continue.");
        throw new ApiError(res.status, "Session ended");
      }
      const fields = {};
      let message = (data && (data.message || data.detail || data.error)) || "Something went wrong. Try again.";
      if (data && Array.isArray(data.errors)) {
        data.errors.forEach((e) => { if (e.field) fields[e.field] = e.defaultMessage || "Invalid value"; });
        if (Object.keys(fields).length) message = "Check the highlighted fields.";
      } else if (data && data.errors && typeof data.errors === "object") {
        Object.assign(fields, data.errors);
        message = "Check the highlighted fields.";
      }
      throw new ApiError(res.status, message, fields);
    }
    return data;
  }

  /* ---------------- small helpers ---------------- */
  function toast(message, kind) {
    const box = $("#toasts");
    const el = document.createElement("div");
    el.className = "toast" + (kind === "bad" ? " bad" : "");
    el.textContent = message;
    box.appendChild(el);
    setTimeout(() => el.remove(), 4200);
  }

  function setBusy(btn, busy, label) {
    if (!btn) return;
    if (busy) { btn.dataset.label = btn.textContent; btn.textContent = label || "Working…"; btn.disabled = true; }
    else { btn.textContent = btn.dataset.label || btn.textContent; btn.disabled = false; }
  }

  function showFieldErrors(form, fields, formMessage) {
    $$("[data-err]", form).forEach((n) => { n.textContent = fields[n.dataset.err] || ""; });
    const alert = $(".alert", form);
    if (alert) alert.textContent = formMessage || "";
  }

  function tier(score) { return score >= 65 ? "Strong match" : score >= 40 ? "Possible match" : "Weak match"; }

  function formatDate(iso) {
    const d = new Date(iso);
    if (isNaN(d)) return "";
    return d.toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
  }

  // Two overlapping circles. The closer they are, the more the resume and the job agree.
  let vennId = 0;
  function venn(score) {
    const s = Math.max(0, Math.min(100, score)) / 100;
    const r = 22;
    const d = 2 * r * (1 - s);
    const cx1 = 50 - d / 2, cx2 = 50 + d / 2;
    const id = "vc" + ++vennId;
    return `<svg class="venn" viewBox="0 0 100 60" role="img" aria-label="Overlap: ${score} out of 100">
      <defs><clipPath id="${id}"><circle cx="${cx1}" cy="30" r="${r}"/></clipPath></defs>
      <circle class="v-a" cx="${cx1}" cy="30" r="${r}"/>
      <circle class="v-b" cx="${cx2}" cy="30" r="${r}"/>
      <circle class="v-m" cx="${cx2}" cy="30" r="${r}" clip-path="url(#${id})"/>
    </svg>`;
  }

  const logoSvg = `<svg viewBox="0 0 100 60" aria-hidden="true"><defs><clipPath id="logoClip"><circle cx="38" cy="30" r="26"/></clipPath></defs>
    <circle cx="38" cy="30" r="26" fill="var(--resume)"/><circle cx="62" cy="30" r="26" fill="var(--job)"/>
    <circle cx="62" cy="30" r="26" fill="var(--match)" clip-path="url(#logoClip)"/></svg>`;

  function skeleton(n) {
    return Array.from({ length: n }, () => `<div class="skel-row"><div class="skel"></div><div><div class="skel" style="width:60%"></div><div class="skel" style="width:35%;margin-top:10px;height:14px"></div></div><div class="skel"></div></div>`).join("");
  }

  /* ---------------- router ---------------- */
  const app = $("#app");
  function go(path) { location.hash = "#" + path; }

  const routes = {
    "/": { view: landing },
    "/login": { view: loginView },
    "/register": { view: registerView },
    "/candidate": { view: candidateView, role: "CANDIDATE" },
    "/recruiter": { view: recruiterView, role: "RECRUITER" },
  };

  function render() {
    session = loadSession();
    const raw = location.hash.replace(/^#/, "") || "/";
    const [path, query] = raw.split("?");
    const params = new URLSearchParams(query || "");
    const route = routes[path] || routes["/"];

    if (route.role && !session) return go("/login");
    if (route.role && session.role !== route.role) return go(session.role === "RECRUITER" ? "/recruiter" : "/candidate");
    if ((path === "/login" || path === "/register") && session) return go(session.role === "RECRUITER" ? "/recruiter" : "/candidate");

    app.innerHTML = headerHtml() + `<main id="view" tabindex="-1"></main>` + footerHtml();
    const logoutBtn = $("#logout");
    if (logoutBtn) logoutBtn.addEventListener("click", () => logout("You are signed out."));
    route.view($("#view"), params);
    document.title = { "/login": "Sign in", "/register": "Create account", "/candidate": "Your matches", "/recruiter": "Your jobs" }[path]
        ? ({ "/login": "Sign in", "/register": "Create account", "/candidate": "Your matches", "/recruiter": "Your jobs" }[path] + " | Opportunity Hub")
        : "Opportunity Hub";
    window.scrollTo(0, 0);
  }

  function headerHtml() {
    const dash = session ? (session.role === "RECRUITER" ? "/recruiter" : "/candidate") : null;
    const nav = session
        ? `<span class="who">${esc(session.name)}</span>
         <a class="dash" href="#${dash}">${session.role === "RECRUITER" ? "Your jobs" : "Your matches"}</a>
         <button class="link" id="logout" type="button">Sign out</button>`
        : `<a href="#/login">Sign in</a><a class="btn small" href="#/register">Create account</a>`;
    return `<header class="site-header"><div class="wrap">
      <a class="brand" href="#/">${logoSvg}<span>Opportunity Hub</span></a>
      <nav class="nav" aria-label="Main">${nav}</nav></div></header>`;
  }
  function footerHtml() {
    return `<footer class="site-footer"><div class="wrap"><span>Group 39, SLIET Longowal. Project PRCS-711.</span><span>Matches are ranked by meaning, not by keywords.</span></div></footer>`;
  }

  /* ---------------- landing ---------------- */
  function landing(el) {
    el.innerHTML = `
      <div class="wrap">
        <section class="hero">
          <div>
            <h1>Your resume and the right job, matched by meaning.</h1>
            <p class="lead">Keyword search misses people who say the same thing in different words. Opportunity Hub compares what a resume means with what a job needs, ranks the results, and explains each match in plain English.</p>
            <div class="cta">
              <a class="btn" href="#/register?role=CANDIDATE">Upload a resume</a>
              <a class="btn ghost" href="#/register?role=RECRUITER">Post a job</a>
            </div>
          </div>
          <div>
            <svg class="hero-art" viewBox="0 0 520 330" role="img" aria-label="Two circles, a resume and a job, overlapping where their skills agree">
              <defs><clipPath id="heroClip"><circle id="heroClipC" cx="215" cy="175" r="140"/></clipPath></defs>
              <circle class="a" id="heroA" cx="215" cy="175" r="140"/>
              <circle class="b" id="heroB" cx="305" cy="175" r="140"/>
              <circle class="m" id="heroM" cx="305" cy="175" r="140" clip-path="url(#heroClip)"/>
              <g class="words" id="heroWords">
                <text class="t-head" x="120" y="22" text-anchor="middle">Your resume</text>
                <text class="t-head" x="400" y="22" text-anchor="middle">The job</text>
                <text class="t-in" x="118" y="160" text-anchor="middle">JWT</text>
                <text class="t-in" x="118" y="200" text-anchor="middle">Docker</text>
                <text class="t-in" x="260" y="135" text-anchor="middle">Java</text>
                <text class="t-in" x="260" y="175" text-anchor="middle">Spring Boot</text>
                <text class="t-in" x="260" y="215" text-anchor="middle">PostgreSQL</text>
                <text class="t-out" x="402" y="160" text-anchor="middle" style="fill:#14213d">Kafka</text>
                <text class="t-out" x="402" y="200" text-anchor="middle" style="fill:#14213d">CI/CD</text>
              </g>
            </svg>
            <p class="hero-caption">The more a resume and a job agree, the more their circles overlap. That overlap is the match score.</p>
          </div>
        </section>

        <section class="steps" aria-labelledby="steps-h">
          <h2 id="steps-h">How a match is made</h2>
          <ol>
            <li><div class="n">1</div><h3>Write the resume once</h3><p>Paste your resume text. It is turned into numbers that capture its meaning.</p></li>
            <li><div class="n">2</div><h3>Compare meaning</h3><p>Every job is compared with your resume by how close their meanings are, not by shared keywords.</p></li>
            <li><div class="n">3</div><h3>Read the reason</h3><p>Ask why a job fits. You get the matching skills and the real gaps, based only on the text.</p></li>
          </ol>
        </section>

        <section class="roles" aria-labelledby="roles-h">
          <h2 id="roles-h">Open roles</h2>
          <div id="public-jobs">${skeleton(3)}</div>
        </section>
      </div>`;
    animateHero();
    loadPublicJobs();
  }

  function animateHero() {
    const a = $("#heroA"), b = $("#heroB"), m = $("#heroM"), c = $("#heroClipC"), words = $("#heroWords");
    if (!a) return;
    const set = (d) => {
      const x1 = 260 - d / 2, x2 = 260 + d / 2;
      a.setAttribute("cx", x1); c.setAttribute("cx", x1);
      b.setAttribute("cx", x2); m.setAttribute("cx", x2);
    };
    const endD = 90, startD = 290;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { set(endD); words.classList.add("on"); return; }
    set(startD);
    const t0 = performance.now(), dur = 1500;
    const step = (t) => {
      if (!document.body.contains(a)) return;
      const p = Math.min(1, (t - t0) / dur);
      const ease = 1 - Math.pow(1 - p, 3);
      set(startD + (endD - startD) * ease);
      if (p < 1) requestAnimationFrame(step); else words.classList.add("on");
    };
    requestAnimationFrame(step);
  }

  async function loadPublicJobs() {
    const box = $("#public-jobs");
    try {
      const jobs = await api("/api/jobs", { auth: false });
      if (!jobs || !jobs.length) { box.innerHTML = `<div class="empty"><h3>No roles yet</h3><p>Recruiters can post the first one in a minute.</p></div>`; return; }
      box.innerHTML = jobs.slice(0, 8).map((j) => `
        <article class="role-row">
          <div><h3>${esc(j.title)}</h3><div class="meta">${esc(j.location || "Location not set")}${j.recruiterName ? " – " + esc(j.recruiterName) : ""}</div></div>
          <p class="prose clamp">${esc(j.description)}</p>
        </article>`).join("");
    } catch (e) {
      box.innerHTML = `<div class="note warn">${esc(e.message)}</div>`;
    }
  }

  /* ---------------- auth ---------------- */
  function loginView(el) {
    el.innerHTML = `
      <div class="wrap auth"><div class="panel">
        <h1>Sign in</h1>
        <p class="sub">Welcome back. Your matches are waiting.</p>
        <form id="login-form" novalidate>
          <div class="alert" role="alert"></div>
          <div class="field"><label for="email">Email</label><input class="input" id="email" name="email" type="email" autocomplete="email" required><div class="err" data-err="email"></div></div>
          <div class="field"><label for="password">Password</label><input class="input" id="password" name="password" type="password" autocomplete="current-password" required><div class="err" data-err="password"></div></div>
          <button class="btn" type="submit" style="width:100%">Sign in</button>
        </form>
        <p class="alt">New here? <a href="#/register">Create an account</a></p>
      </div></div>`;
    $("#login-form").addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const form = ev.target, btn = $("button", form);
      const body = { email: form.email.value.trim(), password: form.password.value };
      if (!body.email || !body.password) return showFieldErrors(form, {}, "Enter your email and password.");
      showFieldErrors(form, {}, "");
      setBusy(btn, true, "Signing in…");
      try {
        const res = await api("/api/auth/login", { method: "POST", body, auth: false });
        saveToken(res.token);
        session = loadSession();
        go(session && session.role === "RECRUITER" ? "/recruiter" : "/candidate");
      } catch (e) {
        showFieldErrors(form, e.fields, e.status === 401 || e.status === 403 ? "Email or password is not correct." : e.message);
        setBusy(btn, false);
      }
    });
  }

  function registerView(el, params) {
    const pre = params.get("role") === "RECRUITER" ? "RECRUITER" : "CANDIDATE";
    el.innerHTML = `
      <div class="wrap auth"><div class="panel">
        <h1>Create your account</h1>
        <p class="sub">Choose how you will use Opportunity Hub.</p>
        <form id="reg-form" novalidate>
          <div class="alert" role="alert"></div>
          <div class="field">
            <div class="role-pick" role="radiogroup" aria-label="Account type">
              <label><input type="radio" name="role" value="CANDIDATE" ${pre === "CANDIDATE" ? "checked" : ""}><span class="opt"><strong>Candidate</strong><span>Find jobs that fit my resume</span></span></label>
              <label><input type="radio" name="role" value="RECRUITER" ${pre === "RECRUITER" ? "checked" : ""}><span class="opt"><strong>Recruiter</strong><span>Find people for my jobs</span></span></label>
            </div>
            <div class="err" data-err="role"></div>
          </div>
          <div class="field"><label for="fullName">Full name</label><input class="input" id="fullName" name="fullName" autocomplete="name" required><div class="err" data-err="fullName"></div></div>
          <div class="field"><label for="email">Email</label><input class="input" id="email" name="email" type="email" autocomplete="email" required><div class="err" data-err="email"></div></div>
          <div class="field"><label for="password">Password</label><input class="input" id="password" name="password" type="password" autocomplete="new-password" required><div class="hint"><span>At least 8 characters</span></div><div class="err" data-err="password"></div></div>
          <button class="btn" type="submit" style="width:100%">Create account</button>
        </form>
        <p class="alt">Already registered? <a href="#/login">Sign in</a></p>
      </div></div>`;
    $("#reg-form").addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const form = ev.target, btn = $("button", form);
      const body = {
        fullName: form.fullName.value.trim(),
        email: form.email.value.trim(),
        password: form.password.value,
        role: form.role.value,
      };
      const local = {};
      if (!body.fullName) local.fullName = "Enter your full name.";
      if (!/^\S+@\S+\.\S+$/.test(body.email)) local.email = "Enter a valid email address.";
      if (body.password.length < 8) local.password = "Use at least 8 characters.";
      if (Object.keys(local).length) return showFieldErrors(form, local, "");
      showFieldErrors(form, {}, "");
      setBusy(btn, true, "Creating account…");
      try {
        const res = await api("/api/auth/register", { method: "POST", body, auth: false });
        saveToken(res.token, body.fullName);
        session = loadSession();
        toast("Account created. Welcome, " + body.fullName.split(" ")[0] + ".");
        go(body.role === "RECRUITER" ? "/recruiter" : "/candidate");
      } catch (e) {
        showFieldErrors(form, e.fields, e.status === 409 ? "That email is already registered. Sign in instead." : e.message);
        setBusy(btn, false);
      }
    });
  }

  /* ---------------- candidate ---------------- */
  const explainCache = new Map();

  function parseExplanation(text) {
    const out = {};
    String(text || "").split(/\r?\n/).forEach((line) => {
      const m = line.match(/^\s*\d+\.\s*([^:]+):\s*(.+?)\s*$/);
      if (!m) return;
      const label = m[1].toLowerCase();
      if (label.includes("fit")) out.fit = m[2];
      else if (label.includes("skill")) out.skills = m[2];
      else if (label.includes("gap")) out.gaps = m[2];
    });
    return out.fit && out.skills && out.gaps ? out : null;
  }
  function chips(value, cls, emptyText) {
    const clean = String(value).replace(/\.$/, "").trim();
    if (!clean || /^no\b/i.test(clean) || /^none\b/i.test(clean)) return `<span class="muted">${emptyText}</span>`;
    return clean.split(/,|;/).map((s) => s.trim()).filter(Boolean).map((s) => `<span class="chip ${cls}">${esc(s)}</span>`).join("");
  }
  function explanationHtml(text) {
    const p = parseExplanation(text);
    if (!p) return `<div class="explain"><p class="prose">${esc(text)}</p></div>`;
    const fitWord = p.fit.replace(/\.$/, "");
    const fitCls = /good/i.test(fitWord) ? "good" : /partial/i.test(fitWord) ? "partial" : "poor";
    return `<dl class="explain">
      <div class="line"><dt>Overall fit</dt><dd><span class="fit ${fitCls}">${esc(fitWord)}</span></dd></div>
      <div class="line"><dt>Skills in both</dt><dd>${chips(p.skills, "ok", "No shared skills found")}</dd></div>
      <div class="line"><dt>Gaps</dt><dd>${chips(p.gaps, "gap", "No important gaps")}</dd></div>
    </dl>`;
  }

  async function candidateView(el) {
    explainCache.clear();
    el.innerHTML = `
      <div class="wrap">
        <div class="page-head">
          <h1>Your matches</h1>
          <p>Jobs ranked by how closely their meaning overlaps with your newest resume.</p>
        </div>
        <div class="split">
          <section aria-labelledby="mh"><h2 class="section-title" id="mh">Best matches</h2><p class="section-sub">Top five jobs. Ask why for the reasoning.</p><div id="matches">${skeleton(3)}</div></section>
          <aside class="sticky">
            <div class="panel">
              <h2 class="section-title">Your resume</h2>
              <p class="section-sub">Saving a new version replaces the one used for matching.</p>
              <form id="resume-form" novalidate>
                <div class="alert" role="alert"></div>
                <div class="field">
                  <label for="content">Resume text</label>
                  <textarea class="textarea" id="content" name="content" maxlength="10000" placeholder="Skills, projects and experience, in your own words."></textarea>
                  <div class="hint"><span id="saved-at"></span><span id="counter">0 / 10000</span></div>
                  <div class="err" data-err="content"></div>
                </div>
                <div class="field">
                  <label for="pdf">Or upload a PDF</label>
                  <input class="input" id="pdf" name="pdf" type="file" accept="application/pdf,.pdf">
                  <div class="hint"><span>Text-based PDF, up to 2 MB. It is read and saved straight away.</span><span id="pdf-status"></span></div>
                  <div class="err" data-err="file"></div>
                </div>
                <button class="btn" type="submit" style="width:100%">Save resume and refresh matches</button>
              </form>
            </div>
          </aside>
        </div>
      </div>`;

    const area = $("#content"), counter = $("#counter");
    const count = () => { counter.textContent = area.value.length + " / 10000"; };
    area.addEventListener("input", count);

    try {
      const list = await api("/api/resumes/mine");
      if (list && list.length) {
        const latest = list.reduce((a, b) => (b.id > a.id ? b : a));
        area.value = latest.content;
        $("#saved-at").textContent = "Saved " + formatDate(latest.createdAt);
        count();
      }
    } catch { /* matches call below shows the problem */ }

    $("#resume-form").addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const form = ev.target, btn = $("button", form);
      const content = area.value.trim();
      if (!content) return showFieldErrors(form, { content: "Paste your resume text first." }, "");
      showFieldErrors(form, {}, "");
      setBusy(btn, true, "Saving and matching…");
      try {
        const saved = await api("/api/resumes", { method: "POST", body: { content } });
        explainCache.clear();
        $("#saved-at").textContent = "Saved " + formatDate(saved.createdAt);
        toast("Resume saved. Matches updated.");
        await loadMatches();
      } catch (e) {
        showFieldErrors(form, e.fields, e.message);
      } finally { setBusy(btn, false); }
    });

    $("#pdf").addEventListener("change", async (ev) => {
      const input = ev.target, file = input.files[0];
      const errBox = $('[data-err="file"]'), status = $("#pdf-status");
      errBox.textContent = "";
      if (!file) return;
      if (!/\.pdf$/i.test(file.name)) { errBox.textContent = "Choose a PDF file."; input.value = ""; return; }
      if (file.size > 2 * 1024 * 1024) { errBox.textContent = "This file is larger than 2 MB."; input.value = ""; return; }
      const data = new FormData();
      data.append("file", file);
      status.textContent = "Reading PDF…";
      try {
        const saved = await api("/api/resumes/upload", { method: "POST", body: data });
        area.value = saved.content;
        count();
        $("#saved-at").textContent = "Saved " + formatDate(saved.createdAt);
        explainCache.clear();
        toast("PDF read and saved. Matches updated.");
        await loadMatches();
      } catch (e) {
        errBox.textContent = e.message;
      } finally { input.value = ""; status.textContent = ""; }
    });

    $("#matches").addEventListener("click", onMatchClick);
    loadMatches();
  }

  async function loadMatches() {
    const box = $("#matches");
    if (!box) return;
    box.innerHTML = skeleton(3);
    try {
      const list = await api("/api/matches/for-me");
      if (!list.length) {
        box.innerHTML = `<div class="empty"><h3>No jobs to match yet</h3><p>Your resume is saved. As soon as recruiters post jobs, the best ones appear here.</p></div>`;
        return;
      }
      box.innerHTML = list.map((m) => `
        <article class="row" data-job="${esc(m.jobId)}">
          <div class="glyph">${venn(m.score)}</div>
          <div><h3>${esc(m.title)}</h3><div class="meta"><span>${esc(m.location || "Location not set")}</span><span>${esc(m.recruiterName || "")}</span></div></div>
          <div class="score"><b>${esc(m.score)}</b><span>${tier(m.score)}</span></div>
          <div class="action"><button class="btn ghost small why" type="button" aria-expanded="false">Why this fits</button></div>
          <div class="detail" hidden></div>
        </article>`).join("");
    } catch (e) {
      if (e.status === 404) {
        box.innerHTML = `<div class="empty"><h3>Add your resume to see matches</h3><p>Paste your resume text on the right and save it. Matches appear in a few seconds.</p><button class="btn" type="button" id="focus-resume">Write my resume</button></div>`;
        const b = $("#focus-resume"); if (b) b.addEventListener("click", () => $("#content").focus());
      } else {
        box.innerHTML = `<div class="note warn">${esc(e.message)}</div><p style="margin-top:12px"><button class="btn ghost small" type="button" id="retry-matches">Try again</button></p>`;
        const r = $("#retry-matches"); if (r) r.addEventListener("click", loadMatches);
      }
    }
  }

  function onMatchClick(ev) {
    const row = ev.target.closest(".row");
    if (!row) return;
    const detail = $(".detail", row), why = $(".why", row);
    if (ev.target.closest(".retry")) return runExplain(row.dataset.job, detail, why);
    if (!ev.target.closest(".why")) return;
    const open = why.getAttribute("aria-expanded") === "true";
    if (open) { detail.hidden = true; why.setAttribute("aria-expanded", "false"); why.textContent = "Why this fits"; return; }
    why.setAttribute("aria-expanded", "true"); why.textContent = "Hide reason"; detail.hidden = false;
    runExplain(row.dataset.job, detail, why);
  }

  async function runExplain(jobId, detail, why) {
    if (explainCache.has(jobId)) { detail.innerHTML = explanationHtml(explainCache.get(jobId)); return; }
    detail.innerHTML = `<div class="explain"><div class="spin-line"><span class="spinner"></span>Reading your resume and the job…</div></div>`;
    why.disabled = true;
    try {
      const res = await api("/api/matches/explain/" + encodeURIComponent(jobId));
      explainCache.set(jobId, res.explanation);
      detail.innerHTML = explanationHtml(res.explanation);
    } catch (e) {
      const msg = e.status === 503
          ? "The explanation service is busy right now. Your match list is not affected. Try again in a minute."
          : e.message;
      detail.innerHTML = `<div class="explain"><p class="note warn">${esc(msg)}</p><div><button class="btn ghost small retry" type="button">Try again</button></div></div>`;
    } finally { why.disabled = false; }
  }

  /* ---------------- recruiter ---------------- */
  async function recruiterView(el) {
    el.innerHTML = `
      <div class="wrap">
        <div class="page-head">
          <h1>Your jobs</h1>
          <p>Post a role, then see which candidates overlap most with it. You only see matches for your own jobs.</p>
        </div>
        <div class="split flip">
          <aside class="sticky">
            <div class="panel">
              <h2 class="section-title">Post a job</h2>
              <p class="section-sub">Describe the skills and the work. Matching reads this text.</p>
              <form id="job-form" novalidate>
                <div class="alert" role="alert"></div>
                <div class="field"><label for="title">Job title</label><input class="input" id="title" name="title" required><div class="err" data-err="title"></div></div>
                <div class="field"><label for="location">Location</label><input class="input" id="location" name="location" placeholder="City or Remote"><div class="err" data-err="location"></div></div>
                <div class="field"><label for="description">Description</label><textarea class="textarea" id="description" name="description" style="min-height:170px" maxlength="10000" placeholder="Responsibilities, required skills, nice to have."></textarea><div class="err" data-err="description"></div></div>
                <button class="btn" type="submit" style="width:100%">Post job</button>
              </form>
            </div>
          </aside>
          <section aria-labelledby="jh"><h2 class="section-title" id="jh">Posted by you</h2><p class="section-sub">Choose a job to see its best candidates.</p><div id="jobs">${skeleton(2)}</div></section>
        </div>
      </div>`;

    $("#job-form").addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const form = ev.target, btn = $("button", form);
      const body = { title: form.title.value.trim(), location: form.location.value.trim(), description: form.description.value.trim() };
      const local = {};
      if (!body.title) local.title = "Enter a job title.";
      if (!body.description) local.description = "Describe the role so it can be matched.";
      if (Object.keys(local).length) return showFieldErrors(form, local, "");
      showFieldErrors(form, {}, "");
      setBusy(btn, true, "Posting…");
      try {
        await api("/api/jobs", { method: "POST", body });
        toast("Job posted.");
        form.reset();
        await loadJobs();
      } catch (e) {
        showFieldErrors(form, e.fields, e.message);
      } finally { setBusy(btn, false); }
    });

    $("#jobs").addEventListener("click", onJobClick);
    loadJobs();
  }

  async function loadJobs() {
    const box = $("#jobs");
    if (!box) return;
    try {
      const jobs = await api("/api/jobs/mine");
      if (!jobs.length) {
        box.innerHTML = `<div class="empty"><h3>You have not posted a job yet</h3><p>Fill in the form to post your first one. It becomes searchable straight away.</p></div>`;
        return;
      }
      box.innerHTML = jobs.map((j) => `
        <article class="row" style="grid-template-columns:minmax(0,1fr) auto" data-job="${esc(j.id)}">
          <div><h3>${esc(j.title)}</h3><div class="meta"><span>${esc(j.location || "Location not set")}</span></div>
            <p class="prose clamp" style="margin-top:6px">${esc(j.description)}</p></div>
          <div class="action"><button class="btn ghost small find" type="button" aria-expanded="false">Find candidates</button></div>
          <div class="detail" style="grid-column:1 / -1" hidden></div>
        </article>`).join("");
    } catch (e) {
      box.innerHTML = `<div class="note warn">${esc(e.message)}</div>`;
    }
  }

  async function onJobClick(ev) {
    const btn = ev.target.closest(".find");
    if (!btn) return;
    const row = btn.closest(".row"), detail = $(".detail", row);
    if (btn.getAttribute("aria-expanded") === "true") { detail.hidden = true; btn.setAttribute("aria-expanded", "false"); btn.textContent = "Find candidates"; return; }
    btn.setAttribute("aria-expanded", "true"); btn.textContent = "Hide candidates"; detail.hidden = false;
    detail.innerHTML = `<div class="cands"><div class="spin-line" style="padding:14px 0"><span class="spinner"></span>Comparing candidates…</div></div>`;
    try {
      const list = await api("/api/matches/for-job/" + encodeURIComponent(row.dataset.job));
      if (!list.length) { detail.innerHTML = `<div class="cands"><p class="muted" style="padding:14px 0">No candidates have uploaded a resume yet.</p></div>`; return; }
      detail.innerHTML = `<div class="cands">${list.map((c) => `
        <div class="cand">
          <div>${venn(c.score)}</div>
          <div><div class="name">${esc(c.candidateName)}</div><div class="meta"><a href="mailto:${esc(c.candidateEmail)}">${esc(c.candidateEmail)}</a></div></div>
          <div class="score"><b>${esc(c.score)}</b><span>${tier(c.score)}</span></div>
        </div>`).join("")}</div>`;
    } catch (e) {
      detail.innerHTML = `<div class="cands"><p class="note warn" style="margin:14px 0">${esc(e.message)}</p></div>`;
    }
  }

  window.addEventListener("hashchange", render);
  render();
})();