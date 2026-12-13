import { chromium } from "playwright";
const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM });
const routes = ["#/","#/services","#/providers/gulfside","#/plan","#/book?service=house-cleaning&zip=33904","#/requests","#/requests/R-1047","#/requests/R-1048","#/requests/R-1044","#/requests/R-1046","#/requests/R-1038","#/requests/R-1035","#/requests/R-1032","#/requests/R-1041","#/requests/R-1027","#/requests/R-1030","#/checkout/R-1048","#/signin","#/early-access?kind=waitlist&zip=33924","#/compare"];
for (const w of [320, 390]) {
  const p = await b.newPage({ viewport: { width: w, height: 844 } });
  const audit = async (label) => {
    const r = await p.evaluate(() => {
      const de = document.documentElement; const vw = de.clientWidth;
      const wide = [...document.querySelectorAll("main *")].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.right > vw + 1 && !e.closest('[aria-hidden=true]'); }).slice(0, 3).map(e => e.tagName + "." + e.className + "#" + e.id + " r=" + Math.round(e.getBoundingClientRect().right));
      const small = [...document.querySelectorAll("main a, main button, main select, main input, main summary")].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height < 43 && !(e.tagName === "A" && getComputedStyle(e).display === "inline") && e.type !== "checkbox" && e.type !== "radio" && !e.closest('[aria-hidden=true]'); }).map(e => (e.textContent || e.id).trim().slice(0, 30) + ":" + Math.round(e.getBoundingClientRect().height));
      return { over: de.scrollWidth - vw, wide, small: [...new Set(small)].slice(0, 8) };
    });
    if (r.over > 0 || r.small.length) console.log(w, label, JSON.stringify(r));
  };
  for (const r of routes) { await p.goto("http://127.0.0.1:4173/" + r); await p.waitForTimeout(700); await audit(r); }
  // details + review steps
  await p.goto("http://127.0.0.1:4173/#/book?service=house-cleaning&zip=33904"); await p.waitForTimeout(900);
  await p.evaluate(() => { const d = JSON.parse(sessionStorage.getItem("mm-proto-draft-v1")); d.step = "details"; sessionStorage.setItem("mm-proto-draft-v1", JSON.stringify(d)); }); await p.reload(); await p.waitForTimeout(900); await audit("details");
  await p.evaluate(() => { const d = JSON.parse(sessionStorage.getItem("mm-proto-draft-v1")); d.step = "review"; sessionStorage.setItem("mm-proto-draft-v1", JSON.stringify(d)); }); await p.reload(); await p.waitForTimeout(900); await audit("review");
  await p.close();
}
await b.close();
