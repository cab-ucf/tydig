// Florida Breast Cancer Foundation format. The LOI and the full application
// are submitted through ProposalCentral; FBCF publishes no page, font or
// margin rule, so this sets a conservative, readable default and the
// section() page-limit warning stays available once limits are confirmed
// from the portal. US letter, 11 pt, Libertinus Serif (built into Typst, so
// the container needs no font install).
#import "/lib/grant.typ": *
#import "/lib/brand.typ": accent, primary

#let fbcf(body) = {
  set page("us-letter", margin: 1in)
  set text(font: "Libertinus Serif", size: 11pt)
  set par(justify: true, leading: 0.55em)
  set block(spacing: 1em)
  show heading: set text(11pt)
  show heading.where(level: 1): it => block(above: 1.1em, below: 0.6em,
    text(fill: accent, weight: "bold", upper(it.body)))
  body
}

// The three things FBCF says it scores (Statement of Need): impact,
// research question, new investigator / multidisciplinary team. A proposal
// that does not answer all three in its own words is incomplete.
#let criterion(name, body) = block(above: 0.8em, below: 0.8em,
  inset: (left: 0.7em), stroke: (left: 1.5pt + accent))[
  #text(weight: "bold")[#name.] #body
]
