# Ginzu Valuation

A discounted cash flow valuation of a public company, seeded with figures from its SEC filings that the user can change.

## Language

**Missing value**:
A figure that could not be found in the company's SEC filings for the period. It says nothing about the true amount.
_Avoid_: Zero, empty, default

**Real zero**:
A figure the company has none of.

**Estimated value**:
A figure derived from other reported figures because the company does not report it.
_Avoid_: Reported value

**Net operating loss (NOL)**:
The gross past losses that a company can still deduct from future taxable income.
_Avoid_: Deferred tax asset

**NOL tax asset**:
The tax a company expects to save by using its NOL. It is smaller than the NOL and is not a substitute for it.
_Avoid_: NOL
