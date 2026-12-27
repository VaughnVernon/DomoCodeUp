---
number: 3
title: "Split shipments for partial stock"
status: proposed
---

# ADR-0003: Split shipments for partial stock

## Context

When only part of an order can be reserved, we can ship what we have or wait for the rest. This is the open hotspot on the **Order Fulfillment Flow** model.

## Decision

Proposed: ship available lines immediately, backorder the rest, with no second delivery charge.

## Consequences

Higher carrier costs and a more complex returns story; faster delivery of most lines.
