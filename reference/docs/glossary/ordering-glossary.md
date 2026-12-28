# Ordering Glossary

The following is the Ubiquitous Language glossary for the Ordering Context. It provides a quick overview of the concepts and workflow involved in ordering products from the *Harborline Goods* online catalog.

Some terms used within are deliberately not fully defined here, including: *Capture*, *Dispatch*, *Fulfillment*, *Reservation* and *Backorder.* Although the Ordering team uses this in their vocabulary, they are not established by them and are not part of their model. Yet, a brief description of each is helpful to the team and others:

- **Capture** and **Dispatch** are *acts*, not things. Ordering sees the results of these actions: the `Payment Captured` event is defined in **Billing,** and refers to the moment that money is charged to the shopper's credit card. The `Shipment Dispatched` event is owned by **Shipping,** and declares when physical order items leave the facilities and are destined for customer delivery. Ordering then declares its own `Order Dispatched`.

- **Reservation** and **Backorder** belong to **Inventory**. Ordering holds a reference, never the data. An order item reservation is made to prevent the item from being allocated to a different customer, or even multiple customers. A backorder is established when an order item is out of stock in our inventory.

- **Fulfillment** is a *process spanning contexts*, so it belongs on the Context Map (such as in a saga), not inside one bounded context's model.

<!-- domo:generated id="glossary" model="model_docs_dm_v41851" -->

| Name | Type | Purpose | Definition |
| --- | --- | --- | --- |
| Billing Context | Bounded Context | The boundary for the software model that takes payment for orders. | Authorizes the full amount when an Order is placed, and captures it once every line is held. Reports a payment that is captured or declined. |
| Inventory Context | Bounded Context | The boundary for the software model that knows what stock there is and who it is held for. | Reserves the lines of a placed Order, names those it can't reserve, and reports when they are filled. |
| Ordering Context | Bounded Context | The boundary for the software model that coordinates orders through their lifecycle, from placement to fulfillment. | Accepts order details, places the order, manages its lifecycle of stages, supports cancellation, and sees the order through to dispatching by shipment. |
| Shipping Context | Bounded Context | The boundary for the software model that delivers orders. | Prepares an Order's shipment and reports when it leaves the fulfillment center. |
| Back Order Filled | Domain Event | Inventory Context: The signal that back-ordered lines of an Order now have stock. | Emitted by Inventory when stock arrives for lines that it could not reserve before. Names the lines it now holds. |
| Back Order Fill Recorded | Domain Event | Announces that back-ordered lines of an Order now have stock. | Emitted when Ordering records the lines that Inventory has filled. The Order stays Reserved. When no line is back-ordered any longer, its payment can be captured. |
| Buyer | Value Object | The shopper who placed the Order. | Known by identity only. A shopper may cancel or follow only their own Orders. |
| Cancel Order | Command | Asks Ordering to stop an order before it is dispatched. | Issued by the shopper who placed the Order, or when Billing declines the payment. Refused once the Order is dispatched. |
| Money | Value Object | A monetary value currently with an implied US dollar currency.<br><br>*Future:* Keeps an amount and its currency inseparable. | An amount in cents. It's currently assumed that all Money amounts are in US dollars.<br><br>*Future:* In the future an amount in cents will be paired with a currency. When currency is established, arithmetic across currencies is refused rather than silently converted. |
| Order | Aggregate | The consistency boundary for a purchase, and the only thing that may change order state. | A shopper's confirmed intent to buy, priced at the moment it is placed. Immutable once dispatched. |
| Order Canceled | Domain Event | Announces that an Order is canceled, by its shopper or because its payment was declined. | Emitted when an Order has been canceled, which triggers the reversal of inventory product reservation, payment, and shipping preparation. |
| Order Dispatched | Domain Event | Announces that an Order has left for its customer. | Emitted by Ordering when Shipping reports that the shipment has left the fulfillment center. From then on the Order can't change or be canceled. |
| Ordered Line | Record | An Order Line as Order Placed carries it. | Flat, so that a listener can map it without knowing Ordering's own types. Published as Order Line. |
| Order Id | Value Object | The identity of an Order, unique everywhere. | Made when the Order is placed, and never changed. It can't be guessed, and nobody has to read it: people use the Order Number. |
| Order Line | Entity | What was actually bought, and at what price. | One product and quantity within an Order, carrying the price agreed at placement rather than today's price. May be marked *back-ordered.* |
| Order Number | Value Object | What people call an Order by. | Assigned by Order Number Provider when the Order is placed, and never changed. Short enough to read out. It is never used to find an Order: that is what the Order Id is for. |
| Order Number Provider | Domain Service | Gives each Order the number that people call it by. | The Order asks it once Order Pricing has confirmed every price, so a rejected Order uses no number. The business decides the format. No two Orders are given the same one. |
| Order Placed | Domain Event | Announces a sale as a fact so other contexts can react. | Emitted once an Order is accepted. Inventory reserves against it and Billing authorizes payment. |
| Order Pricing | Domain Service | Confirms the prices that a shopper saw against the Catalog's official ones. | The Order asks it before deciding on Place Order. It queries the Catalog Context, which answers with a View for each SKU, and translates each into Ordering's own Product. A SKU that the Catalog doesn't have is left out. |
| Order Rejected | Domain Event | Announces that an Order was not accepted, because a price was not the Catalog's. | Emitted instead of Order Placed when Order Pricing does not confirm every price. The price may have changed while the shopper waited, or the request may have been altered. Nothing is reserved or charged. |
| Order Repository | Repository | Manages order persistence. | Stores and loads whole Orders by identity. Clients never reach an Order Line except through its Order. |
| Order Status | Value Object | The one place an order's stage is named. | Placed, Rejected, Reserved, Captured, Dispatched, or Canceled. Back-ordered lines do not change it; the line carries that. It also knows every stage the Order has reached, so a report of one already reached changes nothing. |
| Payment Authorized | Domain Event | Billing Context: The signal that funds for an Order are held. | Emitted by Billing when the full amount for an Order is approved and held, the first stage of a card payment. No money is drawn yet. That matters when lines are back-ordered: the whole amount stays held, and is drawn only once those lines are ready to ship. Payment Captured says when it is drawn. |
| Payment Captured | Domain Event | Billing Context: The signal that an Order becomes fulfillable. | Emitted by Billing when a previously authorized payment is taken. Until it arrives, nothing may be dispatched. |
| Payment Declined | Domain Event | Billing Context: The signal that an Order can't be paid for. | Emitted by Billing when a payment is refused. Ordering cancels the Order. |
| Payment Recorded | Domain Event | Announces that an Order is paid for and may be fulfilled. | Emitted when Ordering records the payment that Billing captured. The Order becomes Captured. Until then, nothing may be dispatched. |
| Place Order | Command | Asks Ordering to accept a purchase. | Carries the shopper and the lines to buy, each with the price that the shopper saw. The Order confirms those with Order Pricing: it is placed at the Catalog's prices, or rejected when any differs. Refused without at least one line, or with a quantity below one. |
| Price Difference | Record | A product whose price is not the one that the shopper saw. | Carried by Order Rejected, so that the shopper can decide again at the current price. |
| Product | Value Object | What the Catalog said about a product when the Order was placed. | A product's SKU, description, and price, taken from the **Catalog Context.** The price is the one agreed at placement; a later change in the Catalog does not change it. |
| Record Back Order Fill | Command | Tells the Order which of its back-ordered lines now have stock. | Issued when Inventory reports Back-Order Filled. The lines it names are no longer back-ordered. |
| Record Dispatch | Command | Tells the Order that its shipment has left. | Issued when Shipping reports Shipment Dispatched. The Order becomes Dispatched. Refused until it is paid for. |
| Record Payment | Command | Tells the Order that it has been paid for. | Issued when Billing reports Payment Captured. The Order becomes Captured. Refused until its stock is reserved. |
| Record Reservation | Command | Tells the Order that its stock is held, and which lines are not. | Issued when Inventory reports Stock Reserved. The Order becomes Reserved, and any lines not held are marked *back-ordered.* |
| Requested Line | Record | An Order Line as the shopper asks for it. | What Order Checkout sends: the product, how many, and the price that the shopper saw. The description and the official price come from Order Pricing. |
| Reservation Recorded | Domain Event | Announces that the stock for an Order is held. | Emitted when Ordering records the reservation that Inventory made. The Order becomes Reserved. Lines that could not be reserved are marked *back-ordered.* |
| Shipment Dispatched | Domain Event | Shipping Context: The signal that an Order has left. | Emitted by Shipping when an Order's items leave the fulfillment center for delivery to the customer. |
| Stage | Enum | One step in an Order's life. | Placed, Rejected, Reserved, Captured, Dispatched, or Canceled. |
| Stock Reserved | Domain Event | Inventory Context: The signal that an Order's stock is held. | Emitted by Inventory when it has reserved the lines of an Order. Names any lines that could not be reserved. |

<!-- /domo:generated -->
