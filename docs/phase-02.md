
# Phase 02 — Authentication, Authorization & RBAC

## 1. Overview

Project: EduVerify — AICTE APAAR Student Verification Platform

Phase: 02

Status: Development Implementation and Testing Completed

Completion Date: 28 December 2026

Branch: feature/auth-rbac

## 2. Objectives

- Establish a secure backend foundation.
- Configure MongoDB Atlas connectivity.
- Implement user authentication.
- Implement JWT-based session authentication.
- Establish role-based access control.
- Establish institution-level access boundaries.
- Implement automated security and regression tests.

## 3. Technology Stack

| Technology | Purpose |
|---|---|
| Node.js | Backend runtime |
| Express.js | REST API framework |
| MongoDB Atlas | Cloud database |
| Mongoose | Database modeling |
| bcryptjs | Password hashing |
| jsonwebtoken | JWT generation and verification |
| Zod | Input validation |
| cookie-parser | Cookie processing |
| express-rate-limit | Request rate limiting |
| dotenv | Environment configuration |
| Supertest | API integration testing |
| Node.js Test Runner | Automated testing |

## 4. Database Architecture

EduVerify uses separate development and testing databases.

### Development Database

- Database: eduverify
- Dedicated application database user.
- Restricted database permissions.
- Environment variables stored in .env.

### Testing Database

- Database: eduverify_test
- Dedicated testing database user.
- Restricted readWrite permissions.
- Environment variables stored in .env.test.
- Database safety guards prevent accidental connections
  to the development database.

Environment files containing credentials are excluded
from version control.

## 5. User Model

The User model contains the following fields:

| Field | Purpose |
|---|---|
| name | User's full name |
| email | Unique login identifier |
| password | Hashed password |
| role | Authorization role |
| institutionId | Institution assignment |
| isActive | Account activation status |
| lastLogin | Last successful login |
| createdAt | Account creation timestamp |
| updatedAt | Last modification timestamp |

### Security Features

- Unique and normalized email addresses.
- Password hashing using bcrypt with 12 salt rounds.
- Maximum password length of 72 UTF-8 bytes.
- Password excluded from default database queries.
- Automatic password hashing before saving.
- Password comparison method.
- Institution assignment required for institution admins.

## 6. Authentication APIs

| Method | Endpoint | Purpose |
|---|---|---|
| POST | /api/auth/register | Student registration |
| POST | /api/auth/login | User authentication |
| GET | /api/auth/me | Authenticated user profile |
| POST | /api/auth/logout | Clear authentication cookie |

### Registration

- Validate request using Zod.
- Normalize email and name.
- Reject duplicate email addresses.
- Reject unauthorized role and institution fields.
- Hash passwords before storage.
- Assign STUDENT role.
- Create inactive accounts pending verification.
- Apply registration rate limiting.

### Login

- Validate login credentials.
- Verify hashed password.
- Reject inactive accounts.
- Generate signed JWT.
- Update lastLogin timestamp.
- Store JWT in an HttpOnly cookie.
- Apply login rate limiting.

### Profile

- Verify authentication cookie.
- Validate JWT signature and expiration.
- Retrieve current user information.
- Reject deleted or inactive accounts.
- Exclude sensitive authentication information.

### Logout

- Clear the authentication cookie.
- Support repeated logout requests.
- Reject subsequent protected requests without a token.

Logout does not revoke previously copied JWTs.

## 7. JWT Authentication

- Signing algorithm: HS256.
- Default token expiration: 1 hour.
- User identifier stored in the subject claim.
- Secret configured through environment variables.
- HttpOnly cookie enabled.
- SameSite policy set to Strict.
- Secure cookie flag configured for production.

The authentication middleware validates the token
and retrieves the latest user information from MongoDB.

## 8. Role-Based Access Control

The platform supports four roles.

| Role | Intended Responsibility |
|---|---|
| AICTE_ADMIN | Central regulatory administration |
| INSTITUTION_ADMIN | Institution-level administration |
| STUDENT | Access to authorized personal records |
| VERIFIER | Authorized academic record verification |

Authorization middleware checks whether the authenticated
user has an explicitly permitted role.

Business-level permissions will be implemented with
the corresponding modules in subsequent phases.

## 9. Institution-Level Access Isolation

Institution administrators must operate within their
assigned institution.

The institution middleware:

- Requires an authenticated user.
- Requires the INSTITUTION_ADMIN role.
- Validates institution assignment.
- Establishes trusted institution scope from req.user.
- Does not trust client-provided institution identifiers.

Future institution and student database operations must
explicitly filter records using the trusted institution scope.

Cross-institution access rejection has been tested
using dedicated middleware integration tests.

## 10. Authentication Request Flow

Client Request
    |
    v
Authentication Cookie
    |
    v
JWT Verification
    |
    v
User Retrieval
    |
    v
Account Status Validation
    |
    v
Role-Based Authorization
    |
    v
Institution Scope Validation (where required)
    |
    v
Authorized Controller

## 11. Automated Testing

An isolated testing environment was established using
MongoDB Atlas, Supertest and the Node.js test runner.

### Regression Results

| Module | Passed Checks |
|---|---:|
| Database isolation | 5 |
| Registration validation | 11 |
| Login validation | 14 |
| JWT security | 12 |
| Authentication middleware | 11 |
| RBAC middleware | 28 |
| Institution isolation | 14 |
| Authentication lifecycle | 18 |
| User model | 10 |
| Total | 123 |

### Final Regression Summary

- Functional and isolation checks: 123/123 passed.
- Node.js runner results: 95/95 passed.
- Failed tests: 0.
- Skipped tests: 0.
- Cancelled tests: 0.
- Success rate: 100%.
- Node.js suite execution time: 42.10 seconds.
- Separate database connection smoke test: Passed.

The Node.js runner counts the registration and login
validation scripts as individual file-level tests.
Database isolation checks execute separately.

## 12. Test Database Cleanup

After regression testing, MongoDB Atlas confirmed:

| Collection | Documents | Indexes |
|---|---:|---:|
| users | 0 | 2 |
| isolation_checks | 0 | 1 |

All test documents were removed while collections
and indexes remained intact.

Development database read access using the test
database credentials was rejected successfully.

## 13. Testing Commands

Run commands from the server directory.

    npm test

Executes automated test files sequentially.

    npm run test:db

Executes database connection and isolation checks.

    npm run test:all

Executes the complete regression suite.

## 14. Security Measures Implemented

- Password hashing.
- JWT signature verification.
- JWT expiration validation.
- HttpOnly authentication cookies.
- SameSite cookie protection.
- Request validation.
- Registration and login rate limiting.
- Unauthorized role injection prevention.
- Role-based access control.
- Trusted institution scope.
- Environment variable protection.
- Isolated test database.
- Targeted test document cleanup.

## 15. Known Limitations and Future Improvements

- Production authentication routes require hardening
  before being enabled.
- JWT revocation and session management remain pending.
- Additional CSRF protection requires evaluation.
- Cookie and configurable JWT expiration should be synchronized.
- Account-based login throttling requires evaluation.
- Login timing-based account enumeration requires mitigation.
- Centralized error handling requires implementation.
- Production security headers require configuration.
- Actual student-record isolation must be enforced
  in future database queries.
- Student identity verification remains pending.
- Production HTTPS and deployment testing remain pending.
- APAAR verification integration remains pending.

Passing the regression suite establishes a tested
development foundation, not complete production readiness.

## 16. Phase Completion Checklist

- [x] MongoDB Atlas integration
- [x] Environment configuration
- [x] User model implementation
- [x] Password hashing
- [x] JWT generation
- [x] Registration API
- [x] Login API
- [x] Authentication middleware
- [x] Protected profile API
- [x] Logout API
- [x] Role-based access control
- [x] Institution scope middleware
- [x] Isolated testing environment
- [x] Automated integration testing
- [x] Final regression testing
- [x] Test database cleanup verification
- [x] Phase documentation
- [ ] Final Git commit and push
- [ ] Feature branch integration

## 17. Next Phase

Phase 03 — Institution Management and Admission Capacity

Planned objectives:

- Institution data modeling.
- Institution registration and management.
- Institution administrator assignment.
- Academic program management.
- Approved intake management.
- Supernumerary seat management.
- Admission capacity validation.
- Institution-scoped database operations.

## 18. Conclusion

Phase 02 establishes the authentication and authorization
foundation of EduVerify.

The implemented components have successfully passed
123 functional and isolation checks.

The platform is prepared for the next development phase,
subject to final version-control integration and the
documented security limitations.
