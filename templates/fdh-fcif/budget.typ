// The 12-month line-item budget and its narrative (FOA 11): each person's
// position and effort, each cost justified. Numbers: budget.yaml, through
// lib/budget.typ; roles: grant.yaml. Paste the narrative into the DOH budget
// template where the portal asks for it.
#import "/lib/fdh.typ": *
#import "/lib/budget.typ": budget, warn, money, B
#show: fdh

#let who(p) = G.investigators.find(i => i.name == p.name)
#let effort(p) = str(calc.round(p.months.first() / 12 * 100, digits: 1)) + "%"
#section("budget", "12-month Budget and Narrative")[
  #warn
  #if B.rates.fa > 0.15 { block(fill: red, inset: 6pt, width: 100%,
    text(white, weight: "bold")[Indirect at #(B.rates.fa * 100)%: the cap is 15%.]) }
  #table(columns: (1fr, auto, auto), inset: 5pt, stroke: 0.4pt,
    align: (left, right, right),
    table.header([*Item*], [*Effort*], [*Cost*]),
    ..budget.personnel.map(p => ([#p.name, salary], effort(p),
      money(p.salary.first()), [#h(1em) fringe], [], money(p.fringe.first()))).flatten(),
    ..budget.other.map(o => (o.item, [], money(o.cost.first()))).flatten(),
    [*Direct costs*], [], money(budget.direct.first()),
    [Indirect at #(B.rates.fa * 100)%], [], money(budget.fa.first()),
    [*Total requested*], [], [*#money(budget.total.first())*])

  = Personnel
  #for p in budget.personnel {
    let i = who(p)
    [*#p.name#if i != none [, #i.role]* (#effort(p) effort,
      #p.months.first() calendar months).
      #if i != none { i.at("duties", default: todo[duties]) } else { todo[duties] } \ ]
  }

  = Other direct costs
  #for o in budget.other [
    *#o.item* (#money(o.cost.first())). #todo[why the project needs it]
    #if o.category == "equipment" and o.cost.first() > 5000 [
      Over \$5,000: subject to the Department's review and approval.]
    #if o.category == "subaward" [#todo[its purpose, and why this vendor
      alone can do it; pre-approved in the budget template]] \
  ]

  = Indirect costs
  #(B.rates.fa * 100)%, within the 15% cap; space and facilities count
  here, never as direct costs.
]
