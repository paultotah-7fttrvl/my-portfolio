import { useEffect, useRef, useState } from "react";
import "./App.css";

const NAV_LINKS = [
  { id: "work", label: "Work" },
  { id: "approach", label: "Approach" },
  { id: "about", label: "About" },
  { id: "contact", label: "Contact" },
];

const CASE_STUDIES = [
  {
    id: "bid-desk",
    eyebrow: "Interactive prototype",
    title: "Bid Desk",
    meta: ["Negotiation Intelligence for Hotel Group Sales", "Interactive prototype | Product discovery"],
    problem:
      "What if hotel sales managers could understand how a customer buys before deciding how to sell to them? Bid Desk combines historical negotiation behavior with revenue management intelligence to help sales managers determine what a customer is likely to accept, evaluate the commercial impact of the business and make more informed decisions when responding to group RFPs.",
    approach:
      "Hotel sales and revenue management professionals can explore the prototype and share what is missing, or what would change how they respond to a group RFP. The interactive prototype is password protected.",
    outcome:
      "A clickable commercial workspace for three fictional group RFPs. It is a product-discovery tool, not a validated prediction, and it is not connected to live hotel systems.",
    link: "/biddesk/",
    linkLabel: "Explore Prototype",
    image: "/biddesk-hero.png",
    imageAlt: "Bid Desk landing page with the headline Know how they buy. Know what to offer. and illustrative uplift figures",
    images: [
      {
        src: "/biddesk-hero.png",
        alt: "Bid Desk landing page with the headline Know how they buy. Know what to offer. and illustrative uplift figures",
      },
    ],
  },
  {
    id: "hotel-scanner",
    eyebrow: "Live prototype",
    title: "Hotel Multi-Date Rate Scanner",
    meta: ["Pricing & Decision Support", "Live prototype"],
    problem:
      "Many travelers already know the hotel they want. When dates are flexible, comparing rates across stay options usually means repeating the same search again and again.",
    approach:
      "I framed the workflow around one preferred hotel, then designed a decision view that compares live rates across date combinations and lets travelers set a budget alert checked every six hours.",
    outcome:
      "Moved from problem framing to a deployed prototype using AI-assisted development, SerpAPI, GitHub, and Render—enough to test the booking logic and alerting experience with real rate data.",
    link: "https://hotelscanner.paul-totah.com",
    linkLabel: "View live prototype",
    image: "/hotel-scanner-landing.png",
    imageAlt: "Hotel Rate Scanner landing page with multi-date search and compare workflow",
    images: [
      {
        src: "/hotel-scanner-landing.png",
        alt: "Hotel Rate Scanner landing page with multi-date search and compare workflow",
      },
      {
        src: "/hotel-scanner-results.png",
        alt: "Hotel Rate Scanner comparison results showing best nightly rate across two date options",
      },
    ],
  },
  {
    id: "seven-feet-travel",
    eyebrow: "Shipped product",
    title: "Seven Feet Travel",
    meta: ["Customer Experience", "Live business"],
    problem:
      "As an independent travel advisor, I needed a site that earns a stranger’s trust and turns visitors into trip inquiries. A template wouldn’t reflect how I work or what my clients care about.",
    approach: (
      <>
        I built{" "}
        <a href="https://www.sevenfeettravel.com" target="_blank" rel="noreferrer">
          sevenfeettravel.com
        </a>{" "}
        from scratch with AI-assisted development and owned every product decision: layout,
        content, trust signals, and how the inquiry flow works. When something broke, I
        tracked down the cause and fixed it, including catching an exposed API key and
        moving it to secure deploy-time injection.
      </>
    ),
    outcome:
      "Shipped to production and still improving it with real use. It’s the site my business runs on, built and maintained end-to-end by me.",
    link: "https://www.sevenfeettravel.com",
    linkLabel: "View live site",
    image: "/seven-feet-travel-home.jpg",
    imageAlt: "Seven Feet Travel homepage with the headline Travel. Planned Your Way.",
    images: [
      {
        src: "/seven-feet-travel-home.jpg",
        alt: "Seven Feet Travel homepage with the headline Travel. Planned Your Way.",
      },
      {
        src: "/seven-feet-planning.png",
        alt: "Seven Feet Travel planning page showing the transparent fee structure for hotels, cruises, and custom itineraries",
      },
    ],
  },
  {
    id: "household-fit",
    eyebrow: "Independent concept",
    title: "Household Fit: Rethinking Pet Sitter Search",
    meta: ["Marketplace & Search Experience", "Interactive prototype"],
    problem:
      "A high rating says a sitter is generally well regarded. It says less about whether that home fits a particular pet: who else lives there, how the dogs play, and what the owner still needs to confirm.",
    approach:
      "I treated search as a household-fit problem and built an interactive prototype around a real pet and six fictional sitters. Returning owners can confirm, correct, or dismiss what past stays suggest before it changes the order of results. Someone with little history still gets eligible homes, plus one optional question. Two sitters can be compared, with the gaps named, before anyone is contacted. I also set success metrics, an A/B test plan, and the sample size for a future experiment. Those figures are planning assumptions.",
    outcome:
      "The prototype is something you can click through: search, comparison, and a simulated contact. It does not book a stay, and it does not claim a measured lift.",
    disclaimer:
      "This is an independent product exploration. It is not affiliated with or endorsed by Totah Pet Care. The sitters, pets, and results in the prototype are fictional.",
    link: "/totah-pet-care/",
    linkLabel: "Explore Live Prototype",
    prominent: true,
    image: "/rover-search.png",
    imageAlt: "Household Fit search results showing homes that can take Milo, with a short reason for each match",
    images: [
      {
        src: "/rover-search.png",
        alt: "Household Fit search results showing homes that can take Milo, with a short reason for each match",
      },
      {
        src: "/rover-compare.png",
        alt: "Help Me Choose comparison of two fictional sitters, including play style, price, and what is still unknown",
      },
    ],
  },
];

const SKILL_GROUPS = [
  {
    title: "Product Discovery & Strategy",
    body: "Customer discovery, problem framing, product strategy, roadmap prioritization, PRDs, user stories, and experimentation.",
  },
  {
    title: "Data, Analytics & Platforms",
    body: "Business intelligence, reporting workflows, product analytics, forecasting, pricing, API integrations, and platform requirements.",
  },
  {
    title: "Execution & Product Operations",
    body: "Cross-functional delivery, release readiness, stakeholder management, defect triage, root cause analysis, and process optimization.",
  },
  {
    title: "AI & Rapid Prototyping",
    body: "Claude Code, Cursor, MCP, GitHub, Figma, API integration, AI-assisted development, and workflow automation.",
  },
];

const APPROACH_STEPS = [
  {
    title: "Find the real workflow friction",
    body: "I start with the job someone is trying to finish—not the feature request. The useful problem is usually buried inside a pricing, forecast, onboarding, or adoption workflow.",
  },
  {
    title: "Tie it to a business reason",
    body: "Every product direction needs a commercial why: revenue leakage, slow time-to-value, weak activation, or decision latency. If the business reason is fuzzy, the roadmap will be too.",
  },
  {
    title: "Define a shippable path",
    body: "I turn the problem into a clear workflow, requirements, and tradeoffs. The goal is not a perfect vision deck—it is a direction engineering, design, and go-to-market can actually execute.",
  },
  {
    title: "Prototype and pressure-test",
    body: "I use AI-assisted tools to move from judgment to something testable quickly: flows, logic, and interfaces people can react to before a full build cycle.",
  },
];

const PROOF_POINTS = [
  {
    title: "Enterprise SaaS at SAP",
    body: "Managed a portfolio of 20–30 Fortune 500 enterprise customers representing €45M–€60M in annual contract value. Partnered with customers and internal teams to resolve complex challenges, support successful product deployments, improve adoption, and turn customer feedback into meaningful improvements. Reduced escalations by 40% while strengthening customer relationships and business outcomes.",
  },
  {
    title: "Hospitality Technology at Duetto",
    body: "Led product initiatives across reporting, analytics, forecasting, and revenue management technology supporting more than 6,300 hotels worldwide. Translated customer needs into product improvements, worked with engineering and design teams to deliver new capabilities, and introduced AI-assisted workflows that improved efficiency and reduced backlog. Combined firsthand hospitality experience with technology to build solutions that address real operational challenges.",
  },
  {
    title: "Hotelier",
    body: "Built a hospitality career spanning 12 hotels, progressing from guest services and night audit at Best Western to sales, revenue strategy, and commercial leadership roles at Modus Hotels, Hyatt, and Pan Pacific. Managed multimillion-dollar revenue portfolios, developed successful sales teams, and drove revenue growth through strategic account management, pricing, and group business. This hands-on experience shaped a deep understanding of hotel operations, profitability, and the decisions that drive performance.",
  },
  {
    title: "Earlier Career in Nonprofits",
    body: "Began a career in research and nonprofit program management, starting as a Research Analyst at PBS before moving into Program Manager roles at the American Political Science Association and the National Association of Child Care Resource & Referral Agencies.",
  },
];

function useInView(threshold = 0.18) {
  const ref = useRef(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return undefined;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setInView(true);
      },
      { threshold }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [threshold]);

  return [ref, inView];
}

function CaseStudy({ study, index }) {
  const [ref, inView] = useInView(0.16);

  return (
    <article
      ref={ref}
      className={`case-study${inView ? " in-view" : ""}`}
      style={{ transitionDelay: `${index * 0.08}s` }}
    >
      <div
        className={`case-media${study.placeholder ? " placeholder" : ""}${
          study.images?.length ? " case-media-stack" : ""
        }${study.image?.endsWith(".png") || study.images ? " product-shot" : ""}${
          study.mediaClass ? ` ${study.mediaClass}` : ""
        }`}
      >
        {study.placeholder ? (
          <span>{study.placeholder}</span>
        ) : study.images?.length ? (
          study.images.map((image) => (
            <img key={image.src} src={image.src} alt={image.alt} />
          ))
        ) : (
          <img src={study.image} alt={study.imageAlt} />
        )}
      </div>
      <div className="case-body">
        <p className="eyebrow">{study.eyebrow}</p>
        <h3>{study.title}</h3>
        <ul className="case-meta">
          {study.meta.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <div className="case-block">
          <strong>Problem</strong>
          <p>{study.problem}</p>
        </div>
        <div className="case-block">
          <strong>What I did</strong>
          <p>{study.approach}</p>
        </div>
        <div className="case-block">
          <strong>Result</strong>
          <p>{study.outcome}</p>
        </div>
        {study.disclaimer && <p className="case-disclaimer">{study.disclaimer}</p>}
        {study.link &&
          (study.prominent ? (
            <a className="case-cta" href={study.link}>
              {study.linkLabel}
            </a>
          ) : (
            <a
              className="case-link"
              href={study.link}
              {...(/^https?:/i.test(study.link) ? { target: "_blank", rel: "noreferrer" } : {})}
            >
              {study.linkLabel} →
            </a>
          ))}
      </div>
    </article>
  );
}

export default function App() {
  const [scrolled, setScrolled] = useState(false);
  const [heroRef, heroInView] = useInView(0.12);
  const [approachRef, approachInView] = useInView(0.12);
  const [skillsRef, skillsInView] = useInView(0.12);
  const [contactRef, contactInView] = useInView(0.16);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const scrollTo = (id) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className="portfolio">
      <nav className={`site-nav${scrolled ? " scrolled" : ""}`}>
        <div className="nav-links">
          {NAV_LINKS.map((link) => (
            <button key={link.id} type="button" onClick={() => scrollTo(link.id)}>
              {link.label}
            </button>
          ))}
        </div>
      </nav>

      <section id="hero" className="hero" ref={heroRef}>
        <div className="hero-media" aria-hidden="true">
          <img
            src="/hero-sf.jpg"
            alt=""
            fetchPriority="high"
          />
        </div>
        <div className={`hero-content${heroInView ? " is-visible" : ""}`}>
          <p className="eyebrow">People, Products & Possibilities</p>
          <h1 className="hero-brand">
            <em>Paul</em> Totah<span>.</span>
          </h1>
          <p className="hero-title">
            Turning complex customer problems into practical product solutions.
          </p>
          <p className="hero-copy">
            I bring together customer discovery, commercial strategy, enterprise SaaS
            experience and AI-assisted prototyping to build products that solve real
            problems.
          </p>
          <ul className="hero-skills">
            <li>Product Strategy</li>
            <li>Enterprise SaaS</li>
            <li>Data & Analytics</li>
            <li>AI & Rapid Prototyping</li>
          </ul>
          <button type="button" className="primary-cta" onClick={() => scrollTo("work")}>
            See selected work ↓
          </button>
        </div>
      </section>

      <section id="work" className="section">
        <div className="section-inner">
          <div className="section-heading">
            <p className="eyebrow">Selected work</p>
            <h2>Product thinking in practice.</h2>
            <p>
              A hotel group-sales prototype, a live rate scanner, the travel
              business I run, and an independent search concept. Each one starts
              with a customer problem and a chance to see whether the idea holds up.
            </p>
          </div>
          <div className="case-list">
            {CASE_STUDIES.map((study, index) => (
              <CaseStudy
                key={study.id}
                study={study}
                index={index}
              />
            ))}
          </div>
        </div>
      </section>

      <section id="approach" className="section">
        <div className="section-inner">
          <div className="section-heading">
            <p className="eyebrow">How I work</p>
            <h2>A practical path from friction to a testable product idea</h2>
            <p>
              A method that stays useful whether the next step is a prototype, a
              PRD, or a sharper problem statement.
            </p>
          </div>
          <div className="approach-grid" ref={approachRef}>
            {APPROACH_STEPS.map((step, index) => (
              <article
                key={step.title}
                className={`approach-item${approachInView ? " in-view" : ""}`}
                style={{ transitionDelay: `${index * 0.08}s` }}
              >
                <span className="index">0{index + 1}</span>
                <h3>{step.title}</h3>
                <p>{step.body}</p>
              </article>
            ))}
          </div>
          <div className="skills-block" ref={skillsRef}>
            <p className="eyebrow">Core skills</p>
            <div className="approach-grid">
              {SKILL_GROUPS.map((group, index) => (
                <article
                  key={group.title}
                  className={`approach-item${skillsInView ? " in-view" : ""}`}
                  style={{ transitionDelay: `${index * 0.08}s` }}
                >
                  <span className="index">0{index + 1}</span>
                  <h3>{group.title}</h3>
                  <p>{group.body}</p>
                </article>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section id="about" className="section about-section">
        <div className="section-inner about-grid">
          <div className="about-copy">
            <p className="eyebrow">About</p>
            <h2>My path into product started before the title did.</h2>
            <p>
              I have worked across nonprofit programs and research, enterprise
              SaaS at <strong>SAP</strong>, hospitality technology at{" "}
              <strong>Duetto</strong>, and hotel sales and operations with{" "}
              <strong>Hyatt</strong>, <strong>Pan Pacific</strong>,{" "}
              <strong>Modus</strong>, and <strong>Best Western</strong>. Much
              of that time was spent close to the customer problems products
              are meant to solve.
            </p>
            <p>
              Formal product management is a newer chapter. What I bring is the
              judgment from those jobs: customer workflows, commercial decisions,
              and enterprise delivery. Hospitality is one place I learned it. I
              use that same judgment, with tools like <strong>Claude</strong> and{" "}
              <strong>Cursor</strong>, on search, marketplaces, and operations
              software.
            </p>
          </div>
          <div className="proof-points">
            {PROOF_POINTS.map((point) => (
              <article key={point.title}>
                <h3>{point.title}</h3>
                <p>{point.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="contact" className="section contact-section">
        <div className="section-inner">
          <div
            ref={contactRef}
            className={`contact-panel${contactInView ? " in-view" : ""}`}
          >
            <p className="eyebrow">Contact</p>
            <h2>Let’s Connect</h2>
            <p>Great conversations often start with a simple hello.</p>
            <p>
              Whether it’s a product challenge, an interesting opportunity, or
              just a chance to exchange ideas, I’m always open to connecting.
              Drop me an email, find me on LinkedIn, or take a look at my
              resume.
            </p>
            <div className="contact-actions">
              <a className="primary" href="mailto:paultotah@gmail.com">
                Email Paul
              </a>
              <a
                className="secondary"
                href="https://linkedin.com/in/paultotah/"
                target="_blank"
                rel="noreferrer"
              >
                LinkedIn
              </a>
              <a className="secondary" href="/Paul-Totah-Resume.pdf">
                Resume
              </a>
            </div>
          </div>
        </div>
      </section>

      <footer className="site-footer">
        <span>People, Products & Possibilities</span>
        <span>© 2026 Paul Totah</span>
        <span className="photo-credit">
          Photo by{" "}
          <a href="https://commons.wikimedia.org/wiki/File:Golden_Gate_Bridge_and_San_Francisco_skyline_from_Hawk_Hill_at_Blue_Hour_dllu.jpg">
            Daniel L. Lu
          </a>
          ,{" "}
          <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>
          . Cropped and converted to black and white.
        </span>
      </footer>
    </div>
  );
}
