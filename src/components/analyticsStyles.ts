export const analyticsStyles = `
.ga{min-width:0;color:#16463b;overflow-wrap:anywhere}
.ga h2,.ga-open>summary{font-weight:800;font-size:1.15rem;padding:1rem;color:white;background:#16463b;border-radius:1.35rem}
.ga h2 svg,.ga-open>summary svg{display:inline-block;vertical-align:middle;color:#ffbf72;margin-right:.35rem}
.ga-open>summary b{display:inline-block;background:#f6f4ea;color:#16463b;font-size:.9rem;padding:.4rem .8rem;border-radius:2rem;margin-left:.55rem}
.ga summary{cursor:pointer}
.ga-body{margin:1rem 0}
.ga-body p,.ga-support>p{margin:.6rem 0;font-size:.94rem;line-height:1.6;color:#465c50}
.ga-body summary{font-weight:650;padding:.45rem 0}
.ga-controls{display:flex;gap:.45rem;flex-wrap:wrap;margin:.6rem 0}
.ga-controls button,.ga-controls input,.ga-controls select{display:block;padding:.55rem .7rem;min-height:44px;border:1px solid #81968b;background:white;border-radius:.85rem;max-width:100%;width:100%;font-weight:600;color:#16463b}
.ga-controls label{flex:1 1 9rem;min-width:0;font-size:.9rem}
.ga-controls button{width:auto;cursor:pointer}
.ga-controls [aria-pressed=true]{background:#205948;color:white;text-decoration:underline;text-underline-offset:.24rem}
.ga-summary,.ga-body section{background:white;padding:clamp(.9rem,2vw,1.4rem);border-radius:1.35rem;margin-top:.9rem;border:1px solid #e6e2d8}
.ga-summary{background:#e3f0e7;border-color:#b8d8c8}
.ga-body progress{width:100%;accent-color:#286550;height:.8rem}
.ga-grid{display:grid;grid-template-columns:minmax(0,1fr)}
@media(min-width:800px){.ga-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:1rem}}
.ga-body h3{font-size:1.06rem;font-weight:800}
.ga-body svg{display:block;width:100%;max-width:420px;margin:1rem auto}
.ga-counts{display:flex;flex-wrap:wrap;gap:.3rem;text-align:center;font-size:.85rem}
.ga-counts div{flex:1 1 4rem;background:#f6f4ea;padding:.5rem .2rem;border-radius:.8rem}
.ga-counts b{display:block;font-size:1.2rem}
.ga-series,.ga-reflection{border-top:1px solid #dce5da;padding-top:.8rem;margin-top:.9rem;white-space:pre-wrap}
.ga-mood{display:grid;align-items:center;grid-template-columns:6.5rem minmax(0,1fr) auto;gap:.65rem;padding:.35rem 0}
.ga-tip{margin-top:1rem;background:#fff3e1;padding:1rem;border-radius:1rem}
.ga:has([aria-label="安全求助"]) .ga-tip{display:none}
.ga-support :is(select,textarea){max-width:100%;min-width:0}
`
