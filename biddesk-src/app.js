const state = {
  associationRate: 199,
  vantaWeek: "citywide",
  historyStay: {},
  historyRate: {},
  showYears: {},
  panel: {},
  scenario: {},
  drafts: {},
  draftDirty: {},
  feedbackOpen: false,
  feedback: {},
  feedbackStatus: "",
}
try {
  state.feedback = JSON.parse(sessionStorage.getItem("biddesk-feedback") || "{}") || {}
} catch {
  state.feedback = {}
}

function lastWorkspaceId() {
  const saved = sessionStorage.getItem("biddesk-workspace")
  return DEALS.some((deal) => deal.id === saved) ? saved : "meridian"
}

function rememberWorkspace(id) {
  if (DEALS.some((deal) => deal.id === id)) sessionStorage.setItem("biddesk-workspace", id)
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
  if (!id || id === "inbox" || id === "pipeline" || id === "about" || id.startsWith("look-")) return null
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

function lifecycle(stay, { compact = false } = {}) {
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
          ${!compact && step.detail ? `<p class="life-detail">${esc(step.detail)}</p>` : ""}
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

function currentHash() {
  return location.hash.replace(/^#/, "")
}

function shell(title, main) {
  document.title = title
  document.getElementById("app").classList.toggle("feedback-open", state.feedbackOpen)
  const checks = CHECKS.length
    ? `<p class="checks">${CHECKS.map(esc).join("<br>")}</p>`
    : ""
  const hash = currentHash()
  const workspaceId = lastWorkspaceId()
  const onWorkspace = Boolean(currentId() || currentLookId())
  document.getElementById("app").innerHTML = `
    <header class="top">
      <div>
        <p class="wordmark">Bid Desk</p>
        <p class="hotel">${esc(HOTEL.name)} · ${esc(HOTEL.city)}</p>
      </div>
      <div class="whoami">
        <p>Riley Okada · Sales manager</p>
        <p class="sample">Sample data · not connected to Cvent</p>
        <nav class="app-nav" aria-label="Application">
          <a href="#${workspaceId}"${onWorkspace ? ' aria-current="page"' : ""}>Workspace</a>
          <a href="#pipeline"${hash === "pipeline" ? ' aria-current="page"' : ""}>Pipeline</a>
          <a class="about-link" href="#about" aria-label="About Bid Desk"${hash === "about" ? ' aria-current="page"' : ""}><span class="about-full">About Bid Desk</span><span class="about-short">About</span></a>
          <button type="button" class="feedback-launch" data-feedback-open aria-haspopup="dialog" aria-expanded="${state.feedbackOpen}">Feedback</button>
        </nav>
      </div>
    </header>
    ${feedbackPanel()}
    ${checks}
    <main>${main}</main>`
  syncFeedbackModal()
}

function evidenceKind(deal) {
  return deal.history.stays.length > 1 ? "Account history" : "Exploratory · comparable only"
}

function shortAccount(deal) {
  if (deal.id === "association") return "Association"
  if (deal.id === "vanta") return "Vanta"
  if (deal.id === "meridian") return "Meridian"
  return deal.account
}

function rfpRail(current) {
  const rail = DEALS.map((item) => {
    const itemDecision = systemDecision(item)
    const itemTone = decisionTone(itemDecision.stance)
    return `<a class="rail-item" href="#${item.id}" data-search="${esc(`${item.account} ${item.planner}`.toLowerCase())}" aria-current="${item.id === current ? "page" : "false"}"><span class="rail-account">${esc(item.account)}</span><span class="rail-short">${esc(shortAccount(item))}</span><span class="rail-meta">${esc(item.planner)} · ${esc(item.datesLabel)} · ${money(item.askedRate)}</span><span class="stance-chip stance-full tone-${itemTone}">${esc(itemDecision.stance)}</span><span class="stance-chip stance-short tone-${itemTone}">${esc(decisionHeading(itemDecision.stance) === "Decline requested dates" ? "Decline" : decisionHeading(itemDecision.stance))}</span></a>`
  }).join("")
  return `
    <aside class="rail" aria-label="Group RFPs">
      <p class="kicker">Group RFPs</p>
      <label class="sr" for="rail-find">Search RFPs</label>
      <input class="rail-find" id="rail-find" type="search" placeholder="Search account or planner" autocomplete="off">
      ${rail}
      <a class="rail-quiet" href="#pipeline"${current === "pipeline" ? ' aria-current="page"' : ""}>Pipeline</a>
    </aside>`
}

function lucideIcon(paths) {
  return `<svg class="source-icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`
}

function tipAttr(html) {
  return String(html).replaceAll('"', "&quot;")
}

function decisionTone(stance) {
  if (stance.startsWith("Take")) return "take"
  if (stance.startsWith("Counter")) return "counter"
  if (stance.startsWith("Decline")) return "decline"
  return "review"
}

function activeWeek(deal) {
  return deal.weeks ? deal.weeks[state.vantaWeek] : null
}

function packageAt(deal, rate, fbProfit, displacement) {
  return packageNet({
    ...deal.calc,
    rate,
    fbProfit,
    displacement: displacement ?? deal.calc.displacement,
  })
}

function workspaceDecision(deal) {
  const week = activeWeek(deal)
  if (week) {
    return {
      stance: week.noPackage ? "Decline requested dates" : "Take",
      reason: week.reason,
      trial: false,
    }
  }
  if (deal.id === "association" && state.associationRate !== 199) {
    const under = state.associationRate < 185
    return {
      stance: under ? "Review required" : "Counter",
      reason: under
        ? `Trial rate ${money(state.associationRate)} is under the $185 policy floor. The recommendation stays Counter at $199.`
        : `Trial rate ${money(state.associationRate)}. ${band(state.associationRate).label}. The recommendation stays Counter at $199.`,
      trial: true,
    }
  }
  return {
    stance: deal.stance === "Decline" ? "Decline requested dates" : deal.stance,
    reason: deal.reason,
    trial: false,
  }
}

function roundTable(stay) {
  const offered = stay.steps[0].rental
  const rows = stay.steps
    .map((step) => {
      const rate = step.rateLabel || money(step.rate)
      const rental = step.rental === 0
        ? (offered ? `Waived, was ${money(offered)}` : "None")
        : money(step.rental)
      const food = step.fbActual ? `${money(step.fbMin)} minimum, spent ${money(step.fbActual)}` : money(step.fbMin)
      return `<tr><th scope="row">${esc(step.who)}</th><td class="num">${esc(rate)}</td><td class="num">${esc(food)}</td><td>${esc(rental)}</td></tr>`
    })
    .join("")
  return `<table class="sheet"><thead><tr><th>Stage</th><th>Rate</th><th>Food</th><th>Meeting rental</th></tr></thead><tbody>${rows}</tbody></table>`
}

function floorMetric(deal) {
  if (deal.id === "vanta" && state.vantaWeek === "citywide") {
    const raw = walkAwayRate({
      ...deal.calc,
      fbProfit: deal.calc.askFbProfit,
      displacement: deal.weeks.citywide.displacement,
    })
    const clears = Math.ceil(raw - 1e-9)
    return `<p class="metric-value">$280</p><p class="metric-note">Illustrative policy floor. Break-even is ${adrMoney(raw)}. A whole-dollar rate that clears it is ${money(clears)}.</p>`
  }
  const floor = deal.weeks ? deal.weeks[state.vantaWeek].floor : deal.floor
  const note = deal.id === "association"
    ? "Policy floor. This is not the mathematical break-even."
    : "Policy floor on these dates."
  return `<p class="metric-value">${money(floor)}</p><p class="metric-note">${note}</p>`
}

function economicsPanel(deal) {
  const week = activeWeek(deal)
  const ask = packageAt(
    deal,
    deal.calc.askRate,
    deal.calc.askFbProfit,
    week ? week.displacement : deal.calc.displacement,
  )
  const recommended = deal.id === "association"
    ? packageAt(deal, 199, deal.calc.replyFbProfit)
    : ask
  const trial = deal.id === "association" && state.associationRate !== 199
    ? packageAt(deal, state.associationRate, deal.calc.replyFbProfit)
    : null
  const displacement = week ? week.displacement : deal.calc.displacement
  const second = week?.noPackage
    ? `<article><p class="kicker">No package clears</p><p class="metric-value">${money(Math.round(walkAwayRate({ ...deal.calc, fbProfit: deal.calc.askFbProfit, displacement: deal.weeks.citywide.displacement })))}</p><p class="metric-note">Rounded break-even on the simplified model. See the floor note for the whole-dollar rate that clears it.</p></article>`
    : `<article><p class="kicker">${deal.id === "meridian" ? "Same package" : "Proposed package"}</p><p class="metric-value">${money(recommended.net, { sign: true })}</p><p class="metric-note">${deal.id === "meridian" ? "The recommendation is their ask." : esc(versusAsk(recommended.net - ask.net))}</p></article>`
  const trialCard = trial
    ? `<article><p class="kicker">This trial</p><p class="metric-value">${money(trial.net, { sign: true })}</p><p class="metric-note">Rate ${money(state.associationRate)} with the recommended food terms, not their original ask. At $159 that trial is ${money(packageAt(deal, 159, deal.calc.replyFbProfit).net, { sign: true })}, not the ${money(ask.net, { sign: true })} ask package.</p></article>`
    : ""
  return `
    <div class="impact">
      <article><p class="kicker">Requested package</p><p class="metric-value">${money(ask.net, { sign: true })}</p><p class="metric-note">Simplified net. Assumed displacement ${money(displacement)}, a fixed sample input, not calculated from the nights below.</p></article>
      ${second}
      ${trialCard}
    </div>`
}

function packagePanel(deal) {
  const week = activeWeek(deal)
  const replyRate = deal.id === "association" ? state.associationRate : deal.calc.askRate
  const info = deal.id === "association" ? band(replyRate) : null
  const bandLabel = info ? (replyRate === 199 ? `${info.label} · recommended` : info.label) : ""
  const slider = deal.id === "association" ? `
    <div class="slider-head">
      <p class="kicker">Try a rate</p>
      <p class="slider-readout" data-bind="slider-readout">${money(replyRate)}</p>
    </div>
    <label class="sr" for="rate-slider">Reply rate</label>
    <input id="rate-slider" type="range" min="159" max="230" step="1" value="${replyRate}" aria-valuetext="${esc(money(replyRate))}, ${esc(bandLabel)}">
    <p class="band" data-bind="band" data-tone="${info.tone}">${esc(bandLabel)}</p>
    <p class="metric-note">The slider changes the rate only. Food, space, attrition, and cutoff stay on the recommended package. This trial is not their original $159 ask.</p>
    <button type="button" class="ghost" data-reset-rate>Reset to $199</button>` : ""
  const nights = week ? week.nights : deal.nights
  const note = week ? week.nightNote : deal.nightNote
  const replyCard = week?.noPackage
    ? `<article class="panel"><p class="kicker">Proposed package</p><p>No package clears these dates. Offer May 12–15 at $249.</p></article>`
    : `<article class="panel"><p class="kicker">${deal.id === "meridian" || week ? "Proposed package" : "Recommended package"}</p>${termRows(deal.replyTerms || deal.askTerms, { bindRate: deal.id === "association" })}</article>`
  return `
    ${slider}
    <div class="split">
      <article class="panel"><p class="kicker">Requested package</p>${termRows(deal.askTerms)}</article>
      ${replyCard}
    </div>
    ${deal.floorReason ? `<p class="metric-note">${esc(deal.floorReason)}</p>` : ""}
    ${nightBlock(nights, note)}`
}

function draftPanel(deal) {
  const week = activeWeek(deal)
  const rate = state.associationRate
  const draft = deal.id === "association" ? associationDraft(rate) : (week ? week.draft : deal.draft)
  const under = deal.id === "association" && rate < 185
  const trial = deal.id === "association" && rate !== 199
  const note = under
    ? "Not ready to send. This trial is under the $185 policy floor. The recommendation is still $199."
    : trial
      ? "Trial only. The recommended rate is still $199. This draft follows the slider."
      : "Draft only. Copy it. Nothing is sent from here, and dates are not held."
  return `
    <div class="draft-head">
      <p class="kicker">Reply draft</p>
      <button type="button" data-copy>Copy reply draft</button>
    </div>
    <p class="metric-note" data-bind="draft-note">${esc(note)}</p>
    <pre class="draft" data-bind="draft">${esc(draft)}</pre>`
}

function renderInbox() {
  const rows = DEALS.map((deal) => `
    <tr>
      <td data-label="Account"><a href="#${deal.id}"><span class="row-name">${esc(deal.account)}</span><span class="row-meta">${esc(deal.meeting)} · ${esc(deal.planner)}</span></a></td>
      <td data-label="Dates">${esc(deal.datesLabel)}</td>
      <td data-label="Rooms">Peak ${deal.peak}</td>
      <td data-label="Asked">${money(deal.askedRate)}</td>
      <td data-label="Likely to sign">${esc(deal.history.sign.range)}</td>
      <td data-label="Condition">${esc(deal.history.sign.listNote)}</td>
      <td data-label="Evidence">${esc(evidenceKind(deal))}</td>
    </tr>`).join("")

  shell("Pipeline — Bid Desk", `
    <div class="page-main pipeline-page">
      <p class="kicker">Where will they sign?</p>
      <h1>Pipeline</h1>
      <form id="find-form" class="find" role="search">
        <label for="find">Planner or account</label>
        <input id="find" type="search" placeholder="Dana Okonkwo or Meridian" autocomplete="off">
      </form>
      <ul class="find-results" id="find-results"></ul>
      <div class="table-wrap">
        <table class="pipeline">
          <thead><tr><th>Account</th><th>Dates</th><th>Rooms</th><th>Asked</th><th>Likely to sign</th><th>Condition</th><th>Evidence</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    </div>`)
}

const WEB3FORMS_ACCESS_KEY = "__WEB3FORMS_ACCESS_KEY__"

const FEEDBACK_QUESTIONS = [
  ["change", "Would this information change how you respond to an RFP?"],
  ["missing", "What information is missing that would influence your decision?"],
  ["disagree", "What would cause you to disagree with the recommendation?"],
  ["involve", "Where would revenue management or leadership need to be involved?"],
]

function feedbackText(notes) {
  return FEEDBACK_QUESTIONS.map(([id, label]) => `${label}\n${notes[id] || ""}`).join("\n\n")
}

function feedbackStatusText() {
  if (state.feedbackStatus === "sending") return "Sending…"
  if (state.feedbackStatus === "sent") return "Feedback submitted. Thank you."
  if (state.feedbackStatus === "empty") return "Write at least one answer before submitting."
  if (state.feedbackStatus === "error") return "The feedback was not sent. Try again, or copy the notes."
  return ""
}

function feedbackPanel() {
  const notes = state.feedback || {}
  const field = ([id, label]) => `
    <label class="feedback-q" for="fb-${id}">${label}
      <textarea id="fb-${id}" name="${id}" data-feedback-field="${id}">${esc(notes[id] || "")}</textarea>
    </label>`
  const sending = state.feedbackStatus === "sending"
  return `
    <div class="feedback-backdrop" data-feedback-close ${state.feedbackOpen ? "" : "hidden"}></div>
    <div class="feedback-panel" role="dialog" aria-modal="true" aria-labelledby="feedback-title" tabindex="-1" ${state.feedbackOpen ? "" : "hidden"}>
      <div class="feedback-head">
        <h2 id="feedback-title">Feedback</h2>
        <button type="button" class="ghost" data-feedback-close>Close</button>
      </div>
      <p class="metric-note">Submit emails these answers to Paul Totah.</p>
      <form data-feedback-form>
        <label class="feedback-honey" aria-hidden="true">Leave this blank
          <input type="text" name="botcheck" tabindex="-1" autocomplete="off">
        </label>
        ${FEEDBACK_QUESTIONS.map(field).join("")}
        <div class="feedback-actions">
          <button type="submit"${sending ? " disabled" : ""}>Submit</button>
          <button type="button" class="ghost" data-copy-feedback>Copy feedback</button>
        </div>
        <p class="feedback-status" role="status">${esc(feedbackStatusText())}</p>
      </form>
    </div>`
}

let feedbackReturnFocus = null

function feedbackFocusables() {
  const panel = document.querySelector(".feedback-panel")
  if (!panel || panel.hidden) return []
  return [...panel.querySelectorAll("button, textarea, input, a[href]")].filter((node) => !node.disabled && node.tabIndex !== -1)
}

function paintFeedbackStatus() {
  const status = document.querySelector(".feedback-status")
  if (status) status.textContent = feedbackStatusText()
  const submit = document.querySelector("[data-feedback-form] button[type='submit']")
  if (submit) submit.disabled = state.feedbackStatus === "sending"
  if (state.feedbackStatus === "sent") {
    FEEDBACK_QUESTIONS.forEach(([id]) => {
      const field = document.getElementById(`fb-${id}`)
      if (field) field.value = ""
    })
  }
}

function syncFeedbackModal() {
  const open = state.feedbackOpen
  document.getElementById("app")?.classList.toggle("feedback-open", open)
  document.body.classList.toggle("feedback-modal-open", open)
  const launch = document.querySelector("[data-feedback-open]")
  if (launch) launch.setAttribute("aria-expanded", String(open))
  const panel = document.querySelector(".feedback-panel")
  const backdrop = document.querySelector(".feedback-backdrop")
  if (panel) panel.hidden = !open
  if (backdrop) backdrop.hidden = !open
  document.querySelectorAll(".top, main, .checks").forEach((node) => {
    if (open) node.setAttribute("inert", "")
    else node.removeAttribute("inert")
  })
}

function openFeedback() {
  feedbackReturnFocus = document.activeElement
  state.feedbackOpen = true
  syncFeedbackModal()
  const panel = document.querySelector(".feedback-panel")
  const first = document.querySelector(".feedback-panel [data-feedback-close]") || feedbackFocusables()[0]
  panel?.focus?.()
  first?.focus()
}

function closeFeedback() {
  state.feedbackOpen = false
  syncFeedbackModal()
  const restore = feedbackReturnFocus
  feedbackReturnFocus = null
  if (restore && typeof restore.focus === "function" && restore.isConnected) restore.focus()
  else document.querySelector("[data-feedback-open]")?.focus()
}

async function submitFeedback() {
  const notes = state.feedback || {}
  const answered = FEEDBACK_QUESTIONS.some(([id]) => String(notes[id] || "").trim())
  if (!answered) {
    state.feedbackStatus = "empty"
    paintFeedbackStatus()
    return
  }
  state.feedbackStatus = "sending"
  paintFeedbackStatus()
  const page = location.hash.replace(/^#/, "") || "meridian"
  const payload = {
    access_key: WEB3FORMS_ACCESS_KEY,
    subject: "Bid Desk feedback",
    from_name: "Bid Desk",
    page: `https://www.paul-totah.com/biddesk/#${page}`,
  }
  FEEDBACK_QUESTIONS.forEach(([id, label]) => {
    payload[label] = String(notes[id] || "").trim()
  })
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), 20000)
  try {
    if (!WEB3FORMS_ACCESS_KEY || WEB3FORMS_ACCESS_KEY.length < 8) {
      throw new Error("Feedback is not connected")
    }
    const response = await fetch("https://api.web3forms.com/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(payload),
      signal: controller.signal,
    })
    const data = await response.json().catch(() => ({}))
    if (!response.ok || data.success !== true) throw new Error(data.message || "Feedback was not sent")
    state.feedback = {}
    sessionStorage.removeItem("biddesk-feedback")
    state.feedbackStatus = "sent"
  } catch {
    state.feedbackStatus = "error"
  } finally {
    window.clearTimeout(timer)
  }
  paintFeedbackStatus()
}

function scenarioKey(deal) {
  return deal.weeks ? `${deal.id}:${state.vantaWeek}` : deal.id
}

function scenarioDefaults(deal) {
  const week = activeWeek(deal)
  return {
    rate: deal.id === "association" ? 199 : deal.calc.askRate,
    fbMin: deal.id === "association" ? 28000 : deal.id === "vanta" ? 12000 : 18000,
    fbProfit: deal.id === "association" ? deal.calc.replyFbProfit : deal.calc.askFbProfit,
    fbSpend: deal.id === "association" ? deal.calc.replyFbSpend : deal.calc.askFbSpend,
    rental: 0,
    comps: deal.id === "meridian" ? 4 : deal.id === "association" ? 6 : 8,
    commission: deal.calc.commissionRate,
    roomNights: deal.calc.roomNights,
    displacement: week ? week.displacement : deal.calc.displacement,
  }
}

function currentScenario(deal) {
  const defaults = scenarioDefaults(deal)
  const saved = state.scenario[scenarioKey(deal)] || {}
  return {
    ...defaults,
    rate: saved.rate ?? defaults.rate,
    fbMin: saved.fbMin ?? defaults.fbMin,
    rental: saved.rental ?? defaults.rental,
    comps: saved.comps ?? defaults.comps,
    commission: saved.commission ?? defaults.commission,
  }
}

function scenarioResult(deal, source) {
  const defaults = scenarioDefaults(deal)
  const fbProfit = source.fbMin === defaults.fbMin ? defaults.fbProfit : Math.round(source.fbMin * 0.3)
  const fbSpend = source.fbMin === defaults.fbMin ? defaults.fbSpend : source.fbMin
  const base = packageNet({
    roomNights: defaults.roomNights,
    rate: source.rate,
    commissionRate: source.commission,
    fbProfit,
    displacement: defaults.displacement,
  })
  const extraComps = Math.max(0, source.comps - defaults.comps)
  const compCost = extraComps * source.rate
  const rental = Number(source.rental) || 0
  return {
    ...base,
    fbProfit,
    fbSpend,
    compCost,
    rental,
    extraComps,
    net: base.net - compCost + rental,
    totalRevenue: base.revenue + fbSpend + rental,
  }
}

function askedResult(deal) {
  const defaults = scenarioDefaults(deal)
  const fbMin = deal.id === "association" ? 15000 : defaults.fbMin
  const base = packageNet({
    roomNights: deal.calc.roomNights,
    rate: deal.calc.askRate,
    commissionRate: deal.calc.commissionRate,
    fbProfit: deal.calc.askFbProfit,
    displacement: defaults.displacement,
  })
  return {
    ...base,
    rate: deal.calc.askRate,
    fbMin,
    fbSpend: deal.calc.askFbSpend,
    rental: 0,
    compCost: 0,
    totalRevenue: base.revenue + deal.calc.askFbSpend,
  }
}

function systemDecision(deal) {
  const week = activeWeek(deal)
  if (week?.noPackage) return { stance: "Decline requested dates", reason: "The $249 ask does not clear these dates. Offer the same program on May 12–15." }
  if (week) return { stance: "Take", reason: "Same group and same $249 rate. Modeled contribution on these dates is positive. A counteroffer is not necessary." }
  if (deal.id === "association") return { stance: "Counter", reason: "Counter at $199. Make the general session complimentary and keep breakout rental. The $159 ask is below the $185 minimum and below the comparable signature." }
  if (deal.stance === "Decline") return { stance: "Decline requested dates", reason: deal.reason }
  return { stance: deal.stance, reason: "The ask sits in the signing range and modeled contribution is positive. A counteroffer is not necessary." }
}

function decisionHeading(stance) {
  const tone = decisionTone(stance)
  if (tone === "take") return "Take"
  if (tone === "counter") return "Counter"
  if (tone === "decline") return "Decline requested dates"
  return "Review needed"
}

function decisionBanner(deal, decision, asked, recommended) {
  const tone = decisionTone(decision.stance)
  const facts = [
    ["Requested rate", money(deal.askedRate)],
    ["Likely signing range", deal.history.sign.range],
    ["Requested contribution", money(asked.net, { sign: true })],
  ]
  if (tone === "counter") {
    facts.push(["Recommended rate", "$199"])
    facts.push(["Concession", "General session complimentary"])
    facts.push(["Recommended contribution", money(recommended.net, { sign: true })])
    facts.push(["Contribution difference", money(recommended.net - asked.net, { sign: true })])
  } else if (tone === "decline" && deal.weeks) {
    const later = packageNet({
      roomNights: deal.calc.roomNights,
      rate: deal.calc.askRate,
      commissionRate: deal.calc.commissionRate,
      fbProfit: deal.calc.askFbProfit,
      displacement: deal.weeks.later.displacement,
    })
    facts.push(["Alternative dates", deal.weeks.later.datesLabel])
    facts.push(["Contribution on alternative dates", money(later.net, { sign: true })])
  } else {
    facts.push(["Modeled contribution", money(recommended.net, { sign: true })])
    if (recommended.net !== asked.net) facts.push(["Contribution difference", money(recommended.net - asked.net, { sign: true })])
  }
  return `
    <section class="decision-banner tone-${tone}" data-bind="decision" aria-label="System recommendation">
      <p class="decision-kicker">System recommendation</p>
      <h2 class="decision-stance" data-bind="decision-stance">${esc(decisionHeading(decision.stance))}</h2>
      <p class="decision-reason" data-bind="decision-reason">${esc(decision.reason)}</p>
      <dl class="decision-facts">
        ${facts.map(([label, value]) => `<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join("")}
      </dl>
    </section>`
}

function commercialThresholds(deal) {
  const defaults = scenarioDefaults(deal)
  const breakEven = walkAwayRate({
    roomNights: defaults.roomNights,
    commissionRate: defaults.commission,
    fbProfit: defaults.fbProfit,
    displacement: defaults.displacement,
  })
  if (deal.id === "vanta" && state.vantaWeek === "citywide") {
    return {
      min: Math.ceil(breakEven - 1e-9),
      breakEven,
      approval: 280,
      approvalNote: "Illustrative approval threshold. It does not clear break-even.",
    }
  }
  if (deal.id === "association") {
    return { min: 185, breakEven, approval: 185, approvalNote: "Below $185 needs approval. This is not the break-even rate." }
  }
  return { min: deal.id === "vanta" ? 180 : 170, breakEven, approval: null, approvalNote: "" }
}

function yourRead(deal, result, source) {
  const limits = commercialThresholds(deal)
  if (result.net < 0) return "Your package models a negative contribution. The system recommendation above is unchanged."
  if (source.rate < limits.min) return "Your rate is below the minimum acceptable rate, so it would need approval. The system recommendation above is unchanged."
  return "Your package clears the minimum acceptable rate and models a positive contribution. The system recommendation above is unchanged."
}

function responseDraft(deal, source) {
  const dates = activeWeek(deal)?.datesLabel || deal.datesLabel
  const name = deal.planner.split(" ")[0]
  const rental = source.rental ? money(source.rental) : "waived in this draft"
  return `${name},\n\nHere is a package for ${dates}.\n\n${money(source.rate)} a night. Food and beverage minimum ${money(source.fbMin)}. Meeting rental ${rental}. Complimentary rooms ${source.comps}. Commission ${Math.round(source.commission * 100)}%.\n\nThis draft is for the discussion. Nothing is sent from here, and the dates are not held.\n\nRiley Okada\nSales Manager, The Hartwell`
}

function parseNight(row) {
  return {
    date: row[0],
    block: Number(String(row[1]).replace(/[^\d]/g, "")) || 0,
    forecastOcc: (Number(String(row[2]).replace(/[^\d.]/g, "")) || 0) / 100,
    bar: Number(String(row[3]).replace(/[^\d.]/g, "")) || 0,
  }
}

function performanceRows(deal) {
  const week = activeWeek(deal)
  const nights = week ? week.nights : deal.nights
  const extra = week ? week.demand : deal.demand
  if (!nights?.length || !extra?.length) return []
  return nights.map((row, index) => ({ ...parseNight(row), ...extra[index] }))
}

function weightedAverage(rows, valueKey, weightKey) {
  const weight = rows.reduce((sum, row) => sum + (row[weightKey] || 0), 0)
  if (!weight) return null
  return rows.reduce((sum, row) => sum + row[valueKey] * row[weightKey], 0) / weight
}

function weightedOccupancy(rows, key) {
  if (!rows.length) return null
  const occupied = rows.reduce((sum, row) => sum + row[key] * HOTEL.rooms, 0)
  return occupied / (rows.length * HOTEL.rooms)
}

function pct(value) {
  if (value == null) return "—"
  return `${Math.round(value * 100)}%`
}

function rentalWords(step, offered) {
  if (step.rental === 0 && offered) return `Waived, was ${money(offered)}`
  if (step.rental === 0) return "None"
  return money(step.rental)
}

function roundChart(stay) {
  const points = stay.steps.filter((step) => Number.isFinite(step.rate))
  if (points.length < 2) return ""
  const min = Math.min(...points.map((step) => step.rate)) - 6
  const max = Math.max(...points.map((step) => step.rate)) + 6
  const width = 280
  const height = 72
  const coords = points.map((step, index) => {
    const x = 12 + (index / (points.length - 1)) * (width - 24)
    const y = height - 14 - ((step.rate - min) / (max - min)) * (height - 28)
    return { x, y, step }
  })
  const path = coords.map((point, index) => `${index ? "L" : "M"}${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(" ")
  const offered = stay.steps.find((step) => step.rental > 0)?.rental || 0
  const dots = coords.map((point) => {
    const tip = `<strong>${esc(point.step.who)}</strong><span>Rate ${esc(point.step.rateLabel || money(point.step.rate))}</span><span>Food and beverage ${esc(money(point.step.fbMin))}</span><span>Meeting rental ${esc(rentalWords(point.step, offered))}</span>`
    return `<g class="chart-hit" tabindex="0" data-tip="${tipAttr(tip)}" aria-label="${esc(point.step.who)} ${esc(point.step.rateLabel || money(point.step.rate))}">
      <circle cx="${point.x.toFixed(1)}" cy="${point.y.toFixed(1)}" r="12" fill="transparent"></circle>
      <circle cx="${point.x.toFixed(1)}" cy="${point.y.toFixed(1)}" r="3.5" fill="#253d56"></circle>
    </g>`
  }).join("")
  const labels = coords.map((point) => `<text x="${point.x.toFixed(1)}" y="${Math.max(10, point.y - 6).toFixed(1)}" text-anchor="middle" font-size="9" fill="#526274">${money(point.step.rate)}</text>`).join("")
  return `<svg class="round-chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="Rate by round">${`<path d="${path}" fill="none" stroke="#253d56" stroke-width="1.5"/>`}${dots}${labels}</svg>`
}

function occTip(row) {
  return `<strong>${esc(row.date)}</strong><span><i class="swatch forecast"></i>Forecasted occupancy ${esc(pct(row.forecastOcc))}</span><span><i class="swatch books"></i>On-the-books occupancy ${esc(pct(row.otbOcc))}</span><span>Requested group rooms ${esc(String(row.block))}</span><span>Budgeted group ADR ${esc(money(row.budgetAdr))}</span><span>On-the-books group ADR ${esc(money(row.otbGroupAdr))}</span>`
}

function occChart(rows) {
  if (!rows.length) return ""
  const width = 280
  const height = 96
  const gap = 8
  const barW = (width - gap * (rows.length + 1)) / rows.length / 2
  const bars = rows.map((row, index) => {
    const x = gap + index * (barW * 2 + gap)
    const forecastH = row.forecastOcc * (height - 28)
    const otbH = row.otbOcc * (height - 28)
    const tip = occTip(row)
    return `<g class="chart-hit" tabindex="0" data-tip="${tipAttr(tip)}" aria-label="${esc(row.date)} occupancy">
      <rect x="${x.toFixed(1)}" y="4" width="${(barW * 2).toFixed(1)}" height="${height - 16}" fill="transparent"></rect>
      <rect x="${x.toFixed(1)}" y="${(height - 20 - forecastH).toFixed(1)}" width="${barW.toFixed(1)}" height="${forecastH.toFixed(1)}" fill="#b7d4d8"></rect>
      <rect x="${(x + barW).toFixed(1)}" y="${(height - 20 - otbH).toFixed(1)}" width="${barW.toFixed(1)}" height="${otbH.toFixed(1)}" fill="#253d56"></rect>
      <text x="${(x + barW).toFixed(1)}" y="${height - 4}" text-anchor="middle" font-size="8" fill="#4d6176">${esc(row.date.replace(/^[A-Za-z]+ /, ""))}</text>
    </g>`
  }).join("")
  return `<svg class="occ-chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="Forecast and on-the-books occupancy">${bars}</svg><p class="legend"><span class="swatch forecast"></span>Forecast <span class="swatch books"></span>On the books</p>`
}

function timeline(stay) {
  const offered = stay.steps.find((step) => step.rental > 0)?.rental || 0
  return stay.steps.map((step) => {
    const signed = /signed/i.test(step.who)
    return `
    <details class="round${signed ? " signed" : ""}"${signed ? " open" : ""}>
      <summary><span>${esc(step.who)}</span><span class="num">${esc(step.rateLabel || money(step.rate))}</span><span class="num">${money(step.fbMin)} F&amp;B</span><span>${esc(rentalWords(step, offered))}</span></summary>
      <p>${esc(step.detail)}${step.fbActual ? ` Actual food spend ${money(step.fbActual)}.` : ""}</p>
    </details>`
  }).join("")
}

function concessionList(stay) {
  const offered = stay.steps.find((step) => step.rental > 0)
  const signed = stay.steps[stay.steps.length - 1]
  const items = []
  if (offered && signed.rental === 0) items.push(`Meeting rental waived from the ${money(offered.rental)} offer.`)
  else if (!offered) items.push("Meeting rental did not move. It was not the term that closed the deal.")
  else items.push(`Meeting rental signed at ${money(signed.rental)}, off a ${money(offered.rental)} offer.`)
  if (signed.fbActual) items.push(`Food minimum signed at ${money(signed.fbMin)}. Actual spend was ${money(signed.fbActual)}.`)
  if (signed.rate > stay.steps[0].rate) items.push("The signed rate rose because the package changed, not because the same rooms got a higher price.")
  return items
}

function moneyCell(result, field) {
  if (field === "rental") return result.rental ? money(result.rental) : "Excluded"
  if (field === "comp") return result.compCost ? money(result.compCost) : "Excluded"
  if (field === "net") return money(result.net, { sign: true })
  return money(result[field])
}

function compareTable(asked, recommended, yours) {
  const rows = [
    ["Room revenue", "revenue"],
    ["F&B contribution", "fbProfit"],
    ["Meeting rental", "rental"],
    ["Commission", "commission"],
    ["Variable cost", "variable"],
    ["Extra comps", "comp"],
    ["Displacement", "displacement"],
    ["Total revenue", "totalRevenue"],
    ["Modeled net contribution", "net"],
  ]
  const tipFor = (label, field) => `<strong>${esc(label)}</strong><span>Requested ${esc(moneyCell(asked, field))}</span><span>Recommended ${esc(moneyCell(recommended, field))}</span><span>Your scenario ${esc(moneyCell(yours, field))}</span>`
  const body = rows.map(([label, field]) => {
    const tip = tipFor(label, field)
    return `
    <tr class="${field === "net" ? "net-row" : ""}"><th scope="row">${label}</th><td class="num chart-hit" tabindex="0" data-label="Requested" data-tip="${tipAttr(tip)}">${moneyCell(asked, field)}</td><td class="num rec-col chart-hit" tabindex="0" data-label="Recommended" data-tip="${tipAttr(tip)}">${moneyCell(recommended, field)}</td><td class="num chart-hit" tabindex="0" data-label="Your scenario" data-tip="${tipAttr(tip)}" data-bind="yours-${field}" data-tip-field="${field}" data-tip-label="${esc(label)}">${moneyCell(yours, field)}</td></tr>`
  }).join("")
  return `
    <div class="table-wrap"><table class="sheet compare">
      <thead><tr><th></th><th>Requested</th><th class="rec-col">Recommended</th><th>Your scenario</th></tr></thead>
      <tbody>${body}</tbody>
    </table></div>`
}

function renderWorkspace(deal) {
  const sign = deal.history.sign
  const decision = systemDecision(deal)
  const stay = selectedStay(deal)
  const week = activeWeek(deal)
  const dates = week ? week.datesLabel : deal.datesLabel
  const source = currentScenario(deal)
  const yours = scenarioResult(deal, source)
  const asked = askedResult(deal)
  const recommended = scenarioResult(deal, scenarioDefaults(deal))
  const limits = commercialThresholds(deal)
  const rows = performanceRows(deal)
  const key = scenarioKey(deal)
  const draft = state.drafts[key] || responseDraft(deal, source)
  const budgetAdr = weightedAverage(rows, "budgetAdr", "block")
  const otbAdr = weightedAverage(rows, "otbGroupAdr", "otbGroupRooms")
  const forecastOcc = weightedOccupancy(rows, "forecastOcc")
  const otbOcc = weightedOccupancy(rows, "otbOcc")
  const blockNights = rows.reduce((sum, row) => sum + row.block, 0)
  const peak = rows.reduce((max, row) => Math.max(max, row.block), 0)
  const transient = rows.reduce((sum, row) => sum + (row.transient || 0), 0)
  const citywide = week?.citywideEvent
  const evidence = evidenceKind(deal)
  const direct = deal.history.stays.length > 1
  const dateSwitch = deal.weeks
    ? `<div class="switch" role="group" aria-label="Dates"><button type="button" data-week="citywide" aria-pressed="${state.vantaWeek === "citywide"}">May 5–8</button><button type="button" data-week="later" aria-pressed="${state.vantaWeek === "later"}">May 12–15</button></div>`
    : ""
  const staySwitch = `<div class="switch stay-switch" role="group" aria-label="Negotiation history">${deal.history.stays
    .map((item) => `<button type="button" data-deal="${esc(deal.id)}" data-stay="${esc(item.id)}" aria-pressed="${item.id === stay.id}">${esc(item.label)}</button>`)
    .join("")}</div>`
  const daily = rows.length
    ? `<details class="daily"><summary>Daily view for ${esc(dates)}</summary>
        <div class="table-wrap"><table class="sheet">
          <thead><tr><th>Date</th><th>Block</th><th>Forecast occ.</th><th>On the books occ.</th><th>Transient rooms</th><th>OTB group ADR</th><th>Budget ADR</th><th>Standard open</th><th>Suite open</th><th>Sample BAR</th></tr></thead>
          <tbody>${rows.map((row) => `<tr><th scope="row">${esc(row.date)}</th><td class="num" data-label="Block">${row.block}</td><td class="num" data-label="Forecast occ.">${pct(row.forecastOcc)}</td><td class="num" data-label="On the books occ.">${pct(row.otbOcc)}</td><td class="num" data-label="Transient rooms">${row.transient}</td><td class="num" data-label="OTB group ADR">${money(row.otbGroupAdr)}</td><td class="num" data-label="Budget ADR">${money(row.budgetAdr)}</td><td class="num" data-label="Standard open">${row.standardOpen}</td><td class="num" data-label="Suite open">${row.suiteOpen}</td><td class="num" data-label="Sample BAR">${money(row.bar)}</td></tr>`).join("")}</tbody>
        </table></div>
        <p class="metric-note">Occupancy aggregates above are room-night-weighted across these nights. ADR aggregates weight budget ADR by the requested block and on-the-books group ADR by on-the-books group rooms. Open rooms are an illustrative split, not an inventory extract.</p>
      </details>`
    : `<p class="metric-note">${esc(week?.nightNote || "Night-by-night rows are not in this sample.")}</p>`
  const kpis = rows.length
    ? `<div class="kpi-grid">
        <article class="adr-kpi"><p class="kicker">Budgeted group ADR</p><p class="metric-value">${money(budgetAdr)}</p><p class="metric-note">Room-night-weighted</p></article>
        <article class="adr-kpi"><p class="kicker">On-the-books group ADR</p><p class="metric-value">${money(otbAdr)}</p><p class="metric-note">Already sold. Not a forecast.</p></article>
        <article class="adr-kpi"><p class="kicker">Requested group ADR</p><p class="metric-value">${money(deal.askedRate)}</p><p class="metric-note">The RFP rate</p></article>
        <article><p class="kicker">Forecasted occupancy</p><p class="metric-value">${pct(forecastOcc)}</p><p class="metric-note">Not actualized</p></article>
        <article><p class="kicker">On-the-books occupancy</p><p class="metric-value">${pct(otbOcc)}</p></article>
        <article><p class="kicker">Requested block</p><p class="metric-value">${blockNights.toLocaleString("en-US")}</p><p class="metric-note">Peak ${peak}</p></article>
        <article><p class="kicker">Forecasted transient</p><p class="metric-value">${transient.toLocaleString("en-US")}</p><p class="metric-note">Room nights in the sample</p></article>
        <article><p class="kicker">Estimated displacement</p><p class="metric-value">${money(source.displacement)}</p><p class="metric-note">Stored sample input</p></article>
      </div>`
    : `<div class="kpi-grid">
        <article><p class="kicker">Requested group ADR</p><p class="metric-value">${money(deal.askedRate)}</p></article>
        <article><p class="kicker">Forecasted occupancy</p><p class="metric-value">About 70%</p><p class="metric-note">Described, not a nightly table</p></article>
        <article><p class="kicker">Sample BAR</p><p class="metric-value">$220</p><p class="metric-note">Not group ADR</p></article>
        <article><p class="kicker">Estimated displacement</p><p class="metric-value">${money(source.displacement)}</p><p class="metric-note">Assumed input</p></article>
      </div>`

  shell(`${deal.account} — Bid Desk`, `
    <div class="desk">
      ${rfpRail(deal.id)}
      <header class="command">
        <div>
          <h1>${esc(deal.account)}</h1>
          <p>${esc(deal.planner)} · ${esc(deal.plannerType)} · ${esc(dates)} · ${esc(evidence)}</p>
        </div>
        <div class="command-nets">
          <p><span>Your scenario</span><b data-bind="command-net">${money(yours.net, { sign: true })}</b></p>
        </div>
        ${dateSwitch}
      </header>
      ${decisionBanner(deal, decision, asked, recommended)}
      <div class="panes">
        <section class="pane" id="negotiation">
          <h2>Negotiation intelligence</h2>
          <dl class="statline">
            <div><dt>Requested</dt><dd>${money(deal.askedRate)}</dd></div>
            <div class="sign-range"><dt>Likely to sign</dt><dd>${esc(sign.range)}</dd></div>
            <div><dt>Evidence</dt><dd>${direct ? "Direct history" : "Exploratory"}</dd></div>
          </dl>
          ${direct ? "" : `<p class="exploratory-note">Buyer intelligence for this account is exploratory. It uses a comparable group, not this customer’s negotiation history.</p>`}
          <p class="pane-note">${esc(sign.listNote)}. ${esc(sign.basis)}</p>
          ${staySwitch}
          ${roundChart(stay)}
          ${timeline(stay)}
          <ul class="concession-list">${concessionList(stay).map((item) => `<li>${esc(item)}</li>`).join("")}</ul>
        </section>
        <section class="pane" id="demand">
          <h2>Hotel performance and demand</h2>
          <p class="pane-note">Illustrative sample · ${esc(dates)}. On the books is sold. Forecast is not actualized. ${citywide ? esc(citywide) : "No citywide in this sample"}.</p>
          <div class="statline demand-stats">
            <div class="adr"><dt>Budgeted group ADR</dt><dd>${rows.length ? money(budgetAdr) : "—"}</dd></div>
            <div class="adr"><dt>On-the-books group ADR</dt><dd>${rows.length ? money(otbAdr) : "—"}</dd></div>
            <div class="adr"><dt>Requested group ADR</dt><dd>${money(deal.askedRate)}</dd></div>
            <div><dt>Forecast occupancy</dt><dd>${rows.length ? pct(forecastOcc) : "About 70%"}</dd></div>
            <div><dt>On-the-books occupancy</dt><dd>${rows.length ? pct(otbOcc) : "—"}</dd></div>
            <div><dt>Block / peak</dt><dd>${rows.length ? `${blockNights} / ${peak}` : esc(deal.blockNote)}</dd></div>
            <div><dt>Transient room nights</dt><dd>${rows.length ? transient.toLocaleString("en-US") : "—"}</dd></div>
            <div><dt>Displacement</dt><dd>${money(source.displacement)}</dd></div>
          </div>
          ${occChart(rows)}
          ${daily}
        </section>
        <section class="pane pane-rec" id="recommendation">
          <h2>Commercial recommendation</h2>
          <p class="scenario-label">Your customized scenario stays separate from the system recommendation above.</p>
          <dl class="statline">
            <div><dt>Minimum acceptable</dt><dd>${money(limits.min)}</dd></div>
            <div><dt>Break-even</dt><dd>${limits.breakEven < 50 ? money(limits.breakEven) : adrMoney(limits.breakEven)}</dd></div>
            <div><dt>Approval threshold</dt><dd>${limits.approval ? money(limits.approval) : "None"}</dd></div>
          </dl>
          ${compareTable(asked, recommended, yours)}
          <div class="scenario-grid">
            <label>Room rate<input data-deal="${esc(deal.id)}" data-scenario="rate" type="number" min="0" step="1" value="${source.rate}"></label>
            <label>F&amp;B minimum<input data-deal="${esc(deal.id)}" data-scenario="fbMin" type="number" min="0" step="500" value="${source.fbMin}"></label>
            <label>Meeting rental<input data-deal="${esc(deal.id)}" data-scenario="rental" type="number" min="0" step="100" value="${source.rental}"></label>
            <label>Comps<input data-deal="${esc(deal.id)}" data-scenario="comps" type="number" min="0" step="1" value="${source.comps}"></label>
            <label>Commission %<input data-deal="${esc(deal.id)}" data-scenario="commissionPct" type="number" min="0" max="30" step="1" value="${Math.round(source.commission * 100)}"></label>
            <button type="button" class="ghost" data-reset-scenario data-deal="${esc(deal.id)}">Reset</button>
          </div>
          <p class="pane-note" data-bind="your-read">${esc(yourRead(deal, yours, source))}</p>
          <details class="draft-fold">
            <summary>Suggested response</summary>
            <div class="draft-head"><button type="button" data-copy>Copy response</button></div>
            <textarea class="draft" data-draft data-deal="${esc(deal.id)}">${esc(draft)}</textarea>
          </details>
        </section>
      </div>
    </div>`)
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
    <a class="back" href="#pipeline">Pipeline</a>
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
    <a class="back" href="#pipeline">Pipeline</a>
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

function sourcePanel() {
  const sources = [
    ["<path d=\"M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z\" /><path d=\"M14 2v5a1 1 0 0 0 1 1h5\" /><path d=\"M10 9H8\" /><path d=\"M16 13H8\" /><path d=\"M16 17H8\" />", "RFP platforms", "Cvent and other RFP tools. Original requests, requirements and proposed terms."],
    ["<path d=\"m22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7\" /><rect x=\"2\" y=\"4\" width=\"20\" height=\"16\" rx=\"2\" />", "Email and negotiation history", "Offers, counteroffers, concessions and correspondence."],
    ["<path d=\"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2\" /><path d=\"M16 3.128a4 4 0 0 1 0 7.744\" /><path d=\"M22 21v-2a4 4 0 0 0-3-3.87\" /><circle cx=\"9\" cy=\"7\" r=\"4\" />", "Sales and catering systems", "Account history, signed contracts, group blocks and event details."],
    ["<path d=\"M10 22v-6.57\" /><path d=\"M12 11h.01\" /><path d=\"M12 7h.01\" /><path d=\"M14 15.43V22\" /><path d=\"M15 16a5 5 0 0 0-6 0\" /><path d=\"M16 11h.01\" /><path d=\"M16 7h.01\" /><path d=\"M8 11h.01\" /><path d=\"M8 7h.01\" /><rect x=\"4\" y=\"2\" width=\"16\" height=\"20\" rx=\"2\" />", "Property management systems", "Actualized room nights, ADR, pickup and realized revenue."],
    ["<path d=\"M12 16v5\" /><path d=\"M16 14.639V21\" /><path d=\"M20 10.656V21\" /><path d=\"m22 3-8.646 8.646a.5.5 0 0 1-.708 0L9.354 8.354a.5.5 0 0 0-.707 0L2 15\" /><path d=\"M4 18.463V21\" /><path d=\"M8 14.656V21\" />", "Revenue management and financial systems", "Forecasts, budgets, demand, availability and commercial contribution."],
  ]
  return `
    <aside class="source-panel" aria-label="Where the data comes from">
      <h2>Where the data comes from</h2>
      <ul>
        ${sources.map(([icon, title, detail]) => `<li>${lucideIcon(icon)}<div><strong>${esc(title)}</strong><p>${esc(detail)}</p></div></li>`).join("")}
      </ul>
      <p class="source-note">Bid Desk would use authorized MCP integrations to connect these sources and reconstruct the customer's negotiation history. No live integrations exist in this prototype.</p>
    </aside>`
}

function renderAbout() {
  shell("About Bid Desk", `
    <div class="about-page">
      <div class="about-layout">
    <article class="about">
      <h1>About Bid Desk</h1>
      <p class="lede">Understand how a customer buys before deciding how to sell to them.</p>
      <p>Hotels know what a group ultimately booked at, but often overlook how the negotiation got there: the opening offer, counteroffers, concessions and final agreement.</p>
      <p>Bid Desk combines historical negotiation behavior with revenue management intelligence to answer two questions:</p>
      <ul>
        <li>What is this customer likely to accept?</li>
        <li>What should the hotel accept, given its commercial objectives?</li>
      </ul>
      <p>By bringing these insights together, Bid Desk helps sales managers make more informed decisions when responding to group RFPs.</p>
      <h2>Explore three scenarios</h2>
      <ul class="scenarios">
        <li><a href="#meridian"><b>Take:</b> Recognize when an offer makes commercial sense without unnecessary negotiation.</a></li>
        <li><a href="#association"><b>Counter:</b> Identify a more favorable rate or package based on historical negotiation behavior.</a></li>
        <li><a href="#vanta"><b>Decline or reposition:</b> Recognize when requested dates do not make financial sense and explore alternatives.</a></li>
      </ul>
      <h2>Product scope</h2>
      <p>The initial product scope focuses on customers with available negotiation history. Supporting customers without direct historical evidence is a future iteration requiring further discovery. The comparable-group scenarios remain available for feedback. Their buyer intelligence is exploratory.</p>
      <h2>Help shape the product</h2>
      <p>Would having this information change how you respond to a group RFP? What’s missing?</p>
      <p>I’m looking for feedback from hotel sales and revenue management professionals.</p>
      <p class="quiet">This interactive prototype uses fictional data and illustrative calculations. It is not connected to live hotel systems.</p>
      <details class="assumptions">
        <summary>Model assumptions</summary>
        <p>The nets on the three RFPs use one simplified calculation. It is illustrative.</p>
        <p>Net = room revenue − variable cost − commission + food-and-beverage contribution − displacement.</p>
        <ul>
          <li>312 rooms.</li>
          <li>Variable cost is $45 per occupied room night.</li>
          <li>Food-and-beverage contribution is 30% of expected spend.</li>
          <li>Commission is 0% in-house and 10% for a third party, applied to room revenue.</li>
          <li>A 20% attrition allowance means the contract requires pickup of 80% of the block. It is not a guarantee those rooms are paid.</li>
        </ul>
        <p>Displacement is a fixed sample input, not calculated from the nights on the screen: $0 for Meridian, $17,300 for the Association, $84,400 for Vanta’s requested week, and $8,000 for the following week.</p>
        <p>Meeting-rental cash contribution, concession costs, complimentary rooms, and function-space displacement are excluded from the net. They are not treated as zero.</p>
        <p>A policy floor, a calculated break-even, and a higher contribution hurdle are different numbers. On Vanta’s requested dates the simplified break-even is $316.33, so the lowest whole-dollar rate that clears it is $317. The $280 figure is an illustrative policy floor. It does not clear that break-even.</p>
        <p>The stored nets are +$36,000, +$20,092, +$35,212, −$20,200, and +$56,200. The Association difference of $15,120 is $11,520 of room contribution after commission and $3,600 of assumed food contribution. The Vanta difference of $76,400 is the change in the stored displacement. Neither figure is a measured outcome.</p>
      </details>
    </article>
      ${sourcePanel()}
      </div>
    </div>`)
}

function render(options = {}) {
  hideChartTip()
  let raw = location.hash.replace(/^#/, "")
  if (raw === "inbox") {
    history.replaceState(null, "", `${location.pathname}${location.search}#pipeline`)
    raw = "pipeline"
  }
  if (!raw) {
    history.replaceState(null, "", `${location.pathname}${location.search}#meridian`)
    raw = "meridian"
  }
  const lookId = currentLookId()
  const id = lookId || currentId()
  if (raw === "about") {
    renderAbout()
    if (options.scroll !== "keep") window.scrollTo(0, 0)
    return
  }
  if (!id) {
    if (raw !== "pipeline") {
      shell("Not found — Bid Desk", `<p>No group RFP matches this link.</p><p><a class="back" href="#pipeline">Pipeline</a></p>`)
      return
    }
    renderInbox()
    if (options.scroll !== "keep") window.scrollTo(0, 0)
    return
  }
  rememberWorkspace(id)
  renderWorkspace(dealById(id))
  if (options.scroll === "keep") return
  window.scrollTo(0, 0)
}

function paintDecision(deal) {
  const decision = systemDecision(deal)
  const node = document.querySelector("[data-bind='decision']")
  if (node) {
    node.className = `decision-banner tone-${decisionTone(decision.stance)}`
    const stance = node.querySelector("[data-bind='decision-stance']")
    if (stance) stance.textContent = decisionHeading(decision.stance)
  }
  const reason = document.querySelector("[data-bind='decision-reason']")
  if (reason) reason.textContent = decision.reason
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
      ? "Draft only. Copy it. Nothing is sent from here."
      : rate < 185
        ? "Not ready to send. This trial is under the $185 policy floor. The recommendation is still $199."
        : "Trial only. The recommended rate is still $199. This draft follows the slider."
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
  paintDecision(deal)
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
          return `<li><a class="row" href="#look-${deal.id}"><span><span class="row-name">${esc(deal.planner)}</span><span class="row-meta">${esc(deal.account)}</span></span><span class="row-sign"><span>${esc(deal.history.sign.range)}</span><span class="row-meta">${esc(deal.history.sign.listNote)}</span></span></a></li>`
        })
        .join("")
    : `<li class="quiet">No planner or account matches.</li>`
}

let chartTip = null
let chartTipHit = null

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
  chartTipHit = null
  if (chartTip) chartTip.hidden = true
}

function showChartTip(hit) {
  if (!hit?.isConnected) {
    hideChartTip()
    return
  }
  chartTipHit = hit
  const node = ensureChartTip()
  node.innerHTML = hit.getAttribute("data-tip")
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

document.addEventListener("click", (event) => {
  const hit = event.target.closest?.("[data-tip]")
  if (hit) {
    showChartTip(hit)
    return
  }
  hideChartTip()
})

window.addEventListener("scroll", () => {
  if (chartTipHit) showChartTip(chartTipHit)
}, true)

document.addEventListener("submit", (event) => {
  if (event.target.id === "find-form") event.preventDefault()
})

function paintScenario(deal) {
  const source = currentScenario(deal)
  const yours = scenarioResult(deal, source)
  const fields = {
    revenue: money(yours.revenue),
    fbProfit: money(yours.fbProfit),
    rental: yours.rental ? money(yours.rental) : "Excluded",
    commission: money(yours.commission),
    variable: money(yours.variable),
    comp: yours.compCost ? money(yours.compCost) : "Excluded",
    displacement: money(yours.displacement),
    totalRevenue: money(yours.totalRevenue),
    net: money(yours.net, { sign: true }),
  }
  Object.entries(fields).forEach(([name, text]) => {
    const node = document.querySelector(`[data-bind="yours-${name}"]`)
    if (!node) return
    node.textContent = text
    const row = node.closest("tr")
    const label = node.getAttribute("data-tip-label") || ""
    const requested = row?.children[1]?.textContent || ""
    const recommended = row?.children[2]?.textContent || ""
    const tip = `<strong>${esc(label)}</strong><span>Requested ${esc(requested)}</span><span>Recommended ${esc(recommended)}</span><span>Your scenario ${esc(text)}</span>`
    row?.querySelectorAll("[data-tip]").forEach((cell) => cell.setAttribute("data-tip", tip))
    if (chartTipHit && row?.contains(chartTipHit)) showChartTip(chartTipHit)
  })
  const read = document.querySelector("[data-bind='your-read']")
  if (read) read.textContent = yourRead(deal, yours, source)
  const commandNet = document.querySelector("[data-bind='command-net']")
  if (commandNet) commandNet.textContent = money(yours.net, { sign: true })
}

document.addEventListener("input", (event) => {
  if (event.target.dataset.feedbackField) {
    state.feedback[event.target.dataset.feedbackField] = event.target.value
    sessionStorage.setItem("biddesk-feedback", JSON.stringify(state.feedback))
    if (state.feedbackStatus === "sent" || state.feedbackStatus === "empty" || state.feedbackStatus === "error") {
      state.feedbackStatus = ""
      const status = document.querySelector(".feedback-status")
      if (status) status.textContent = ""
    }
    return
  }
  if (event.target.hasAttribute("data-draft")) {
    const deal = dealById(event.target.dataset.deal)
    const key = scenarioKey(deal)
    state.draftDirty[key] = true
    state.drafts[key] = event.target.value
    return
  }
  if (event.target.dataset.scenario) {
    const deal = dealById(event.target.dataset.deal)
    const key = scenarioKey(deal)
    const source = currentScenario(deal)
    const name = event.target.dataset.scenario
    const value = Number(event.target.value)
    const next = Number.isFinite(value) ? value : 0
    if (name === "commissionPct") source.commission = next / 100
    else source[name] = next
    state.scenario[key] = {
      rate: source.rate,
      fbMin: source.fbMin,
      rental: source.rental,
      comps: source.comps,
      commission: source.commission,
    }
    if (!state.draftDirty[key]) {
      const text = responseDraft(deal, source)
      state.drafts[key] = text
      const draft = document.querySelector("[data-draft]")
      if (draft && document.activeElement !== draft) draft.value = text
    }
    paintScenario(deal)
    return
  }
  if (event.target.id === "find") {
    paintSearch(event.target.value)
    return
  }
  if (event.target.id === "rail-find") {
    const query = event.target.value.trim().toLowerCase()
    document.querySelectorAll(".rail-item").forEach((item) => {
      item.hidden = Boolean(query) && !(item.dataset.search || "").includes(query)
    })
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
  if (event.target.closest("[data-feedback-open]")) {
    openFeedback()
    return
  }
  if (event.target.closest("[data-feedback-close]")) {
    closeFeedback()
    return
  }
  const jump = event.target.closest("[data-jump]")
  if (jump) {
    document.getElementById(jump.dataset.jump)?.scrollIntoView({ behavior: "smooth", block: "start" })
    return
  }
  if (event.target.closest("[data-reset-scenario]")) {
    const deal = dealById(event.target.closest("[data-reset-scenario]").dataset.deal)
    const key = scenarioKey(deal)
    delete state.scenario[key]
    delete state.drafts[key]
    delete state.draftDirty[key]
    render({ scroll: "keep" })
    return
  }
  if (event.target.closest("[data-copy-feedback]")) {
    const text = feedbackText(state.feedback || {})
    const button = event.target.closest("[data-copy-feedback]")
    try {
      await navigator.clipboard.writeText(text)
      button.textContent = "Copied"
    } catch {
      button.textContent = "Select the notes and copy"
    }
    return
  }
  const yearsButton = event.target.closest("[data-years]")
  if (yearsButton) {
    const id = yearsButton.dataset.years
    state.showYears[id] = !state.showYears[id]
    render({ scroll: "keep" })
    return
  }
  if (event.target.closest("[data-reset-rate]")) {
    state.associationRate = 199
    render({ scroll: "keep" })
    return
  }
  const panelButton = event.target.closest("[data-panel]")
  if (panelButton) {
    state.panel[panelButton.dataset.deal] = panelButton.dataset.panel
    render({ scroll: "keep" })
    return
  }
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
  const draftNode = document.querySelector("[data-draft], [data-bind='draft']")
  const text = draftNode?.value ?? draftNode?.innerText ?? ""
  try {
    await navigator.clipboard.writeText(text)
    copyButton.textContent = "Copied"
    window.setTimeout(() => {
      if (copyButton.isConnected) copyButton.textContent = "Copy response"
    }, 1600)
  } catch {
    copyButton.textContent = "Select the reply and copy"
  }
})

document.addEventListener("submit", (event) => {
  if (!event.target.matches("[data-feedback-form]")) return
  event.preventDefault()
  const honey = event.target.querySelector("[name='botcheck']")
  if (honey && honey.value) return
  submitFeedback()
})

document.addEventListener("keydown", (event) => {
  if (!state.feedbackOpen) return
  if (event.key === "Escape") {
    event.preventDefault()
    closeFeedback()
    return
  }
  if (event.key !== "Tab") return
  const items = feedbackFocusables()
  if (!items.length) return
  const first = items[0]
  const last = items[items.length - 1]
  const active = document.activeElement
  if (!items.includes(active)) {
    event.preventDefault()
    ;(event.shiftKey ? last : first).focus()
    return
  }
  if (event.shiftKey && active === first) {
    event.preventDefault()
    last.focus()
  } else if (!event.shiftKey && active === last) {
    event.preventDefault()
    first.focus()
  }
})

window.addEventListener("hashchange", () => {
  if (state.feedbackOpen) closeFeedback()
  render()
})

runChecks()
render()
