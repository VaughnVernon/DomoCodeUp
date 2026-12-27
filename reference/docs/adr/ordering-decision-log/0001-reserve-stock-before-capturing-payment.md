---
number: 1
title: "Reserve stock before capturing payment"
status: accepted
---

# ADR-0001: Reserve stock before capturing payment

## Context

An order can fail either because stock ran out or because payment declined. Doing them in the wrong order means refunding shoppers for goods we never had.

## Decision

Reserve stock first, then capture payment. A reservation expires after 15 minutes, except while any line of the order is back-ordered: Inventory then keeps the lines it holds, so that the order can ship whole.

## Consequences

A declined payment leaves a reservation to release, so Inventory must handle expiry. In exchange we never take money for stock we cannot ship.
