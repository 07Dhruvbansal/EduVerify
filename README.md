# EduVerify

An APAAR-based student data management and verification platform prototype for AICTE-approved institutions, built using the MERN stack.

## Problem statement
Institutional reporting based primarily on aggregate enrolment statistics makes individual student records difficult to reconcile and verify. EduVerify proposes a secure platform for student-level submissions, admission capacity monitoring and authorized verification.

## Proposed features
- Role-based access and institution-level data isolation.
- Individual and bulk student enrolment submissions.
- APAAR format validation and authorized identity verification integration.
- Duplicate detection, admission capacity checks and anomaly review.
- Regulatory dashboards, correction requests and audit trails.
- Consent-aware verification and verifiable academic records.

## Technology stack
React, Vite, Node.js, Express, MongoDB and Mongoose. Git and GitHub for version control.

## Architecture
Proposed modular monolith with a React client and Express REST API backed by MongoDB.

## Repository structure
```text
EduVerify/
  client/    React frontend
  server/    Express backend
  docs/      Phase-wise documentation
```

## Development roadmap
| Phase | Scope |
|---|---|
| 1 | Requirements, design and setup |
| 2 | Authentication and authorization |
| 3 | Institution and admission capacity management |
| 4 | Student records and bulk uploads |
| 5 | Validation engine |
| 6 | APAAR verification adapter |
| 7 | Dashboards and analytics |
| 8 | Consent and verifiable records |
| 9 | Security hardening and reporting |
| 10 | Testing and deployment |

## Current status
Initial frontend and backend scaffolding created locally. Business logic, database connectivity, HLD, LLD and runtime verification are pending.

## Local setup
Install Node.js and Git. From the repository root:
```sh
cd client
npm ci
npm run dev
```
In a separate terminal, install backend dependencies with `cd server` and `npm ci`. Backend startup instructions will be added after server implementation.

## Privacy and integration disclaimer
This is an independent educational prototype, not an official AICTE or APAAR service. Official API access has not been confirmed. Development will use synthetic records and clearly labeled mock verification until authorized integration is available. Never commit real student data, credentials or private keys.
