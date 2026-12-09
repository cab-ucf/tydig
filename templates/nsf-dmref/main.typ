// The Project Description (15 pages, Results from Prior NSF Support within
// them) and References Cited, for NSF 27-504: the work tied to the three
// DMREF objectives, and the Project Management Plan it requires (the loop,
// each person's role, partners, milestones). One document, so @citations
// resolve; `make` cuts it where References Cited starts. A grey [prompt] is
// what reviewers look for there, by NSF's two criteria and DMREF's three.
#import "/lib/nsf.typ": *
#show: nsf
#let P = G.program
#let partners = G.at("partners", default: ())

#section("description", none, limit: G.limits.description)[
  = Overview and objectives
  #todo[The materials, the property they must have, why equilibrium routes cannot reach it, and the
  design rule this project will establish @pappg. A past DMREF team: the significantly new direction.]
  #for (i, a) in G.aims.enumerate() [*Aim #(i + 1). #a.title.* #a.summary \ ]

  = The DMREF objectives
  #for (i, o) in P.objectives.enumerate() [
    *#(i + 1). #o.* #todo[Which aims and activities serve it, and how.] \
  ]

  = Background and relation to prior work
  #todo[The state of the art, and the gap this work fills.]

  = Preliminary results
  #todo[What shows the loop can work. Label simulated figures as simulations.]

  = Research plan
  #for (i, a) in G.aims.enumerate() [
    == Aim #(i + 1): #a.title
    #todo[Approach, expected results, risks and alternatives; how synthesis, characterization,
    theory, computation and data science each change what the others do next.]
  ]

  == Data
  #todo[What the loop records, in which formats and repositories, under which open licenses; how it
  is FAIR and free without request. The Data Management and Sharing Plan gives the details.]

  = Project Management Plan
  #todo[How each part, data and workforce development included, feeds the iterative loop, across
  institutions; how often the team meets, shares data and decides what comes next.]

  *Roles.*
  #for p in G.investigators + partners [
    *#p.name* (#p.at("role", default: p.at("organization", default: ""))):
    #p.at("does", default: todo[their part in the loop]). \
  ]
  #if partners.len() > 0 [
    #todo[What each partner brings, how the collaboration benefits the team, and how it is run
    (no NSF funds go to a partner).]
  ]

  == Milestones and timeline
  #timeline()
  #todo[The milestones, and the measure that says each is met.]

  = Broader Impacts
  #todo[Benefit to society: training across theory, computation, experiment and data; broadening
  participation; the open data and software; how each is done and assessed.]

  #prior()
]

#section("references", "References Cited")[
  #bibliography("/refs.bib", title: none, style: G.at("style", default: "american-chemical-society"))
]
