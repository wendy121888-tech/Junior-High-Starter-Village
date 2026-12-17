// Scoped to the development journal. Keep the production stylesheet independent.
export const journalStyles = `
.jg{color:#16463b;overflow-wrap:anywhere}
.jg-layout,.jg-stack,.jg-pair{display:grid;gap:1rem;align-items:start;grid-template-columns:minmax(0,1fr)}
.jg-layout{margin:1rem 0}
.jg-pair{grid-template-columns:repeat(2,minmax(0,1fr))}
@media(min-width:900px){.jg-layout{grid-template-columns:repeat(2,minmax(0,1fr))}}
.jg-card,.jg dialog{background:white;border:1px solid #e6e2d8;border-radius:1.5rem;padding:clamp(.85rem,2vw,1.4rem);color:inherit;min-width:0}
.jg-card h3,.jg dialog h3,.jg>.jg-line h2{font-weight:800;font-size:1.1rem}
.jg-line{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:.4rem}
.jg-card p,.jg-card small,.jg dialog p,.jg dialog small{display:block;color:#526158;font-size:.9rem;margin:.35rem 0;white-space:pre-wrap}
.jg-card details,.jg-row{border-top:1px solid #e1e8df;margin-top:.7rem;padding-top:.5rem}
.jg-card summary{cursor:pointer;font-weight:750;padding:.7rem .25rem}
.jg-card summary span{float:right;color:#22654e;font-size:.88rem}
.jg-card button,.jg dialog button{min-height:44px;font-weight:700;padding:.5rem .75rem;border-radius:1rem;cursor:pointer;font-size:.92rem}
.jg-card button:hover,.jg dialog button:hover{background:#f6f4ea;color:#16463b}
.jg .jg-primary{background:#205948;color:white}
.jg-choice{display:flex;align-items:flex-start;text-align:left;gap:.65rem;width:100%;margin:.25rem 0}
.jg-choice>span:first-child{font-size:1.2rem;line-height:1.3}
.jg-choice small{font-weight:400}
.jg-choice[aria-pressed=true],.jg-moods label:has(:checked){background:#e4f4e9;box-shadow:inset 0 0 0 2px #2e6f5e}
.jg-row strong{display:block;white-space:pre-wrap}.jg-row b{font-size:1.12rem;color:#24604c}.jg-card h3{letter-spacing:.03em}
.jg-row button{margin:.35rem .4rem 0 0;background:#f6f4ea}
.jg dialog{margin:auto;width:min(30rem,94vw);max-height:90dvh;overflow:auto}
.jg dialog::backdrop{background:#122f2ab3}
.jg dialog form{display:grid;gap:.8rem}
.jg dialog form label,.jg dialog form fieldset{min-width:0;font-weight:600}
.jg dialog form :is(input:not([type=checkbox]),select,textarea){display:block;min-width:0;width:100%;font:inherit;font-weight:400;padding:.6rem;border:1px solid #75857b;border-radius:.75rem;margin-top:.3rem;background:white}
.jg dialog form input[type=checkbox]{accent-color:#16463b;width:1rem;height:1rem}
.jg-moods{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.4rem;margin-top:.5rem}
.jg-moods label{cursor:pointer;text-align:center;border-radius:1rem;padding:.45rem .1rem;background:#f6f4ea;font-size:.88rem}
.jg-moods span{display:block;font-size:1.45rem}
.jg dialog [role=alert]{color:#963916}
`
