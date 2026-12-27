---
number: 2
title: "Ordering owns order state exclusively"
status: accepted
---

# ADR-0002: Ordering owns order state exclusively

## Context

Shipping and Billing both wanted to mark orders complete, and briefly did, producing orders that were complete in two different senses.

## Decision

Only Ordering writes order state. Other contexts publish events; Ordering decides what they mean.

## Consequences

More events and a little more latency, against a single answer to "what state is this order in".
