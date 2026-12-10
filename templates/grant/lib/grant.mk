# What every grant family's Makefile shares: the whole application as one,
# opened by its checklist (make full); the budget as Excel (make budget), or a
# filled-in one read back (make budget-import); and one PDF per attachment.

full: all
	TYPST=$(TYPST) python3 lib/assemble.py

budget: out/budget.xlsx
out/budget.xlsx: grant.yaml budget.yaml lib/budget.typ lib/budget_xlsx.py \
  $(wildcard budget-excel.yaml docs/*.xlsx)
	TYPST=$(TYPST) python3 lib/budget_xlsx.py

# a filled-in workbook back into budget.yaml: the newer of one uploaded as
# docs/budget-filled.xlsx and out/budget.xlsx as edited here
FILLED ?= $(or $(firstword $(shell ls -t docs/budget-filled.xlsx \
  out/budget.xlsx 2>/dev/null)),out/budget.xlsx)
budget-import:
	TYPST=$(TYPST) python3 lib/budget_xlsx.py import $(FILLED)

out/%.pdf: %.typ $(DEPS)
	@mkdir -p out build
	$(TYPST) compile $(call deps,$*) $< $@

# A PDF also depends on every file its last compile read (typst's list, in
# build/), wherever it is; one since deleted (an empty rule each) rebuilds it.
deps = --deps build/$(1).d --deps-format make
-include $(wildcard build/*.d)
$(filter-out %:,$(foreach d,$(wildcard build/*.d),$(file <$d))):

clean:
	rm -rf out build
