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

function currentLookId() {
  const id = location.hash.replace(/^#/, "")
  if (!id.startsWith("look-")) return null
  const dealId = id.slice("look-".length)
  return DEALS.some((deal) => deal.id === dealId) ? dealId : null
}

function currentId() {
  const id = location.hash.replace(/^#/, "")
  if (!id || id === "inbox" || id.startsWith("look-")) return null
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

function stepValue(steps, pick) {
  let carried = 0
  return steps.map((step) => {
    const value = pick(step)
    if (value != null) carried = value
    return carried
  })
}

function stepLabels(steps) {
  return steps.map((step, index) => {
    if (index === steps.length - 1) return "Signed"
    if (step.rateLabel) return "No counter"
    if (/first offer/i.test(step.who)) return "First offer"
    if (/second offer|afternoon/i.test(step.who)) return "Next offer"
    if (/asked/i.test(step.who)) return "Asked"
    return "Counter"
  })
}

function chartScale(values, floorAtZero) {
  const max = Math.max(...values)
  const min = Math.min(...values)
  if (floorAtZero) return { yMin: 0, yMax: Math.max(max * 1.2, 1) }
  const pad = Math.max((max - min) * 0.35, max * 0.06)
  return { yMin: min - pad, yMax: max + pad }
}

function axisLabel(value, yMax) {
  if (yMax >= 10000) return `$${Math.round(value / 1000)}k`
  return money(Math.round(value))
}

function lineChart({ title, solidName, dashedName, categories, solid, dashed, floorAtZero, tips, zeroLabel, note }) {
  const width = 640
  const height = 210
  const pad = { l: 64, r: 16, t: 28, b: 48 }
  const spoken = (value) => (value === 0 && zeroLabel ? zeroLabel : money(value))
  const all = dashed ? [...solid, ...dashed] : solid
  const { yMin, yMax } = chartScale(all, floorAtZero)
  const innerW = width - pad.l - pad.r
  const innerH = height - pad.t - pad.b
  const xAt = (index) => pad.l + (categories.length === 1 ? innerW / 2 : (index / (categories.length - 1)) * innerW)
  const yAt = (value) => pad.t + (1 - (value - yMin) / (yMax - yMin)) * innerH
  const ticks = [0, 1, 2].map((i) => yMin + ((yMax - yMin) * i) / 2)
  const grid = ticks
    .map((tick) => {
      const y = yAt(tick).toFixed(1)
      return `<line x1="${pad.l}" y1="${y}" x2="${width - pad.r}" y2="${y}" stroke="#e0d6c8"></line>
        <text x="${pad.l - 8}" y="${y}" text-anchor="end" dominant-baseline="middle">${esc(axisLabel(tick, yMax))}</text>`
    })
    .join("")
  const poly = (values, klass) =>
    values
      ? `<polyline class="${klass}" points="${values.map((value, index) => `${xAt(index).toFixed(1)},${yAt(value).toFixed(1)}`).join(" ")}"></polyline>`
      : ""
  const dotTip = (name, index, value) => {
    if (tips?.[index] && name === solidName) return tips[index]
    if (dashed && name === solidName && Math.abs(solid[index] - dashed[index]) < 0.5) {
      return `${solidName} ${spoken(solid[index])} · ${dashedName} ${spoken(dashed[index])} · ${categories[index]}`
    }
    return `${name} · ${categories[index]} · ${spoken(value)}`
  }
  const dots = (values, klass, name, skip) =>
    values
      ? values
          .map((value, index) => {
            if (skip?.(index)) return ""
            const x = xAt(index).toFixed(1)
            const y = yAt(value).toFixed(1)
            const tip = dotTip(name, index, value)
            return `<g class="plot-dot">
              <circle class="${klass}" cx="${x}" cy="${y}" r="4"></circle>
              <circle class="hit" cx="${x}" cy="${y}" r="12" tabindex="0" data-tip="${esc(tip)}" aria-label="${esc(tip)}"></circle>
            </g>`
          })
          .join("")
      : ""
  const labels = categories
    .map((label, index) => {
      const last = index === categories.length - 1 && categories.length > 1
      const first = index === 0 && categories.length > 1
      const anchor = first ? "start" : last ? "end" : "middle"
      const x = first ? pad.l : last ? width - pad.r : xAt(index)
      return `<text class="x" x="${x.toFixed(1)}" y="${height - 8}" text-anchor="${anchor}">${esc(label)}</text>`
    })
    .join("")
  const described = dashed
    ? `${title}. ${solidName}: ${solid.map((value, index) => `${categories[index]} ${spoken(value)}`).join(", ")}. ${dashedName}: ${dashed.map((value, index) => `${categories[index]} ${spoken(value)}`).join(", ")}.`
    : `${title}. ${solid.map((value, index) => `${categories[index]} ${spoken(value)}`).join(", ")}.`
  const legend = dashed
    ? `<span class="legend"><i class="key solid"></i> ${esc(solidName)} <i class="key dashed"></i> ${esc(dashedName)}</span>`
    : ""
  return `
    <figure class="chart">
      <figcaption>
        <strong>${esc(title)}</strong>
        ${legend}
      </figcaption>
      <svg viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(described)}">
        ${grid}
        ${poly(dashed, "line dashed")}
        ${poly(solid, "line solid")}
        ${dots(dashed, "dot dashed", dashedName, (index) => solid && Math.abs(solid[index] - dashed[index]) < 0.5)}
        ${dots(solid, "dot solid", solidName)}
        ${labels}
      </svg>
      ${note ? `<p class="chart-note">${esc(note)}</p>` : ""}
    </figure>`
}

function yearCharts(stays) {
  const categories = stays.map((stay) => stay.id)
  const signed = stays.map((stay) => stay.signedRate)
  const firstOffer = stays.map((stay) => stay.steps[0].rate)
  const spent = stays.map((stay) => stay.fbActual)
  const minimum = stays.map((stay) => stay.steps[stay.steps.length - 1].fbMin)
  const collected = stays.map((stay) => stay.rentalCollected)
  const offeredRental = stays.map((stay) => stay.steps[0].rental)
  const rentalOffers = stays
    .map((stay) => `${stay.id} ${stay.steps[0].rental === 0 ? "none" : money(stay.steps[0].rental)}`)
    .join(", ")
  const rentalEnded = stays.every((stay) => stay.rentalCollected === 0)
    ? "The signed contract waived it each time."
    : "The solid line is what they paid for the room on the signed contract."
  const same = stays.filter((stay) => stay.samePackage !== false)
  const sameNote = same.length > 1
    ? ` On the same package, the signed rate went from ${money(same[0].signedRate)} to ${money(same[same.length - 1].signedRate)}. A later jump is a different package, not a higher price on the same rooms.`
    : ""
  return `
    <h3 class="path-headline">Across these meetings</h3>
    ${sameNote ? `<p class="plain">${esc(sameNote.trim())}</p>` : ""}
    <div class="year-charts">
      ${lineChart({ title: "Rate", solidName: "Signed", dashedName: "First offer", categories, solid: signed, dashed: firstOffer, floorAtZero: false })}
      ${lineChart({ title: "Food and beverage", solidName: "Spent", dashedName: "Minimum", categories, solid: spent, dashed: minimum, floorAtZero: true })}
      ${lineChart({
        title: "Meeting rental",
        solidName: "Signed",
        dashedName: "Offered",
        categories,
        solid: collected,
        dashed: offeredRental,
        floorAtZero: true,
        zeroLabel: "waived",
        note: `The hotel offered a rental: ${rentalOffers}. They negotiated that too. ${rentalEnded}`,
      })}
    </div>`
}

function rentalStage(steps, index) {
  const amount = steps[index].rental
  const offered = steps[0].rental
  if (index === 0) {
    return { label: "Rental offered", value: amount === 0 ? "None" : money(amount), aside: "" }
  }
  if (amount > 0) return { label: "Rental", value: money(amount), aside: "" }
  if (offered === 0) return { label: "Rental", value: "None", aside: "It was not on the first offer." }
  return { label: "Rental", value: "Waived", aside: `Off the ${money(offered)} offer.` }
}

function lifecycle(stay) {
  const stages = stay.steps
    .map((step, index) => {
      const last = index === stay.steps.length - 1
      const rate = step.rateLabel || money(step.rate)
      const rental = rentalStage(stay.steps, index)
      const spent = step.fbActual
        ? `<div><dt>Food spent</dt><dd>${money(step.fbActual)}</dd></div>`
        : ""
      return `
        <li class="${last ? "signed" : ""}">
          <p class="life-step">${index + 1}</p>
          <p class="life-who">${esc(step.who)}</p>
          <p class="life-rate${step.rateLabel ? " words" : ""}">${esc(rate)}</p>
          <dl>
            <div><dt>Food minimum</dt><dd>${money(step.fbMin)}</dd></div>
            ${spent}
            <div><dt>${esc(rental.label)}</dt><dd>${esc(rental.value)}${rental.aside ? `<span class="life-aside">${esc(rental.aside)}</span>` : ""}</dd></div>
          </dl>
          ${step.detail ? `<p class="life-detail">${esc(step.detail)}</p>` : ""}
        </li>`
    })
    .join("")
  return `<ol class="lifecycle">${stages}</ol>`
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

  const acrossYears = history.stays.length > 1 ? yearCharts(history.stays) : ""
  return `
    <section class="panel history">
      <p class="eyebrow">Who you’re replying to</p>
      <h2>${esc(history.title)}</h2>
      ${switcher}
      <h3 class="path-headline">${esc(stay.headline)}</h3>
      ${lifecycle(stay)}
      <p class="insight">${esc(stay.insight)}</p>
      ${acrossYears}
      <p class="plain">${esc(history.note)}</p>
      <details class="rounds">
        <summary>Read the rounds</summary>
        <ol class="path">${steps}</ol>
      </details>
      <details class="rate-lab">
        <summary>If the rate had been a dollar different</summary>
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
      </details>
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
    <p class="lede">Look up the planner first. A repeat account shows every meeting already on the books. The badges below are this week’s reply.</p>
    <form id="find-form" class="find" role="search">
      <label for="find">Planner or account</label>
      <input id="find" type="search" placeholder="Dana Okonkwo or Meridian" autocomplete="off">
    </form>
    <ul class="find-results" id="find-results"></ul>
    <ul class="inbox">${cards}</ul>`)
}

function renderLook(deal) {
  const repeat = deal.history.stays.length > 1
  const count = deal.history.stays.length
  shell(`${deal.planner} — Bid Desk`, `
    <a class="back" href="#inbox">Today’s replies</a>
    <p class="eyebrow">${repeat ? "Repeat business" : "No history at this hotel"}</p>
    <h1>${esc(deal.planner)}</h1>
    <p class="lede">${esc(deal.account)} · ${esc(deal.plannerType)}</p>
    <p class="quiet">${repeat
      ? `${count} meetings already on the books at the Hartwell, under this planner. The lines are those contracts, not a forecast.`
      : `Nothing on the books here for ${esc(deal.planner)}. The lines below are the closest comparable, and they are labeled as such.`}</p>
    ${historyBlock(deal)}
    <p class="this-week"><a href="#${deal.id}">This week’s RFP · ${esc(deal.datesLabel)} · Ask ${money(deal.askedRate)} · ${esc(deal.stance)}</a></p>`)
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
  const lookId = currentLookId()
  if (lookId) {
    renderLook(dealById(lookId))
    if (options.scroll === "keep") return
    if (options.scroll === "history") {
      document.querySelector(".history")?.scrollIntoView()
      return
    }
    window.scrollTo(0, 0)
    return
  }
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
  if (options.scroll === "keep") return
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

function paintSearch(query) {
  const list = document.getElementById("find-results")
  if (!list) return
  const q = query.trim().toLowerCase()
  if (!q) {
    list.innerHTML = ""
    return
  }
  const matches = DEALS.filter(
    (deal) => deal.planner.toLowerCase().includes(q) || deal.account.toLowerCase().includes(q),
  )
  list.innerHTML = matches.length
    ? matches
        .map((deal) => {
          const count = deal.history.stays.length
          const line = count > 1
            ? `Repeat. ${count} meetings on the books at the Hartwell.`
            : "No meetings on the books here. One comparable."
          return `<li><a href="#look-${deal.id}"><span class="account">${esc(deal.planner)}</span><span class="meeting">${esc(deal.account)}</span><span class="reason">${esc(line)}</span></a></li>`
        })
        .join("")
    : `<li class="quiet">No planner or account matches.</li>`
}

let chartTip = null

function ensureChartTip() {
  if (!chartTip) {
    chartTip = document.createElement("div")
    chartTip.className = "chart-tip"
    chartTip.hidden = true
    document.body.appendChild(chartTip)
  }
  return chartTip
}

function hideChartTip() {
  if (chartTip) chartTip.hidden = true
}

function showChartTip(hit) {
  const node = ensureChartTip()
  node.textContent = hit.getAttribute("data-tip")
  node.hidden = false
  const rect = hit.getBoundingClientRect()
  const above = rect.top > 56
  node.style.transform = above ? "translate(-50%, calc(-100% - 10px))" : "translate(-50%, 10px)"
  node.style.top = `${above ? rect.top : rect.bottom}px`
  node.style.left = `${rect.left + rect.width / 2}px`
  const tipRect = node.getBoundingClientRect()
  const pad = 8
  let shift = 0
  if (tipRect.left < pad) shift = pad - tipRect.left
  if (tipRect.right > window.innerWidth - pad) shift = window.innerWidth - pad - tipRect.right
  if (shift) node.style.left = `${rect.left + rect.width / 2 + shift}px`
}

document.addEventListener("pointerover", (event) => {
  const hit = event.target.closest?.("[data-tip]")
  if (hit) showChartTip(hit)
})

document.addEventListener("pointerout", (event) => {
  const hit = event.target.closest?.("[data-tip]")
  if (!hit || hit.contains(event.relatedTarget)) return
  hideChartTip()
})

document.addEventListener("focusin", (event) => {
  const hit = event.target.closest?.("[data-tip]")
  if (hit) showChartTip(hit)
})

document.addEventListener("focusout", (event) => {
  if (event.target.closest?.("[data-tip]")) hideChartTip()
})

window.addEventListener("scroll", hideChartTip, true)

document.addEventListener("submit", (event) => {
  if (event.target.id === "find-form") event.preventDefault()
})

document.addEventListener("input", (event) => {
  if (event.target.id === "find") {
    paintSearch(event.target.value)
    return
  }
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
    hideChartTip()
    render({ scroll: "keep" })
    document.querySelector(`[data-stay="${stay.id}"]`)?.focus({ preventScroll: true })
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
