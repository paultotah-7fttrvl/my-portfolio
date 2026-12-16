const state = {
  associationRate: 199,
  vantaWeek: "citywide",
}

const CHECKS = []

function money(amount, { sign = false } = {}) {
  const rounded = Math.round(amount)
  const body = Math.abs(rounded).toLocaleString("en-US")
  if (rounded < 0) return `−$${body}`
  if (sign && rounded > 0) return `+$${body}`
  return `$${body}`
}

function packageNet({ roomNights, rate, commissionRate, fbProfit, displacement }) {
  const revenue = roomNights * rate
  const variable = roomNights * HOTEL.variableCost
  const commission = revenue * commissionRate
  const net = revenue - variable - commission + fbProfit - displacement
  return { revenue, variable, commission, fbProfit, displacement, net }
}

function walkAwayRate({ roomNights, commissionRate, fbProfit, displacement }) {
  const variable = HOTEL.variableCost
  return (variable + (displacement - fbProfit) / roomNights) / (1 - commissionRate)
}

function expectCheck(name, actual, expected) {
  if (Math.round(actual) !== expected) {
    CHECKS.push(`${name} is ${Math.round(actual)}, expected ${expected}`)
  }
}

function runChecks() {
  const meridian = DEALS[0].calc
  const association = DEALS[1].calc
  const vanta = DEALS[2].calc
  const later = DEALS[2].weeks.later
  expectCheck(
    "Meridian net",
    packageNet({ ...meridian, rate: meridian.askRate, fbProfit: meridian.askFbProfit }).net,
    36000,
  )
  expectCheck(
    "Association ask",
    packageNet({ ...association, rate: association.askRate, fbProfit: association.askFbProfit }).net,
    20092,
  )
  expectCheck(
    "Association reply",
    packageNet({ ...association, rate: 199, fbProfit: association.replyFbProfit }).net,
    35212,
  )
  expectCheck(
    "Vanta ask",
    packageNet({ ...vanta, rate: vanta.askRate, fbProfit: vanta.askFbProfit }).net,
    -20200,
  )
  expectCheck(
    "Vanta walk-away",
    walkAwayRate({ ...vanta, fbProfit: vanta.askFbProfit }),
    316,
  )
  expectCheck(
    "Vanta later week",
    packageNet({ ...vanta, rate: vanta.askRate, fbProfit: vanta.askFbProfit, displacement: later.displacement }).net,
    56200,
  )
}

function esc(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
}

function currentId() {
  const id = location.hash.replace(/^#/, "")
  if (!id || id === "inbox") return null
  return DEALS.some((deal) => deal.id === id) ? id : null
}

function dealById(id) {
  return DEALS.find((deal) => deal.id === id)
}

function band(rate) {
  if (rate < 185) return { tone: "under", label: "Under the floor" }
  if (rate <= 194) return { tone: "short", label: "Above the floor, under what they sign" }
  if (rate <= 210) return { tone: "in", label: "In range" }
  return { tone: "over", label: "Outside what this kind of buyer signs" }
}

function versusAsk(gap) {
  const body = money(Math.abs(gap))
  if (gap > 0) return `${body} more than accepting their ask`
  if (gap < 0) return `${body} less than accepting their ask`
  return "The same net as accepting their ask"
}

function associationDraft(rate) {
  return `Chris,\n\nThanks for sending the chapter meeting. Here is what we can do for April 16–19.\n\n${money(rate)} a night. Attrition allowance 20%. Cutoff 21 days out. Food and beverage minimum $28,000. The general session is complimentary, and breakout rooms are at the published rental. One complimentary room per 50. Your commission stays at 10%.\n\nThe general session is the concession we can make.\n\nRiley Okada\nSales Manager, The Hartwell`
}

function stanceClass(stance) {
  return stance.toLowerCase()
}

function termRows(terms, { bindRate = false } = {}) {
  return terms
    .map((term, index) => {
      const rateRow = bindRate && index === 0
      const changed = term[2] ? " changed" : ""
      const value = rateRow
        ? `<b data-bind="reply-rate">${esc(money(state.associationRate))}</b>`
        : `<b>${esc(term[1])}</b>`
      const mark = rateRow
        ? `<span class="change" data-bind="rate-change">${state.associationRate === 159 ? "" : "Change"}</span>`
        : term[2] ? `<span class="change">Change</span>` : ""
      return `<div class="term${changed}"><span>${esc(term[0])}</span><span class="term-value">${mark}${value}</span></div>`
    })
    .join("")
}

function historyBlock(history) {
  const head = history.columns.map((column) => `<th>${esc(column)}</th>`).join("")
  const body = history.rows
    .map((row) => `<tr>${row.map((cell) => `<td>${esc(cell)}</td>`).join("")}</tr>`)
    .join("")
  return `
    <section class="panel">
      <p class="eyebrow">Who you’re replying to</p>
      <h2>${esc(history.title)}</h2>
      <p class="quiet">${esc(history.note)}</p>
      <div class="table-wrap">
        <table>
          <thead><tr>${head}</tr></thead>
          <tbody>${body}</tbody>
        </table>
      </div>
    </section>`
}

function nightBlock(nights, note) {
  const cards = nights.length
    ? `<div class="nights">${nights
        .map(
          (night) => `
          <article>
            <h3>${esc(night[0])}</h3>
            <p>${esc(night[1])}</p>
            <p>${esc(night[2])} · BAR ${esc(night[3])}</p>
          </article>`,
        )
        .join("")}</div>`
    : ""
  return `
    <section class="panel">
      <p class="eyebrow">These dates</p>
      ${cards}
      <p class="quiet">${esc(note)}</p>
    </section>`
}

function calcLines(title, result, spendNote) {
  return `
    <div class="calc-col">
      <h3>${esc(title)}</h3>
      <p>Room revenue <b>${money(result.revenue)}</b></p>
      <p>Variable cost <b>${money(result.variable)}</b></p>
      <p>Commission <b>${money(result.commission)}</b></p>
      <p>F&amp;B profit <b>${money(result.fbProfit)}</b>${spendNote}</p>
      <p>Displacement <b>${money(result.displacement)}</b></p>
      <p class="calc-net">Net <b>${money(result.net, { sign: true })}</b></p>
    </div>`
}

function shell(title, main) {
  document.title = title
  const checks = CHECKS.length
    ? `<p class="checks">${CHECKS.map(esc).join("<br>")}</p>`
    : ""
  document.getElementById("app").innerHTML = `
    <header class="top">
      <div>
        <p class="wordmark">Bid Desk</p>
        <p class="hotel">${esc(HOTEL.name)} · ${HOTEL.rooms} rooms · ${esc(HOTEL.city)}</p>
      </div>
      <div class="whoami">
        <p>Riley Okada · Sales manager</p>
        <p class="sample">Sample hotel. Sample accounts. No live data.</p>
      </div>
    </header>
    ${checks}
    <main>${main}</main>`
}

function renderInbox() {
  const cards = DEALS.map((deal) => `
    <li>
      <a class="card" href="#${deal.id}">
        <span class="badge ${stanceClass(deal.stance)}">${esc(deal.stance)}</span>
        <span class="card-copy">
          <span class="account">${esc(deal.account)}</span>
          <span class="meeting">${esc(deal.meeting)}</span>
          <span class="meta">${esc(deal.datesLabel)} · Peak ${deal.peak} · Asked ${money(deal.askedRate)}</span>
          <span class="reason">${esc(deal.reason)}</span>
        </span>
      </a>
    </li>`).join("")

  shell("Today’s replies — Bid Desk", `
    <p class="eyebrow">The Hartwell</p>
    <h1>Today’s replies</h1>
    <p class="lede">Three group RFPs need an answer. The badge is a recommendation on the business. You still write the email.</p>
    <ul class="inbox">${cards}</ul>`)
}

function renderTakeOrCounter(deal, replyRate) {
  const ask = packageNet({
    ...deal.calc,
    rate: deal.calc.askRate,
    fbProfit: deal.calc.askFbProfit,
  })
  const reply = packageNet({
    ...deal.calc,
    rate: replyRate,
    fbProfit: deal.calc.replyFbProfit,
  })
  const info = deal.id === "association" ? band(replyRate) : null
  const bandLabel = info
    ? (replyRate === 199 ? `${info.label} · recommended` : info.label)
    : ""
  const draft = deal.id === "association" ? associationDraft(replyRate) : deal.draft
  const draftNote = deal.id === "association"
    ? (replyRate === 199
      ? "This is the reply to send."
      : "The recommended rate is still $199. This draft follows the slider.")
    : "This is the reply to send."

  const slider = deal.id === "association" ? `
    <section class="panel slider-panel">
      <div class="slider-head">
        <p class="eyebrow">Try a rate</p>
        <p class="slider-readout" data-bind="slider-readout">${money(replyRate)}</p>
      </div>
      <label class="sr" for="rate-slider">Reply rate</label>
      <input id="rate-slider" type="range" min="159" max="230" step="1" value="${replyRate}" aria-valuetext="${esc(money(replyRate))}, ${esc(bandLabel)}">
      <div class="ticks" aria-hidden="true">
        <span class="tick ask">$159 their ask</span>
        <span class="tick floor">$185 floor</span>
        <span class="tick sign">They sign $195–$210</span>
        <span class="tick high">$230</span>
      </div>
      <p class="band" data-bind="band" data-tone="${info.tone}">${esc(bandLabel)}</p>
      <p class="quiet">The slider changes the rate only. Attrition, cutoff, the food minimum, and space stay on the recommended package, so this is not a replay of their $159 ask.</p>
    </section>` : ""

  const askSpend = ` · 30% of ${money(deal.calc.askFbSpend)} expected spend`
  const replySpend = ` · 30% of ${money(deal.calc.replyFbSpend)} expected spend`
  const replyCalcTitle = deal.id === "association" ? "Your reply" : "Recommended package"

  shell(`${deal.stance} · ${deal.account} — Bid Desk`, `
    <a class="back" href="#inbox">Today’s replies</a>
    <p class="eyebrow">${esc(deal.account)}</p>
    <h1 class="stance ${stanceClass(deal.stance)}">${esc(deal.stance)}</h1>
    <p class="lede">${esc(deal.reason)}</p>
    <p class="meta-line">${esc(deal.planner)} · ${esc(deal.plannerType)} · ${esc(deal.confidence)} confidence</p>
    <p class="meta-line">${esc(deal.closeLabel)} · Floor ${money(deal.floor)} · ${esc(deal.datesLabel)}</p>
    <p class="meta-line">${esc(deal.blockNote)}</p>
    <section class="packages">
      <article class="panel">
        <p class="eyebrow">Their ask</p>
        <h2>${esc(deal.meeting)}</h2>
        ${termRows(deal.askTerms)}
      </article>
      <article class="panel">
        <p class="eyebrow">Recommended package</p>
        <h2>${esc(deal.replyNote)}</h2>
        ${termRows(deal.replyTerms, { bindRate: deal.id === "association" })}
      </article>
    </section>
    ${slider}
    <section class="nets">
      <article class="panel">
        <p class="eyebrow">Net at their ask</p>
        <p class="money${ask.net < 0 ? " negative" : ""}">${money(ask.net, { sign: true })}</p>
        <p class="quiet">Displacement ${money(ask.displacement)}</p>
      </article>
      <article class="panel">
        <p class="eyebrow">Net at this reply</p>
        <p class="money${reply.net < 0 ? " negative" : ""}" data-bind="reply-net">${money(reply.net, { sign: true })}</p>
        <p class="quiet" data-bind="gap">${deal.id === "association" ? esc(versusAsk(reply.net - ask.net)) : "Same package as their ask."}</p>
      </article>
    </section>
    ${deal.floorReason ? `<p class="quiet floor-reason">${esc(deal.floorReason)}</p>` : ""}
    ${nightBlock(deal.nights, deal.nightNote)}
    ${historyBlock(deal.history)}
    <section class="panel unaided">
      <p class="eyebrow">Without this</p>
      <p>${esc(deal.unaided)}</p>
    </section>
    <section class="panel">
      <div class="draft-head">
        <p class="eyebrow">Reply draft</p>
        <button type="button" data-copy>Copy reply</button>
      </div>
      <p class="quiet" data-bind="draft-note">${esc(draftNote)}</p>
      <pre class="draft" data-bind="draft">${esc(draft)}</pre>
    </section>
    <details class="calc">
      <summary>How this is calculated</summary>
      <div class="calc-body">
        <p>Net = room revenue − variable cost − commission + food-and-beverage profit − displacement. Variable cost is $45 a room night. A room is displaced when forecast rooms sold plus this group’s rooms exceed ${HOTEL.rooms}. Comp rooms don’t swing these three decisions, so they are left out of the net.</p>
        <div class="calc-grid">
          ${calcLines("Their ask", ask, askSpend)}
          <div class="calc-col">
            <h3>${replyCalcTitle}</h3>
            <p>Room revenue <b data-bind="calc-revenue">${money(reply.revenue)}</b> <span data-bind="calc-revenue-note">· ${deal.calc.roomNights} × ${money(replyRate)}</span></p>
            <p>Variable cost <b>${money(reply.variable)}</b></p>
            <p>Commission <b data-bind="calc-commission">${money(reply.commission)}</b></p>
            <p>F&amp;B profit <b>${money(reply.fbProfit)}</b>${replySpend}</p>
            <p>Displacement <b>${money(reply.displacement)}</b></p>
            <p class="calc-net">Net <b data-bind="calc-net">${money(reply.net, { sign: true })}</b></p>
          </div>
        </div>
      </div>
    </details>`)
}

function renderVanta(deal) {
  const week = deal.weeks[state.vantaWeek]
  const ask = packageNet({
    ...deal.calc,
    rate: deal.calc.askRate,
    fbProfit: deal.calc.askFbProfit,
    displacement: week.displacement,
  })
  const walkAway = Math.round(walkAwayRate({
    ...deal.calc,
    fbProfit: deal.calc.askFbProfit,
    displacement: deal.weeks.citywide.displacement,
  }))
  const second = week.noPackage
    ? `<article class="panel">
        <p class="eyebrow">Walk-away rate</p>
        <p class="money">${money(walkAway)}</p>
        <p class="quiet">No package clears. Their ceiling is $275, and nothing sits between $275 and ${money(walkAway)}.</p>
      </article>`
    : `<article class="panel">
        <p class="eyebrow">Net at the recommendation</p>
        <p class="money">${money(ask.net, { sign: true })}</p>
        <p class="quiet">Take their ask. Same rate, the following week.</p>
      </article>`
  const replyCard = week.noPackage
    ? `<article class="panel">
        <p class="eyebrow">Recommended package</p>
        <h2>No package clears these dates.</h2>
        <p class="quiet">Don’t counter at $249 with friendlier concessions. Offer May 12–15 at $249 and take that week.</p>
      </article>`
    : `<article class="panel">
        <p class="eyebrow">Recommended package</p>
        <h2>Same as their ask. Say yes.</h2>
        ${termRows(deal.askTerms)}
      </article>`

  shell(`${week.stance} · ${deal.account} — Bid Desk`, `
    <a class="back" href="#inbox">Today’s replies</a>
    <p class="eyebrow">${esc(deal.account)}</p>
    <h1 class="stance ${stanceClass(week.stance)}">${esc(week.stance)}</h1>
    <p class="lede">${esc(week.reason)}</p>
    <div class="switch" role="group" aria-label="Dates">
      <button type="button" data-week="citywide" aria-pressed="${state.vantaWeek === "citywide"}">May 5–8</button>
      <button type="button" data-week="later" aria-pressed="${state.vantaWeek === "later"}">May 12–15</button>
    </div>
    <p class="switch-note">Same group. Same rate. Different week.</p>
    <p class="meta-line">${esc(deal.planner)} · ${esc(deal.plannerType)} · ${esc(deal.confidence)} confidence</p>
    <p class="meta-line">${esc(week.closeLabel)} · Floor ${money(week.floor)} · ${esc(week.datesLabel)}</p>
    <p class="meta-line">${esc(deal.blockNote)}</p>
    <section class="packages">
      <article class="panel">
        <p class="eyebrow">Their ask</p>
        <h2>${esc(deal.meeting)}</h2>
        ${termRows(deal.askTerms)}
      </article>
      ${replyCard}
    </section>
    <section class="nets">
      <article class="panel">
        <p class="eyebrow">Net at their ask</p>
        <p class="money${ask.net < 0 ? " negative" : ""}">${money(ask.net, { sign: true })}</p>
        <p class="quiet">Displacement ${money(ask.displacement)}</p>
      </article>
      ${second}
    </section>
    ${nightBlock(week.nights, week.nightNote)}
    ${historyBlock(deal.history)}
    <section class="panel unaided">
      <p class="eyebrow">Without this</p>
      <p>${esc(deal.unaided)}</p>
    </section>
    <section class="panel">
      <div class="draft-head">
        <p class="eyebrow">Reply draft</p>
        <button type="button" data-copy>Copy reply</button>
      </div>
      <p class="quiet">This is the reply to send.</p>
      <pre class="draft" data-draft>${esc(week.draft)}</pre>
    </section>
    <details class="calc">
      <summary>How this is calculated</summary>
      <div class="calc-body">
        <p>Net = room revenue − variable cost − commission + food-and-beverage profit − displacement. Variable cost is $45 a room night. A room is displaced when forecast rooms sold plus this group’s rooms exceed ${HOTEL.rooms}. Expected food spend on this offsite is ${money(deal.calc.askFbSpend)}, so food profit is ${money(deal.calc.askFbProfit)}. There is no commission.</p>
        ${calcLines(week.noPackage ? "Their ask, citywide week" : "Their ask, the following week", ask, "")}
        ${week.noPackage ? `<p>Net reaches zero at about ${money(walkAway)}. Their likely ceiling is $275. There is no rate they will sign that clears these dates.</p>` : ""}
      </div>
    </details>`)
}

function render() {
  const id = currentId()
  if (!id) {
    state.associationRate = 199
    state.vantaWeek = "citywide"
    renderInbox()
    window.scrollTo(0, 0)
    return
  }
  const deal = dealById(id)
  if (deal.id === "vanta") renderVanta(deal)
  else renderTakeOrCounter(deal, deal.id === "association" ? state.associationRate : deal.calc.askRate)
  window.scrollTo(0, 0)
}

function paintAssociation() {
  const deal = dealById("association")
  const rate = state.associationRate
  const ask = packageNet({ ...deal.calc, rate: deal.calc.askRate, fbProfit: deal.calc.askFbProfit })
  const reply = packageNet({ ...deal.calc, rate, fbProfit: deal.calc.replyFbProfit })
  const info = band(rate)
  const label = rate === 199 ? `${info.label} · recommended` : info.label

  document.querySelectorAll("[data-bind='reply-rate']").forEach((node) => {
    node.textContent = money(rate)
  })
  const rateChange = document.querySelector("[data-bind='rate-change']")
  if (rateChange) rateChange.textContent = rate === 159 ? "" : "Change"
  const netNode = document.querySelector("[data-bind='reply-net']")
  if (netNode) {
    netNode.textContent = money(reply.net, { sign: true })
    netNode.classList.toggle("negative", reply.net < 0)
  }
  const bandNode = document.querySelector("[data-bind='band']")
  if (bandNode) {
    bandNode.textContent = label
    bandNode.dataset.tone = info.tone
  }
  const gapNode = document.querySelector("[data-bind='gap']")
  if (gapNode) gapNode.textContent = versusAsk(reply.net - ask.net)
  const noteNode = document.querySelector("[data-bind='draft-note']")
  if (noteNode) {
    noteNode.textContent = rate === 199
      ? "This is the reply to send."
      : "The recommended rate is still $199. This draft follows the slider."
  }
  const draftNode = document.querySelector("[data-bind='draft']")
  if (draftNode) draftNode.textContent = associationDraft(rate)
  const revenueNode = document.querySelector("[data-bind='calc-revenue']")
  if (revenueNode) revenueNode.textContent = money(reply.revenue)
  const revenueNote = document.querySelector("[data-bind='calc-revenue-note']")
  if (revenueNote) revenueNote.textContent = `· ${deal.calc.roomNights} × ${money(rate)}`
  const commissionNode = document.querySelector("[data-bind='calc-commission']")
  if (commissionNode) commissionNode.textContent = money(reply.commission)
  const calcNet = document.querySelector("[data-bind='calc-net']")
  if (calcNet) calcNet.textContent = money(reply.net, { sign: true })
  const readout = document.querySelector("[data-bind='slider-readout']")
  if (readout) readout.textContent = money(rate)
  const slider = document.getElementById("rate-slider")
  if (slider) slider.setAttribute("aria-valuetext", `${money(rate)}, ${label}`)
}

document.addEventListener("input", (event) => {
  if (event.target.id !== "rate-slider") return
  state.associationRate = Number(event.target.value)
  paintAssociation()
})

document.addEventListener("click", async (event) => {
  const weekButton = event.target.closest("[data-week]")
  if (weekButton) {
    state.vantaWeek = weekButton.dataset.week
    render()
    document.querySelector(`[data-week="${state.vantaWeek}"]`)?.focus()
    return
  }
  const copyButton = event.target.closest("[data-copy]")
  if (!copyButton) return
  const text = document.querySelector("[data-draft], [data-bind='draft']")?.innerText ?? ""
  try {
    await navigator.clipboard.writeText(text)
    copyButton.textContent = "Copied"
    window.setTimeout(() => {
      if (copyButton.isConnected) copyButton.textContent = "Copy reply"
    }, 1600)
  } catch {
    copyButton.textContent = "Select the reply and copy"
  }
})

window.addEventListener("hashchange", render)

runChecks()
render()
