
Status: In progress. HLD, LLD, runtime verification and initial setup commit are pending.

## 1. Problem understanding
AICTE problem statement ke according, PGDM institutions detailed student data submit karti hain, jabki other institutions primarily aggregate statistics submit karti hain. Aggregate counts se individual identity, duplicate records aur admission inconsistencies verify karna difficult hai. Proposed system student-level submissions aur monitoring support karega.

## 2. Important terminology
| Term | Meaning |
|---|---|
| APAAR | Automated Permanent Academic Account Registry; 12-digit academic identifier, format alone is not identity verification |
| Approved intake | Authorized admission capacity for a programme and session |
| Actual enrolment | Students actually enrolled |
| Supernumerary seats | Additional seats governed by applicable approval rules |
| NRI | Non-Resident Indian |
| OCI | Overseas Citizen of India |
| FN | Foreign National |
| Validation | Data format and business-rule checks |
| Verification | Confirmation against an authorized source |

Example: 300 regular seats and 30 additional seats do not automatically permit 305 regular admissions. Category-specific rules must be checked. Cross-institution overlaps should be flagged for review, not automatically treated as fraud. Actual policy rules require confirmation.

## 3. Stakeholders and proposed permissions
- AICTE admin: monitor institutions, approvals and anomalies.
- Institution admin: manage authorized records belonging to their institution.
- Student: view own records and request corrections.
- Verifier: access permitted information for an authorized purpose.

RBAC role check karta hai; tenant isolation resource ownership check karta hai. Use institutionId from trusted authenticated context, not arbitrary client input.

## 4. Requirements
Functional: authentication, institution management, student uploads, validation, identity verification, dashboards, correction requests, consent-aware verification, reporting and verifiable records.

Non-functional: security, privacy, scalability, performance, reliability, availability, maintainability, usability, interoperability and auditability.

Proposed targets (not measured): lookup p95 under 300 ms, dashboard p95 under 2 seconds. Indexes, pagination and bulk operations will support performance. Atomic capacity updates and transactions are proposed to prevent concurrent over-admission. Actual targets need load testing.

## 5. High-level design — pending
Proposed React client -> Express REST API -> MongoDB. Detailed module boundaries and data flows will be finalized before business logic implementation.

## 6. Low-level design — pending
Separate student identity from enrolment records. Detailed schemas, indexes, capacity rules and API contracts are not finalized.

## 7. Project setup and strategy
- Environment verification and repository creation reported complete.
- Repository cloned; main branch initially synchronized with origin.
- React/Vite and Node/Express scaffolding created.
- Backend folders: config, models, controllers, routes, middleware, services, validators, utils, jobs, constants and tests.
- app.js will configure Express; server.js will manage startup and database connection.
- Root gitignore updated; dependency directories, environment secrets and sample upload path verified ignored.
- Proposed workflow: feature branches -> develop -> main; test before merging.
- Conventional commits: feat, fix, docs, chore, refactor, test.

Git empty folders track nahi karta. Add placeholders where necessary. Commit package.json and package-lock.json, not node_modules.

## Interview questions and answers
**Why is EduVerify needed?** Aggregate reporting does not provide sufficient individual-level visibility. The proposed platform enables secure student-level submissions, validation and authorized verification.

**Authentication vs authorization?** Authentication establishes identity; authorization determines permitted actions. We plan JWT authentication, bcrypt password hashing, RBAC and ownership checks.

**How do you isolate institutions?** Filter resource queries using the institution ID from trusted authenticated context and enforce ownership checks on reads and writes.

**Why can't students directly edit records?** It could compromise data integrity. Students request corrections, authorized staff review them, and approved changes are audited.

**Functional vs non-functional requirements?** Functional requirements define what the system does, such as bulk upload. Non-functional requirements define quality attributes, such as security and performance.

**How do you prevent a race condition in admission capacity?** Use conditional atomic capacity updates and transactions so concurrent accepted admissions cannot exceed configured capacity.

**Why separate app.js and server.js?** It separates Express configuration from startup and enables easier API testing.

**Why use a lockfile?** It records resolved dependency versions for reproducible installation.

## Limitations and next steps
Official APAAR integration access and production regulatory rules are unconfirmed. Use synthetic data and labeled mocks. Finish HLD and LLD, test runtime, review staged files for secrets, and commit the setup before starting authentication.
