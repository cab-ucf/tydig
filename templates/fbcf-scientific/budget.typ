// The 12-month line-item budget and its narrative. Numbers: budget.yaml,
// through lib/budget.typ; roles: grant.yaml. FBCF caps the whole award at
// \$100,000 including at most 20% indirect, so both are checked here.
#import "/lib/fbcf.typ": *
#import "/lib/budget.typ": budget, warn, money, B, direct, fa
#show: fbcf

#let effort(p) = str(calc.round(p.months.first() / 12 * 100, digits: 1)) + "%"
#let total = direct.first() + fa.first()

#section("budget", "12-month Budget and Narrative")[
  #warn
  #if B.rates.fa > 0.20 { block(fill: red, inset: 6pt, width: 100%,
    text(white, weight: "bold")[Indirect at #(B.rates.fa * 100)%: the FBCF cap is 20%.]) }
  #if total > 100000 { block(fill: red, inset: 6pt, width: 100%,
    text(white, weight: "bold")[Total #money(total): the FBCF cap is \$100,000.]) }

  #table(columns: (1fr, auto, auto), inset: 5pt, stroke: 0.4pt,
    align: (left, right, right),
    table.header([*Item*], [*Effort*], [*Cost*]),
    ..budget.personnel.map(p => ([#p.name, salary], effort(p),
      money(p.salary.first()), [#h(1em) fringe], [], money(p.fringe.first()))).flatten(),
    ..budget.other.map(o => (o.item, [], money(o.cost.first()))).flatten(),
    [*Direct costs*], [], [*#money(direct.first())*],
    [Indirect at #(B.rates.fa * 100)%], [], money(fa.first()),
    [*Total request*], [], [*#money(total)*])

  = Narrative

  *Personnel.* Who, at what effort, and why that effort is the right
  amount for what they do.

  *Supplies.* What is consumed, and why each class of material is needed
  rather than a cheaper substitute.

  *Core services.* Name the core and what it measures. A measurement that
  is assumed rather than made is silently absorbed into the parameter
  estimates downstream.

  *Indirect.* FBCF caps indirect at 20% of the base. Patient-care and
  equipment costs sit outside that base: mark them `fa: false` in
  budget.yaml.
]
