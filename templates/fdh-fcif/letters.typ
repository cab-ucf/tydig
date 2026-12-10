// Letters of Support: one per entry under letters: in grant.yaml, a page
// each, in one PDF: third parties vouching for the study and its methods.
// Send each draft to its author to sign on their letterhead.
#import "/lib/fdh.typ": *
#show: fdh
#for l in G.at("letters", default: ()) { letter(l) }
