# Business rules

One rule per section, grouped by domain area. An ID is never reused.

**Why there are no rules yet.** The design spec classified the whole corpus as
`RF` and `RNF`, without using business rules, and the migration **preserved that
classification**. Reclassifying now — sending here the requirements that
would survive a complete rewrite of the interface, such as the stable logical identity
or the retention rule with immunity of the pointed-to version — would change the IDs
of items cited dozens of times in the spec and in the implementation plans, with no
immediate gain.

Accepted consequence: for now, domain rules that would fit here live among the
`FR` items. Reclassifying is a documentation architecture decision with a real cost:
if it is taken, record an ADR first, and revoke each `FR` pointing to the `BR` that
replaces it, instead of deleting it.

A **new** domain rule, one that does not come from the spec, is born here directly.
