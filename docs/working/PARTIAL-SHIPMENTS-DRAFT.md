# Partial shipments: draft of the model changes

**A draft for Vaughn to review (2026-12-29). None of it is in the Domo models, and none of it has been tried.** It is what D47 describes: a change to the
business, made after the handlers are written, to show what regenerating does. Vaughn may use it in a video.

## The change in one paragraph

When placing an order, the shopper chooses whether it ships **together,** as now, or **as available.** An order that ships as available is
paid for and dispatched in parts: the lines in stock first, and each back-ordered line once it is filled. An order that ships together behaves
exactly as it does today.

## To decide first

| | Question | Suggestion |
| --- | --- | --- |
| 1 | What is the choice called? | An Enum, **Shipping Choice,** with `Together` and `AsAvailable`. The Field is `shipping` |
| 2 | Does the Order need a new Stage, such as Partly Dispatched? | No. A Stage says how far the whole Order is: Captured once every line is paid for, and Dispatched once every line has left. The View lists which lines have gone |
| 3 | What does canceling do after the first shipment? | It cancels the lines that haven't left. The Order becomes Canceled, and Order Canceled names those lines, so Billing refunds and Inventory releases only them |
| 4 | Can an order that ships together be paid for or dispatched in part? | No, it is refused |
| 5 | Is there a second delivery charge? | No, as ADR-0003 proposes. The Domo models have no delivery charge at all |
| 6 | Does Billing's payment provider allow several captures against one authorization, and for how long? | To find out. If it doesn't, Billing authorizes each part, and Ordering's models stay as drafted here |

## Decisions to record

- **ADR-0003,** Split shipments for partial stock: accept it, with the shopper's choice added.
- **ADR-0001,** Reserve stock before capturing payment: its exception for back-ordered lines then applies only to an order that ships together.
- **D25** in the plan: from "no payment is drawn while a line is back-ordered" to "no payment is drawn *for* a back-ordered line".

## Domain Model

| Element | Change |
| --- | --- |
| **Shipping Choice** | New Enum: `Together`, `AsAvailable` |
| **Order** | Add `shipping: ShippingChoice`, ReadOnly |
| **Order Line** | Add `paymentId: Id` and `shipmentId: Id`, both Optional. They say whether the line is paid for and has left, and they recognize a repeat |
| **Place Order** | Add `shipping: ShippingChoice` |
| **Record Payment** | Add `paidLines: List<Id>` |
| **Record Dispatch** | Add `dispatchedLines: List<Id>` |
| **Order Placed** | Add `shipping: ShippingChoice` |
| **Payment Recorded** | Add `paidLines: List<Id>`, and `unpaidLines: List<Id>`, Derived and Optional |
| **Order Dispatched** | Add `dispatchedLines: List<Id>`, and `remainingLines: List<Id>`, Derived and Optional |
| **Order Canceled** | Add `canceledLines: List<Id>`, Derived |
| **Payment Captured** (Billing) | Add `capturedLines: List<Id>` |
| **Shipment Dispatched** (Shipping) | Add `dispatchedLines: List<Id>` |

`unpaidLines` and `remainingLines` follow `backOrderedLines` on Back-Order Fill Recorded: the Event says what is left, so whoever receives it
needn't work that out.

Definitions to revise: Order, Order Line, Order Status, Record Payment, Record Dispatch, Cancel Order, Payment Recorded, Order Dispatched, Order Canceled,
Payment Authorized, and Billing Context. Then refresh the Glossary.

## Event Model

**No new Threads are needed.** The same Fields are added to the elements in these Threads, with their Mapped Froms, and these scenarios:

| Thread | Fields | New scenarios |
| --- | --- | --- |
| **Place Order** | `shipping`, from Order Checkout to Order Placed | Places an order that ships as available |
| **Record Payment** | `paidLines`, from Payment Captured through its listener | Records a payment for the lines in stock<br>Records the payment for the last line<br>Refuses payment for a back-ordered line<br>Refuses payment for part of an order that ships together<br>Refuses a line that the order does not have<br>Ignores a payment already recorded, while another line is unpaid |
| **Record Dispatch** | `dispatchedLines`, from Shipment Dispatched through its listener | Records a first shipment<br>Records the last shipment<br>Refuses a line not yet paid for<br>Refuses part of an order that ships together<br>Refuses a line that the order does not have<br>Ignores a dispatch already recorded, while another line remains |
| **Cancel Order** | `canceledLines` | Cancels what has not shipped |
| **View Order Status: Captured** | | Paid for in part: still Reserved |
| **View Order Status: Dispatched** | `dispatchedLines` and `shipmentIds`, both adding up over several Events | Dispatched in part: still Reserved, or Captured if every line is paid for |
| **View Order Status: Canceled** | | Canceled after a first shipment |

- **The View's `shipmentId` becomes `shipmentIds`.** It and `dispatchedLines` are Derived, as `filledLines` is, so each has a handler.
- **Every scenario with an Order Placed, a Payment Recorded, an Order Dispatched, or an Order Canceled** needs values for the new Fields. In the existing ones, `shipping` is
  `Together`, and all of the lines are named. What they expect doesn't change otherwise, which shows that today's behavior is kept.
- **Record Back-Order Fill and Record Reservation don't change.** The Enrichment Trait on Back-Order Fill Recorded's `filledLines` can go if Billing's listener maps from it.
- **In Billing's Threads,** Capture Payment needs the lines and an amount.
- **For the video,** the second round of payment and dispatch would be easier to see as Threads of their own, such as "Record Payment: Second Shipment". Whether
  the assembler and the generator accept two Threads with the same Command and the same Event has to be tried first.

## Published Language

| Contract | Change | Version |
| --- | --- | --- |
| Order Placed | `shipping` | A new minor version: it only adds |
| Order Dispatched | `dispatchedLines`, `remainingLines` | A new major version: it used to mean that the whole order had left |
| Order Canceled | `canceledLines` | A new major version: it used to mean the whole order |
| Back-Order Fill Recorded | `filledLines`, which its contract doesn't have now | A new minor version |

All four are Drafts now. For the video, publish them first, so that the change shows new versions beside the published ones.

## What regenerating should show

This is what I expect, not something that has been run.

| Handler | Expected |
| --- | --- |
| `PlaceOrderHandler`, `RecordPaymentHandler`, `RecordDispatchHandler`, and `CancelOrderHandler` | Untouched. The type check points to each, because an Event or the Order now needs more |
| `OrderStatusViewStatusHandler` | Untouched, and the type check says nothing. **A scenario's test fails instead,** since a payment no longer always means Captured |
| A handler for each of the View's `dispatchedLines` and `shipmentIds` | New, and named as unwritten |
| `RecordReservationHandler`, `RecordBackOrderFillHandler`, and the others | Untouched, and still right |

That is the point to demonstrate: nothing written is lost, and what needs attention is found by the compiler or by a scenario.

## Before a video

- **`domo-codeup generate` has to work against Domo Modeler** (the brief's piece 19). Until then, regenerating is only possible from this repository.
- **Make the change in a copy of the Ordering models,** so that it can be recorded more than once.
- **Rehearse it once from start to finish,** including `/codeup` on the changed Threads.
