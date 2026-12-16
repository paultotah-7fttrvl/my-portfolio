const state = {
  associationRate: 199,
  vantaWeek: "citywide",
  historyStay: {},
  historyRate: {},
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
  const dana = DEALS[0].history.stays[0]
  const atSigned = bookingEconomics(dana, 195)
  const atFirstOffer = bookingEconomics(dana, 206)
  expectCheck("Dana 2023 profit", atSigned.profit, 32100)
  expectCheck("Dana 2023 ADR cents", Math.round(atSigned.hotelAdr * 100), 18940)
  expectCheck("Dana 2023 dollar of rate", atFirstOffer.profit - atSigned.profit, 1870)
  const blend = DEALS[0].history.stays[3]
  expectCheck("Dana 2026 blend", blend.signedRate, 214)
  expectCheck("Dana 2026 rooms", 150 * 198 + 12 * 414, 162 * 214)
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

function adrMoney(amount) {
  const rounded = Math.round(amount * 100) / 100
  return `$${rounded.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

function selectedStay(deal) {
  const stays = deal.history.stays
  return stays.find((stay) => stay.id === state.historyStay[deal.id]) || stays[0]
}

function selectedHistoryRate(deal, stay) {
  if (state.historyStay[deal.id] === stay.id && Number.isFinite(state.historyRate[deal.id])) {
    return state.historyRate[deal.id]
  }
  return stay.signedRate
}

function bookingEconomics(stay, rate) {
  const roomNights = stay.paidRoomNights
  const roomRevenue = roomNights * rate
  const profit = roomRevenue - roomNights * HOTEL.variableCost + stay.fbProfit + stay.rentalCollected
  const sold = roomNights + stay.otherRooms
  const hotelAdr = (roomRevenue + stay.otherRooms * stay.otherAdr) / sold
  return { profit, hotelAdr, perDollarProfit: roomNights, perDollarAdr: roomNights / sold }
}

function concessionLine(step) {
  const rental = step.rental === 0 ? "Meeting rental waived" : `Meeting rental ${money(step.rental)}`
  const spent = step.fbActual ? ` · spent ${money(step.fbActual)}` : ""
  return `F&B minimum ${money(step.fbMin)}${spent} · ${rental}`
}

function historyVersus(stay, rate) {
  const signed = bookingEconomics(stay, stay.signedRate)
  const now = bookingEconomics(stay, rate)
  if (rate === stay.signedRate) {
    return `This is the rate that signed. Each dollar the other way is ${money(stay.paidRoomNights)} of profit and ${adrMoney(signed.perDollarAdr)} of hotel ADR.`
  }
  const profitDelta = now.profit - signed.profit
  const moreOrLess = profitDelta < 0 ? "less" : "more"
  return `${money(rate)} would have been ${money(Math.abs(profitDelta))} ${moreOrLess} profit than the ${money(stay.signedRate)} that signed. Hotel ADR would have been ${adrMoney(now.hotelAdr)} instead of ${adrMoney(signed.hotelAdr)}.`
}

function historyBlock(deal) {
  const history = deal.history
  const stay = selectedStay(deal)
  const rate = selectedHistoryRate(deal, stay)
  const economics = bookingEconomics(stay, rate)
  const switcher = history.stays.length > 1
    ? `<div class="switch stay-switch" role="group" aria-label="Past meetings">${history.stays
        .map(
          (item) =>
            `<button type="button" data-deal="${esc(deal.id)}" data-stay="${esc(item.id)}" aria-pressed="${item.id === stay.id}">${esc(item.label)}</button>`,
        )
        .join("")}</div>`
    : ""
  const steps = stay.steps
    .map(
      (step) => `
        <li>
          <div class="path-top">
            <span>${esc(step.who)}</span>
            <b>${esc(step.rateLabel || money(step.rate))}</b>
          </div>
          <p>${esc(concessionLine(step))}</p>
          ${step.detail ? `<p class="quiet">${esc(step.detail)}</p>` : ""}
        </li>`,
    )
    .join("")
  const marks = stay.marks
    .map((mark) => {
      const span = stay.sliderMax - stay.sliderMin
      const left = ((mark.rate - stay.sliderMin) / span) * 100
      const align = left < 10 ? "start" : left > 90 ? "end" : "mid"
      return `<span class="h-tick ${align}" style="left:${left}%">${esc(mark.label)} ${money(mark.rate)}</span>`
    })
    .join("")
  const rentalNote = stay.rentalCollected === 0
    ? "Meeting rental stays waived."
    : `Meeting rental stays at ${money(stay.rentalCollected)}.`

  return `
    <section class="panel history">
      <p class="eyebrow">Who you’re replying to</p>
      <h2>${esc(history.title)}</h2>
      <p class="quiet">${esc(history.note)}</p>
      ${switcher}
      <h3 class="path-headline">${esc(stay.headline)}</h3>
      <ol class="path">${steps}</ol>
      <p class="insight">${esc(stay.insight)}</p>
      <div class="rate-lab">
        <div class="slider-head">
          <p class="eyebrow">If this rate had been different</p>
          <p class="slider-readout" data-bind="h-rate">${money(rate)}</p>
        </div>
        <label class="sr" for="history-slider">Signed rate</label>
        <input id="history-slider" type="range" min="${stay.sliderMin}" max="${stay.sliderMax}" step="1" value="${rate}" data-deal="${esc(deal.id)}" data-stay="${esc(stay.id)}" aria-valuetext="${money(rate)}">
        <div class="h-ticks" aria-hidden="true">${marks}</div>
        <div class="nets history-nets">
          <article>
            <p class="eyebrow">Profit on this booking</p>
            <p class="money history-money" data-bind="h-profit">${money(economics.profit, { sign: true })}</p>
          </article>
          <article>
            <p class="eyebrow">Hotel ADR those nights</p>
            <p class="money history-money" data-bind="h-adr">${adrMoney(economics.hotelAdr)}</p>
          </article>
        </div>
        <p data-bind="h-versus">${esc(historyVersus(stay, rate))}</p>
        <p class="quiet">${esc(stay.sliderNote || "The rooms stay as they were.")} Food profit stays at 30% of the ${money(stay.fbActual)} spent. ${rentalNote} The other ${stay.otherRooms.toLocaleString("en-US")} rooms sold those nights stay at ${adrMoney(stay.otherAdr)}. Only the group rate moves.</p>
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
    ${historyBlock(deal)}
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
    ${historyBlock(deal)}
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

function render(options = {}) {
  const id = currentId()
  if (!id) {
    state.associationRate = 199
    state.vantaWeek = "citywide"
    state.historyStay = {}
    state.historyRate = {}
    renderInbox()
    window.scrollTo(0, 0)
    return
  }
  const deal = dealById(id)
  if (deal.id === "vanta") renderVanta(deal)
  else renderTakeOrCounter(deal, deal.id === "association" ? state.associationRate : deal.calc.askRate)
  if (options.scroll === "history") {
    document.querySelector(".history")?.scrollIntoView()
    return
  }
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

function paintHistory(dealId) {
  const deal = dealById(dealId)
  const stay = selectedStay(deal)
  const rate = state.historyRate[dealId]
  const economics = bookingEconomics(stay, rate)
  const rateNode = document.querySelector("[data-bind='h-rate']")
  if (rateNode) rateNode.textContent = money(rate)
  const profitNode = document.querySelector("[data-bind='h-profit']")
  if (profitNode) profitNode.textContent = money(economics.profit, { sign: true })
  const adrNode = document.querySelector("[data-bind='h-adr']")
  if (adrNode) adrNode.textContent = adrMoney(economics.hotelAdr)
  const versusNode = document.querySelector("[data-bind='h-versus']")
  if (versusNode) versusNode.textContent = historyVersus(stay, rate)
  const slider = document.getElementById("history-slider")
  if (slider) slider.setAttribute("aria-valuetext", money(rate))
}

document.addEventListener("input", (event) => {
  if (event.target.id === "rate-slider") {
    state.associationRate = Number(event.target.value)
    paintAssociation()
    return
  }
  if (event.target.id === "history-slider") {
    const dealId = event.target.dataset.deal
    state.historyStay[dealId] = event.target.dataset.stay
    state.historyRate[dealId] = Number(event.target.value)
    paintHistory(dealId)
  }
})

document.addEventListener("click", async (event) => {
  const stayButton = event.target.closest("[data-stay]")
  if (stayButton) {
    const deal = dealById(stayButton.dataset.deal)
    const stay = deal.history.stays.find((item) => item.id === stayButton.dataset.stay)
    state.historyStay[deal.id] = stay.id
    state.historyRate[deal.id] = stay.signedRate
    render({ scroll: "history" })
    document.querySelector(`[data-stay="${stay.id}"]`)?.focus()
    return
  }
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
