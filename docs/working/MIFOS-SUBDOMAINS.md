# mifos — Candidate Subdomains

A worked example of the Subdomain / Bounded Context suggestions described in
`DomoCodeUp.md`, "Appendix: Grouping CodeDig! use cases by business relationship". Written
2026-09-28 from the CodeDig! corpus `DomoCodeDig-corpora/mifos`.

⚠️ **A reading, not a verified decomposition.** It is drawn from the eight Struts config
files, the Spring controller names and the package layout (`org.mifos.accounts.*`,
`org.mifos.customers.*`, …). It is the kind of suggestion DomoModeler would offer and a user
would then edit — useful as a reference answer when grading Claude-assisted suggestions.

## Why loans, but no checking

mifos is **microfinance** software. The background below is general domain knowledge, not
something read from the code: it was built by the Grameen Foundation for microfinance
institutions (MFIs) serving unbanked, mostly cash-economy clients.

- **Lending is the core business**, much of it Grameen-style **group lending**: clients
  belong to groups, groups to "centers", and members guarantee each other socially.
- **Cash moves in person.** A loan officer attends a center meeting and records repayments
  and deposits on a **collection sheet** (`collectionsheetaction`, `CollectionSheetREST`).
  No checks, cards or third-party payments.
- **Savings exist, checking does not.** Deposit and withdrawal are supported
  (`savingsDepositWithdrawalAction`) — the nearest thing to "deposit/withdraw funds" — but
  savings are often **mandatory and tied to a loan**, or small voluntary balances. Demand
  deposits usually need a **deposit-taking banking license**, and checks need membership in
  a **clearing system**; most MFIs have neither. So check writing, clearing and check imaging
  are simply not part of the domain.

## Subdomains

| Subdomain | Kind | Features (evidence in the code) |
|---|---|---|
| **Lending** | Core | Loan products; loan accounts including group and individual-within-group loans; disbursement; repayment; reversing a disbursement; rescheduling; multiple loans; cash-flow assessment (`loanproductaction`, `LoanAccount`, `loanDisbursementAction`, `repayLoanAction`, `reverseloandisbaction`, `groupIndividualLoanAccountAction`, `CashFlow`) |
| **Savings** | Core | Savings products; opening accounts; deposit/withdrawal; adjustments; closure; dormancy (`savingsAction`, `savingsDepositWithdrawalAction`, `savingsClosureAction`, `LatenessDormancy`) |
| **Customer Hierarchy** | Core | Client, group and center lifecycles; transfers between groups and offices; group membership; status changes; notes and history; search (`clientCustAction`, `groupCustAction`, `centerCustAction`, `clientTransferAction`, `addGroupMembershipAction`, `custSearchAction`) |
| **Field Collection** | Core — the MFI operating model | Meetings and schedules; collection sheets; bulk payments per group (`meetingAction`, `collectionsheetaction`, `applyGroupPaymentAction`) |
| **Products & Pricing** | Supporting | Product categories; product mix rules; fees; penalties; funds that capitalize loans; accepted payment types (`DefineProductMix`, `feeaction`, `Penalty`, `Fund`, `acceptedPaymentTypeAction`) |
| **Accounting** | Supporting | Chart of accounts; general-ledger and journal vouchers; inter-office transfers; transaction approval and audit; month and year-end closing (`CoaAdmin`, `singlegeneralledgeraction`, `journalvoucheraction`, `interofficetransferaction`, `yearEndProcessAction`, `MonthClosing`) |
| **Organization** | Supporting | Office hierarchy (head office → branches); holidays; personnel, i.e. loan officers (`ViewOfficeHierarchy`, `DefineNewOffice`, `Holiday`, `Personnel`) |
| **Questionnaires / Surveys** | Supporting | Poverty-scoring and social-impact surveys attached to clients and loans (`QuestionGroup`, `Questionnaire`, `viewAndEditQuestionnaire`) |
| **Reporting** | Generic | BIRT and Pentaho report upload, categories, parameters and data sources (`reportsAction`, `PentahoReporting`, `birtReportsUploadAction`) |
| **Data Import** | Generic | Bulk import of clients, loans and savings (`ImportClients`, `ImportLoans`, `ImportSavings`) |
| **Security & Administration** | Generic | Login; roles and permissions; system users; system settings; batch jobs (`loginAction`, `RolesAndPermissions`, `SystemUser`, `Batchjobs`) |

## Functionalities — supporting code, not use cases

These are reached by features in several Subdomains but are not exposed as endpoints of
their own:

- **Loan schedules and interest calculation** — the schedule logic spans the `schedule` and
  `calendar` packages.
- **Fee and penalty calculation.**
- **Savings interest posting.**
- **Holiday-aware rescheduling** of meetings and installments.
- **Posting to the general ledger** — what connects Lending and Savings to Accounting.

⚠️ **There is no fraud detection in mifos.** The nearest things are transaction approval and
audit (`approvetransactionsaction`, `audittransactionsaction`). An honest suggestion lists
nothing for it rather than inventing a context.

## A Bounded Context boundary the code makes visible

**"Account" means two different things:**

- In **Lending** and **Savings** it is a client's financial product — `AccountBO`, `LoanBO`,
  `SavingsBO`.
- In **Accounting** it is a general-ledger account — `COA`, `GLCode`.

Two models sharing one word is the textbook signal of separate Bounded Contexts. A
Claude-assisted suggestion should **split** these, not merge them because the name matches.
