// Draws assets/stats.svg from GitHub's own numbers. Runs by itself in Actions (see .github/workflows); by hand: GITHUB_TOKEN=$(gh auth token) node stats.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const USER = "FUNGI432", LIME = "#c6ff00", W = 1220, H = 540, PAD = 36, START = 2.4; // START: seconds until the drop sets off
const QUERY = `query($u:String!){user(login:$u){createdAt
  contributionsCollection{contributionCalendar{totalContributions weeks{contributionDays{date weekday contributionCount}}}}
  repositories(first:100,ownerAffiliations:OWNER,isFork:false,privacy:PUBLIC){totalCount nodes{languages(first:10){edges{size node{name}}}}}}}`;

export function summarise(user, now = new Date()) {
  const { totalContributions, weeks } = user.contributionsCollection.contributionCalendar;
  const sizes = {};
  for (const r of user.repositories.nodes) { // each repo counts once, so one huge generated file cannot win
    const all = r.languages.edges.reduce((s, e) => s + e.size, 0);
    for (const e of r.languages.edges) sizes[e.node.name] = (sizes[e.node.name] ?? 0) + e.size / all;
  }
  const sum = Object.values(sizes).reduce((a, b) => a + b, 0) || 1;
  return {
    days: Math.floor((now - new Date(user.createdAt)) / 864e5), total: totalContributions, repos: user.repositories.totalCount, weeks,
    active: weeks.flatMap((w) => w.contributionDays).filter((d) => d.contributionCount).length,
    languages: Object.entries(sizes).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([name, s]) => ({ name, share: s / sum })),
  };
}

// one drop of ink visits every active day in order, and each day swells as it passes
export function walk(stops, speed = 230) {
  if (stops.length < 2) return { css: "", seconds: 0, at: [] };
  const at = [0]; stops.slice(1).forEach((p, i) => at.push(at[i] + Math.max(0.3, Math.hypot(p.x - stops[i].x, p.y - stops[i].y) / speed)));
  const seconds = at.at(-1) + 1.6, pc = (t) => `${((t / seconds) * 100).toFixed(2)}%`, to = (p, k) => `transform:translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) scale(${k})`;
  const steps = stops.map((p, i) => `${pc(at[i] + 0.4)}{${to(p, 1)}}`);
  return { seconds, at, css: `@keyframes walk{0%{${to(stops[0], 0)}}${steps.join("")}${pc(at.at(-1) + 1.2)},to{${to(stops.at(-1), 0)}}}` };
}

export function draw(s, font) {
  const n = (x) => x.toLocaleString("en-US"), step = (W - PAD * 2) / s.weeks.length, col = (W - PAD * 2) / 4;
  const numbers = [[s.days, "days on GitHub"], [s.total, "contributions in a year"], [s.active, "active days in a year"], [s.repos, "public repos"]];
  const spot = (x, d) => ({ x: PAD + step * (x + 0.5), y: 212 + d.weekday * step });
  const trip = walk(s.weeks.flatMap((w, x) => w.contributionDays.filter((d) => d.contributionCount).map((d) => spot(x, d)))); let visit = 0;
  const dots = s.weeks.flatMap((w, x) => w.contributionDays.map((d) => {
    const r = d.contributionCount ? Math.min(15, 7.5 + Math.sqrt(d.contributionCount) * 2) : 3;
    const p = spot(x, d), swell = d.contributionCount && trip.seconds ? `,${(START + trip.at[visit++] + 0.4 - trip.seconds * 0.02).toFixed(2)}s` : "";
    return `<circle class="${d.contributionCount ? "on" : "off"}" data-day="${d.date}" data-n="${d.contributionCount}" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${r.toFixed(1)}" style="animation-delay:${x * 25}ms${swell}"/>`;
  }));
  let x = PAD; const span = W - PAD * 2, shown = s.languages.reduce((a, l) => a + l.share, 0) || 1;
  const bars = s.languages.map((l) => { const w = (l.share / shown) * span, at = x; x += w; return `<rect x="${at.toFixed(1)}" y="440" width="${Math.max(4, w - 10).toFixed(1)}" height="22" rx="11"/><text class="label" x="${at.toFixed(1)}" y="496">${l.name.replace(/[<&]/g, "")}</text>`; });
  const text = `${numbers.map(([v, l]) => `${n(v)} ${l}`).join(", ")}. Languages: ${s.languages.map((l) => l.name).join(", ")}.`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${text}">
<style>
@font-face{font-family:Big;src:url(data:font/woff2;base64,${font("600-italic")})}
@font-face{font-family:Small;src:url(data:font/woff2;base64,${font("500-normal")})}
.num{font:92px Big,sans-serif;letter-spacing:-3px}.label{font:24px Small,sans-serif}
circle{transform-box:fill-box;transform-origin:center;animation:drop .7s cubic-bezier(.3,1.6,.5,1) both}.off{opacity:.5}
.on{animation:drop .7s cubic-bezier(.3,1.6,.5,1) both,swell ${trip.seconds.toFixed(2)}s ease-in-out infinite}
#walker{transform-box:view-box;transform-origin:0 0;animation:walk ${trip.seconds.toFixed(2)}s ease-in-out ${START}s infinite both}
@keyframes drop{from{transform:scale(0)}}@keyframes swell{0%,5%,to{transform:scale(1)}2%{transform:scale(1.45)}}
${trip.css}
@media (prefers-reduced-motion:reduce){circle,.on{animation:none}#walker{display:none}}
</style>
<filter id="ink" x="0" y="0" width="100%" height="100%" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="4.5"/><feColorMatrix values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 22 -9"/></filter>
<rect width="${W}" height="${H}"/>
<g fill="${LIME}">
${numbers.map(([v, l], i) => `<text class="num" x="${PAD - 4 + col * i}" y="112">${n(v)}</text><text class="label" x="${PAD + col * i}" y="150">${l}</text>`).join("\n")}
<g>${dots.filter((d) => d.includes('"off"')).join("")}</g>
<g id="blots" filter="url(#ink)">${dots.filter((d) => d.includes('"on"')).join("")}<g id="walker"${trip.seconds ? "" : ' display="none"'}><circle r="10" style="animation:none"/></g></g>
${bars.join("\n")}
</g>
</svg>
`;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const res = await fetch("https://api.github.com/graphql", { method: "POST", headers: { authorization: `bearer ${process.env.GITHUB_TOKEN}`, "user-agent": USER }, body: JSON.stringify({ query: QUERY, variables: { u: USER } }) });
  const { data, errors } = await res.json();
  if (!data?.user) throw new Error(`GitHub gave no data (${res.status}): ${JSON.stringify(errors)}`); // stop here, so yesterday's picture stays
  writeFileSync("assets/stats.svg", draw(summarise(data.user), (f) => readFileSync(`fonts/barlow-${f}.woff2`).toString("base64")));
}
