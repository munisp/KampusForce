// Builds KampusForce's public, crawlable pages into public/ (static HTML, no JS needed), plus sitemap.xml,
// robots.txt, a real 404 page, and the homepage's static fallback content inside index.html's #root
// (React replaces it on load; crawlers and link previews read it).
//   node scripts/public-pages/build.mjs           (runs before `vite build`, see package.json "prebuild")
// Public site address: PUBLIC_SITE_URL (default below). Change it when kampusforce.upi.dev is live.
// Copy source: KampusForce-Brand/Website-Copy (every claim traces to the brand strategy's product-truth list).
// Public pages may say "students"; app screens never do (they say reps / campus reps).
import fs from "node:fs";
import path from "node:path";

const SITE = (process.env.PUBLIC_SITE_URL || "https://kampusforce.newfire.app").replace(/\/$/, "");
const ROOT = path.resolve(import.meta.dirname, "../..");
const PUB = path.join(ROOT, "public");
const TODAY = new Date().toISOString().slice(0, 10);
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const ORG = { "@context": "https://schema.org", "@type": "Organization", name: "KampusForce", url: SITE + "/",
  logo: SITE + "/icons/kf-512.png", slogan: "Every naira on record.", areaServed: "NG",
  description: "A campus sales network: vendors fund commission upfront, verified campus reps sell, and 80% of every commission goes to the rep." };

const FAQ = [
  ["Is KampusForce free to join?", "Yes. There are no joining fees for reps."],
  ["How much do I earn?", "Each product shows its commission before you share it. You keep 80% of every commission; KampusForce keeps 20%. On a ₦1,000 commission, ₦800 is yours."],
  ["When do I get paid?", "When the vendor confirms the sale and the commission is funded. Once a sale is verified, your payout is sent straight away to your bank-checked account. 10% withholding applies."],
  ["Do I need to buy stock?", "No. You share products; the vendor sells and delivers them."],
  ["Is this a pyramid scheme?", "No. You are paid only for real sales confirmed by the vendor, never for signing people up. Campus leads' 5% override comes from KampusForce's share, not from their team."],
  ["What do I need to sign up?", "A phone, a valid ID for the ID check, and a bank account in your own name."],
  ["Will a rep ask for my OTP, BVN or NIN?", "Never. KampusForce records your consent, never your NIN, BVN or OTP. If anyone asks for them, don't share them and report it."],
  ["How do vendors join?", "Create a vendor account. KampusForce checks your business before you can list products or add funds."],
  ["What if a vendor disagrees with a sale?", "The vendor can dispute a recorded sale, and it is reviewed on the record."],
  ["Which campuses are you on?", "We are starting in Lagos. Want KampusForce on your campus? Create an account and tell us where you study."],
];

const CSS = `
@font-face{font-family:Archivo;src:url(/fonts/archivo-variable.woff2) format("woff2");font-weight:100 900;font-display:swap}
:root{--navy:#102A43;--mustard:#F4B942;--teal:#0E7C7B;--cream:#FFFDF7;--canvas:#F4F1E8;--ink:#183B56;--slate:#627D98;--line:#D9E2EC}
*{box-sizing:border-box}body{margin:0;background:var(--cream);color:var(--navy);font:17px/1.55 system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif}
a{color:inherit}.wrap{max-width:1080px;margin:0 auto;padding:0 20px}
header{background:var(--navy);color:var(--cream)}header .wrap{display:flex;justify-content:space-between;align-items:center;height:64px}
.brand{display:flex;gap:10px;align-items:center;text-decoration:none;font:900 18px Archivo,Arial Black,sans-serif;letter-spacing:-.01em}
.brand b{color:var(--mustard)}.brand svg{width:26px;height:26px}
nav a{margin-left:18px;text-decoration:none;font-weight:700;font-size:14px}nav a.cta{background:var(--mustard);color:var(--navy);padding:9px 14px;border-radius:3px}
.hero{background:var(--navy);color:var(--cream);padding:56px 0 64px}
.eyebrow{font:600 12px/1 ui-monospace,"IBM Plex Mono",Menlo,monospace;letter-spacing:.12em;text-transform:uppercase;color:#3CC7B4;margin:0 0 14px}
h1{font:900 clamp(40px,8vw,84px)/.9 Archivo,Arial Black,sans-serif;text-transform:uppercase;letter-spacing:-.035em;margin:0 0 20px}
h1 em{font-style:normal;color:var(--mustard)}
h2{font:800 clamp(26px,4vw,38px)/1.05 Archivo,Arial Black,sans-serif;letter-spacing:-.02em;margin:48px 0 14px}
h3{font:800 20px/1.2 Archivo,Arial Black,sans-serif;margin:0 0 6px}
.lede{font-size:clamp(18px,2.4vw,21px);max-width:640px;opacity:.92}
.btn{display:inline-block;background:var(--mustard);color:var(--navy);font-weight:800;text-decoration:none;padding:14px 20px;border-radius:3px;margin:22px 12px 0 0}
.btn.ghost{background:none;color:inherit;box-shadow:inset 0 0 0 2px currentColor}
.record{font:600 13px ui-monospace,"IBM Plex Mono",Menlo,monospace;letter-spacing:.06em;text-transform:uppercase;border-block:1.5px solid currentColor;padding:10px 0;margin-top:34px;display:flex;flex-wrap:wrap;gap:6px 18px;opacity:.9}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:16px;margin-top:18px}
.card{background:#fff;border:1px solid var(--line);border-radius:6px;padding:20px}
.track{display:grid;grid-template-columns:repeat(4,1fr);font:600 12px ui-monospace,Menlo,monospace;text-transform:uppercase;letter-spacing:.05em;margin:24px 0}
.track span{border-top:3px solid var(--teal);padding-top:10px;position:relative}.track span:last-child{border-color:var(--mustard)}
.split{display:grid;grid-template-columns:80fr 20fr;font:700 15px ui-monospace,Menlo,monospace;max-width:560px;margin:14px 0 8px}
.split div{padding:12px}.split .r{background:var(--mustard)}.split .k{background:var(--teal);color:var(--cream)}
.small{font-size:14px;color:var(--slate)}ol.steps{padding-left:22px}ol.steps li{margin:0 0 12px}
details{border-top:1px solid var(--line);padding:14px 0}details summary{font-weight:800;cursor:pointer}
.warn{border-left:5px solid #B42318;background:#fff0ed;padding:14px 18px;border-radius:4px}
.band{background:var(--navy);color:var(--cream);padding:48px 0;margin-top:64px;text-align:left}
footer{background:#0b1f33;color:#bcccdc;font:12px/1.6 ui-monospace,Menlo,monospace;padding:28px 0}footer a{margin-right:14px}
@media(max-width:640px){nav a:not(.cta){display:none}.track{grid-template-columns:1fr 1fr;gap:12px}}`;

const LOGO = `<svg viewBox="0 0 34 34" aria-hidden="true"><path fill="#F4B942" d="M4 4h9v10l8-10h10L20 17l11 13H20l-7-9v9H4z"/></svg>`;

function page({ slug, title, description, h1, eyebrow, lede, ctas = [], body, schema = [] }) {
  const url = slug ? `${SITE}/${slug}` : `${SITE}/`;
  const ld = [ORG, ...schema].map((s) => `<script type="application/ld+json">${JSON.stringify(s)}</script>`).join("\n");
  return `<!doctype html>
<html lang="en-NG"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(description)}">
<link rel="canonical" href="${url}"><meta name="theme-color" content="#102A43">
<meta property="og:type" content="website"><meta property="og:site_name" content="KampusForce"><meta property="og:url" content="${url}">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="${SITE}/og/kampusforce-og.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta property="og:image:alt" content="KampusForce: every naira on record"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/icons/kf.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/icons/apple-touch-icon-180.png">
<link rel="preload" href="/fonts/archivo-variable.woff2" as="font" type="font/woff2" crossorigin>
<style>${CSS}</style>
${ld}
</head><body>
<header><div class="wrap"><a class="brand" href="/">${LOGO}<span>KAMPUS<b>FORCE</b></span></a>
<nav><a href="/students">Students</a><a href="/vendors">Vendors</a><a href="/how-it-works">How it works</a><a href="/faq">FAQ</a><a class="cta" href="/signup">Join free</a></nav></div></header>
<main><section class="hero"><div class="wrap"><p class="eyebrow">${esc(eyebrow)}</p><h1>${h1}</h1><p class="lede">${lede}</p>
${ctas.map((c, i) => `<a class="btn${i ? " ghost" : ""}" href="${c[1]}">${esc(c[0])}</a>`).join("")}
<div class="record"><span>80% to the rep</span><span>No joining fees</span><span>Vendors fund commission upfront</span><span>Nigeria</span></div></div></section>
<div class="wrap">${body}</div>
<section class="band"><div class="wrap"><h2 style="margin-top:0">YOUR CAMPUS. YOUR RECORD.</h2><p>Free to join. Every naira on record.</p><a class="btn" href="/signup">Create your account</a></div></section></main>
<footer><div class="wrap"><a href="/students">Students</a><a href="/vendors">Vendors</a><a href="/how-it-works">How it works</a><a href="/faq">FAQ</a><a href="/spot-a-scam">Spot a scam</a><a href="/about">About</a><br>
© ${new Date().getFullYear()} KampusForce · Every naira on record · KampusForce never asks for your OTP.</div></footer>
</body></html>
`;
}

const TRACK = `<div class="track"><span>Pending</span><span>Confirmed</span><span>Ready to pay</span><span>Paid</span></div>`;
const SPLIT = `<div class="split"><div class="r">₦800 · YOU</div><div class="k">₦200</div></div><p class="small">Worked example on a ₦1,000 commission. What a sale pays depends on the product and the vendor's terms, shown before you share.</p>`;

const PAGES = [
  { slug: "students", title: "Make money in university, the honest way · KampusForce",
    description: "Sell real products on campus from your phone. No joining fees, 80% of each commission is yours, paid after the vendor confirms the sale.",
    eyebrow: "For students · campus reps", h1: "Earn on campus. <em>Keep 80%.</em>",
    lede: "Sell things your friends already want, from your phone, between lectures. No stock to buy, no fee to join.",
    ctas: [["Become a KampusForce rep", "/signup"], ["How it works", "/how-it-works"]],
    body: `<h2>What you get</h2><div class="grid">
<div class="card"><h3>80% of every commission</h3><p>You see what a sale pays before you share it.</p></div>
<div class="card"><h3>No joining fees, ever</h3><p>If anyone asks you to pay to sell with KampusForce, it isn't us.</p></div>
<div class="card"><h3>Your own tools</h3><p>Personal links, a QR kit and WhatsApp-ready messages.</p></div>
<div class="card"><h3>See every naira</h3><p>Each sale moves from Pending to Paid on your record.</p></div>
<div class="card"><h3>Paid fast</h3><p>Once a sale is verified, your payout goes out straight away to your bank-checked account (10% withholding applies).</p></div>
<div class="card"><h3>Lead your campus</h3><p>Campus leads earn a 5% override, paid from KampusForce's share, never from their team's.</p></div></div>
<h2>The split</h2>${SPLIT}
<h2>What you need</h2><p>A phone, a valid ID for the ID check, and a bank account in your own name.</p>
<h2>What we never do</h2><p>Charge you to join. Pay you for signing people up. Ask your customers for their OTP.</p>` },
  { slug: "vendors", title: "Sell to Nigerian campuses. Pay only for real sales · KampusForce",
    description: "A verified campus sales force for your products. Fund commission upfront, confirm every sale, and see exactly who sold what.",
    eyebrow: "For vendors", h1: "A campus sales force you only pay <em>when it sells.</em>",
    lede: "List your products, set the commission and fund it upfront. Verified campus reps share them. You confirm each sale before anyone is paid.",
    ctas: [["List your products", "/signup"], ["How it works", "/how-it-works"]],
    body: `<h2>How it works for vendors</h2><ol class="steps">
<li><b>Get checked.</b> We verify your business before you list products or add funds.</li>
<li><b>List and set terms.</b> Pay per sale (a flat amount per unit or a % of the sale), or per action such as a sign-up or activation.</li>
<li><b>Fund commission.</b> The money goes in upfront, so reps know it's real.</li>
<li><b>Confirm sales.</b> Every recorded sale comes to you: confirm it or dispute it.</li></ol>
<h2>Why vendors choose KampusForce</h2><div class="grid">
<div class="card"><h3>Pay for results, not posts</h3><p>No fee for impressions or "activity". You pay commission on confirmed sales.</p></div>
<div class="card"><h3>Verified reps</h3><p>ID-checked people with bank-checked payout accounts, not anonymous links.</p></div>
<div class="card"><h3>Every naira on record</h3><p>One record that you and the rep both see.</p></div>
<div class="card"><h3>Train your sellers</h3><p>Attach a lesson a rep must pass before selling your product.</p></div></div>
<p class="small">Good fit: fintech and savings apps, food and delivery, fashion and beauty, gadgets, data and airtime, events, courses.</p>` },
  { slug: "how-it-works", title: "How KampusForce works: sell, record, get paid",
    description: "How a sale moves from Pending to Paid, how the 80/20 commission split works, and when reps are paid.",
    eyebrow: "How it works", h1: "Sell it. Record it. <em>Get paid.</em>",
    lede: "Every sale goes on one clear record that the rep and the vendor both see.",
    ctas: [["Start selling, free", "/signup"]],
    body: `<h2>Three steps</h2><ol class="steps">
<li><b>Pick products.</b> See what vendors want sold on campus and what each sale pays. Some come with a short lesson first.</li>
<li><b>Share your way.</b> Your own link, your QR kit, your WhatsApp. Record a sale with proof and it shows in your earnings straight away.</li>
<li><b>Get paid.</b> The vendor confirms, the commission is already funded, and 80% goes to your bank-checked account.</li></ol>
<h2>How a sale moves</h2>${TRACK}<p>Reps are paid after the vendor confirms the sale and the commission is funded.</p>
<h2>The split</h2>${SPLIT}<p>Campus leads earn a 5% override, paid from KampusForce's share, never from the rep's.</p>` },
  { slug: "faq", title: "KampusForce FAQ: joining, payouts, safety",
    description: "Is it free? How do payouts work? Is it a scheme? Straight answers about selling with KampusForce.",
    eyebrow: "FAQ", h1: "Questions, <em>answered straight.</em>", lede: "Everything about joining, getting paid and staying safe.",
    ctas: [["Create your account", "/signup"]],
    body: `<h2>Frequently asked questions</h2>${FAQ.map(([q, a]) => `<details open><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join("")}`,
    schema: [{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) }] },
  { slug: "spot-a-scam", title: "How to spot a \"make money\" scam in 30 seconds · KampusForce",
    description: "Pay to join? Paid for recruiting? Asked for your OTP? Five signs a student \"opportunity\" is a scam, and what honest earning looks like.",
    eyebrow: "Stay safe", h1: "Spot a scam <em>in 30 seconds.</em>",
    lede: "Every week brings a new \"opportunity\". Here are five signs to walk away, and what an honest offer looks like.",
    ctas: [["See how honest selling works", "/how-it-works"]],
    body: `<h2>Five signs to walk away</h2><ol class="steps">
<li><b>You have to pay to join.</b> A registration fee, a "starter pack", a "security deposit".</li>
<li><b>You earn by recruiting people.</b> If the money comes from new members, not from real sales, it collapses. Nigeria's SEC lists heavy reliance on referral bonuses as a major warning sign.</li>
<li><b>Returns are promised.</b> "Double your money", "guaranteed income", "earn ₦X daily".</li>
<li><b>Someone asks for an OTP, BVN, NIN or your PIN.</b> No honest business needs them to pay you.</li>
<li><b>Nothing is written down.</b> No record of what you sold, who confirmed it, or how the money moves.</li></ol>
<div class="warn"><b>If someone claiming to be KampusForce asks you to pay to join, or asks for an OTP: it isn't us.</b> Don't pay, don't share it, and report it.</div>
<h2>What honest earning looks like</h2><p>You're paid for real sales, confirmed by the vendor. The commission is funded before it's owed. The split is published (80% to the rep). Every naira is on a record you can see. That's how KampusForce works.</p>` },
  { slug: "make-money-in-university", title: "How to make money in university in Nigeria (2026 guide)",
    description: "Honest ways to earn as a student in Nigeria: what works, what's a scam, and how to start selling on campus without buying stock.",
    eyebrow: "Guide", h1: "How to make money in university <em>(without falling for a scheme)</em>",
    lede: "Most students who earn while studying do it through skills, services or selling, and most selling already happens on WhatsApp. Here's how to do it honestly.",
    ctas: [["Start selling, free", "/signup"], ["Spot a scam", "/spot-a-scam"]],
    body: `<h2>Start from what you already do</h2><p>You already recommend things: the phone case, the data plan, the food spot, the savings app. Earning from that is the simplest side income there is, if the pay is fair and the products are real.</p>
<h2>Three honest routes</h2><div class="grid">
<div class="card"><h3>Sell a skill</h3><p>Design, writing, tutoring, social media management. Price per job; build a small portfolio.</p></div>
<div class="card"><h3>Run a small business</h3><p>Buy and resell. Works if you have capital and know your buyers; watch your stock risk.</p></div>
<div class="card"><h3>Sell for vendors on commission</h3><p>No stock, no capital. You share real products and earn commission on confirmed sales. This is what KampusForce does.</p></div></div>
<h2>Protect your time and your money</h2><p>Don't let earning push out lectures. Never pay to join an "opportunity", and never share an OTP. Read <a href="/spot-a-scam">how to spot a scam</a>.</p>
<h2>How selling with KampusForce works</h2>${TRACK}${SPLIT}`,
    schema: [{ "@context": "https://schema.org", "@type": "Article", headline: "How to make money in university in Nigeria (without falling for a scheme)", author: { "@type": "Organization", name: "KampusForce" }, publisher: { "@type": "Organization", name: "KampusForce" }, dateModified: TODAY }] },
  { slug: "about", title: "About KampusForce: campus selling, on the record",
    description: "Why KampusForce exists: the introduction is the work, so record it and pay for it properly.",
    eyebrow: "About", h1: "We put campus selling <em>on the record.</em>",
    lede: "No joining fees. No paying for recruits. No markups on your friends. Just campus selling, done fairly.",
    ctas: [["Join free", "/signup"]],
    body: `<h2>Our story</h2><p>Every campus has someone who knows where to get anything. They recommend the phone case, the data plan, the savings app, and the business on the other end gets the customer. The person who made the introduction usually gets a "thank you". Sometimes a little cash. Rarely what they were promised.</p>
<p>KampusForce started from a simple idea: the introduction is the work, so record it and pay for it properly. A vendor puts the commission in upfront. A verified rep shares the product with their own link, QR code or WhatsApp. When the vendor confirms the sale, 80% of the commission goes to the rep, and every step sits on one clear record that both of them can see.</p>
<h2>What we stand for</h2><div class="grid">
<div class="card"><h3>On the record</h3><p>If it isn't recorded, it didn't happen.</p></div><div class="card"><h3>Earned, not promised</h3><p>We pay for real sales. We never sell a dream.</p></div>
<div class="card"><h3>Reps first</h3><p>The rep keeps the bigger share; leads are paid from ours.</p></div><div class="card"><h3>Safe by default</h3><p>No joining fees, no markups, never an OTP.</p></div></div>` },
];

for (const p of PAGES) {
  fs.mkdirSync(path.join(PUB, p.slug), { recursive: true });
  fs.writeFileSync(path.join(PUB, p.slug, "index.html"), page(p));
}
fs.writeFileSync(path.join(PUB, "404.html"), page({ slug: "", title: "Page not found · KampusForce", description: "This page doesn't exist.",
  eyebrow: "404", h1: "Not on <em>the record.</em>", lede: "We couldn't find that page.", ctas: [["Go home", "/"], ["FAQ", "/faq"]], body: "" })
  .replace(`<link rel="canonical" href="${SITE}/">`, `<meta name="robots" content="noindex">`));

const urls = ["", "signup", ...PAGES.map((p) => p.slug)];
fs.writeFileSync(path.join(PUB, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${SITE}/${u}</loc><lastmod>${TODAY}</lastmod></url>`).join("\n")}
</urlset>
`);
fs.writeFileSync(path.join(PUB, "robots.txt"), `User-agent: *
Allow: /
Disallow: /rep
Disallow: /vendor$
Disallow: /vendor/
Disallow: /ops
Disallow: /sales
Disallow: /identity
Disallow: /architecture
Disallow: /auth/
Disallow: /recruit/
Disallow: /api/

Sitemap: ${SITE}/sitemap.xml
`);

// homepage: head tags + static fallback content inside #root (React's createRoot replaces it on load)
const idxPath = path.join(ROOT, "index.html");
let idx = fs.readFileSync(idxPath, "utf8");
const HEAD_START = "<!-- seo:start -->", HEAD_END = "<!-- seo:end -->";
const homeTitle = "KampusForce — Earn on campus. Every naira on record.";
const homeDesc = "Sell products on campus with your own links, QR kit and WhatsApp. No joining fees, 80% of every commission is yours, paid when the vendor confirms.";
const head = `${HEAD_START}
    <title>${esc(homeTitle)}</title>
    <meta name="description" content="${esc(homeDesc)}" />
    <link rel="canonical" href="${SITE}/" />
    <meta property="og:type" content="website" /><meta property="og:site_name" content="KampusForce" /><meta property="og:url" content="${SITE}/" />
    <meta property="og:title" content="${esc(homeTitle)}" /><meta property="og:description" content="${esc(homeDesc)}" />
    <meta property="og:image" content="${SITE}/og/kampusforce-og.png" /><meta property="og:image:width" content="1200" /><meta property="og:image:height" content="630" />
    <meta name="twitter:card" content="summary_large_image" />
    <link rel="apple-touch-icon" href="/icons/apple-touch-icon-180.png" />
    <script type="application/ld+json">${JSON.stringify([ORG, { "@context": "https://schema.org", "@type": "WebSite", name: "KampusForce", url: SITE + "/" }])}</script>
    ${HEAD_END}`;
idx = idx.replace(/\s*<title>[^<]*<\/title>/, "").replace(/\s*<meta name="description"[^>]*>/, "");
idx = idx.includes(HEAD_START) ? idx.replace(new RegExp(`${HEAD_START}[\\s\\S]*?${HEAD_END}`), head) : idx.replace("</head>", `    ${head}\n  </head>`);
idx = idx.replace(/<meta name="theme-color" content="[^"]*" \/>/, '<meta name="theme-color" content="#102A43" />');
// people with JavaScript get the app straight away (no flash of the fallback); crawlers and previews read the fallback
if (!idx.includes('id="kf-js"')) idx = idx.replace("</head>", `    <script id="kf-js">document.documentElement.classList.add("js")</script><style>.js #root>main{display:none}</style>\n  </head>`);
const fallback = `<div id="root"><main style="font-family:system-ui,sans-serif;max-width:760px;margin:0 auto;padding:32px 20px;color:#102A43">
      <h1>Every sale. Every naira. On record.</h1>
      <p>KampusForce connects vendors with verified campus reps. Share products you'd recommend anyway: when the vendor confirms the sale, 80% of the commission is yours. No joining fees. Vendors fund commission upfront.</p>
      <p><a href="/signup">Create an account</a> · <a href="/students">For students</a> · <a href="/vendors">For vendors</a> · <a href="/how-it-works">How it works</a> · <a href="/faq">FAQ</a> · <a href="/spot-a-scam">Spot a scam</a></p>
    </main></div>`;
idx = idx.replace(/<div id="root">[\s\S]*?<\/div>(?=\s*<script type="module")/, fallback);
fs.writeFileSync(idxPath, idx);
console.log(`public pages: ${PAGES.length} + 404, sitemap (${urls.length} urls), robots.txt, index.html head; site ${SITE}`);
