# ElderCare – Medication Management System for Old-Age Homes

A full-stack college micro-project: **Java Spring Boot** (backend), **React + JavaScript** (frontend) and **MySQL** (database).

ElderCare helps an old-age home cut down on medication errors and missed doses. It gives caregivers a daily checklist, sounds an alarm when a medicine is due, records every dose given, skipped or missed, and puts the doctor's number, allergies and family contacts on one emergency screen.

> **This is a college demonstration project, not a certified clinical system.** It does not diagnose or treat anyone and it does not replace emergency medical services. All sample residents, staff, phone numbers and medicines are **fictional**.

---

## 1. Technologies used

| Layer | Technology |
|---|---|
| Frontend | HTML5, CSS3, JavaScript, React 18 + Vite, React Router, Axios, Chart.js (react-chartjs-2), jsPDF (PDF export), lucide-react icons |
| Backend | Java 17+, Spring Boot 3.3, Spring Web, Spring Data JPA, Hibernate, Spring Security, JWT (jjwt 0.12), Bean Validation, Spring Scheduler, Maven |
| Database | MySQL 8 |
| Alerts | Spring `@Scheduled` jobs, Browser Notifications API, Web Audio API (alarm sound), in-app notifications |
| Tools | Postman (collection included), Git/GitHub |

---

## 2. Project structure

```
ELDERCARE/
├── README.md
├── .env.example                  ← copy to .env and edit (DB password, JWT secret)
├── .gitignore
├── database/
│   ├── schema.sql                ← all 16 tables with primary and foreign keys
│   └── sample-data.sql           ← fictional demo data (dates relative to today)
├── postman/
│   └── ElderCare.postman_collection.json
├── backend/                      ← Spring Boot (Java)
│   ├── pom.xml
│   └── src/
│       ├── main/java/com/eldercare/
│       │   ├── EldercareApplication.java     ← main class, @EnableScheduling
│       │   ├── model/          ← 16 @Entity classes + 9 enums (tables)
│       │   ├── repository/     ← Spring Data JPA interfaces
│       │   ├── service/        ← business logic (rules live here)
│       │   ├── controller/     ← REST API (@RestController)
│       │   ├── dto/            ← request/response records
│       │   ├── security/       ← JWT util, JWT filter, Spring Security config
│       │   ├── scheduler/      ← medication reminder jobs
│       │   ├── config/         ← DataSeeder (loads demo data)
│       │   └── exception/      ← ApiException + global error handler
│       ├── main/resources/
│       │   ├── application.properties
│       │   └── db/sample-data.sql
│       └── test/java/…/ScheduleServiceTest.java
└── frontend/                     ← React (JavaScript)
    ├── package.json, vite.config.js, index.html
    ├── public/favicon.svg
    └── src/
        ├── main.jsx, App.jsx    ← routes + role protection
        ├── context/             ← AuthContext (login), ReminderContext (alarms)
        ├── services/            ← api.js (Axios + JWT), format.js, exporters.js, useFetch.js
        ├── components/          ← Layout, AlarmPopup, dose dialogs, forms, charts, UI kit
        ├── pages/               ← 21 pages (list below)
        ├── assets/
        └── styles/app.css
```

---

## 3. How to run the website

### 3.1 Install these first
- **JDK 17 or newer** (`java -version`)
- **Maven 3.9+** (`mvn -v`), or use the Maven built into your IDE
- **MySQL 8** running on port 3306 (MySQL Workbench is handy)
- **Node.js 18+** (`node -v`)

### 3.2 Configure
1. Copy `.env.example` to `.env` in the `ELDERCARE` folder.
2. Set `DB_USERNAME` and `DB_PASSWORD` to your MySQL login.
3. Set `JWT_SECRET` to a long random string (at least 64 characters).

You do not need to create the database yourself: the JDBC URL has `createDatabaseIfNotExist=true`. Hibernate creates the tables, and **on the first start the app loads the demo data automatically**, including a week of medication history so the charts aren't empty.

*(Optional, manual way: run `database/schema.sql` and then `database/sample-data.sql` in MySQL Workbench before starting the backend. The app notices that users already exist and only builds the medication history.)*

### 3.3 Start the backend (terminal 1)
```bash
cd ELDERCARE/backend
mvn spring-boot:run
```
Wait for `Started EldercareApplication`. Check it at http://localhost:8080/api/health, which should return `{"status":"UP"}`.

### 3.4 Start the frontend (terminal 2)
```bash
cd ELDERCARE/frontend
npm install
npm run dev
```
Open **http://localhost:5173**. Vite forwards every `/api` call to port 8080, so CORS doesn't get in the way during development.

### 3.5 Demo login accounts (fictional)

| Role | Username | Password | Lands on |
|---|---|---|---|
| Administrator | `admin` | `Admin@123` | Admin Dashboard |
| Caregiver | `caregiver1` (also `caregiver2`, `caregiver3`) | `Care@123` | Caregiver Dashboard |
| On-board doctor | `doctor1` (also `doctor2`) | `Doctor@123` | Doctor Dashboard |
| Management staff | `manager` | `Manage@123` | Management Dashboard |

On the login page, clicking a demo row fills in its username and password.

**Tip for the demo:** log in as `caregiver1`, then click **Enable alerts** so the browser allows desktop notifications. Doses due in the next 15 minutes trigger the **MEDICATION TIME!** alarm.

### 3.6 Common problems
| Message | Fix |
|---|---|
| `Access denied for user 'root'@'localhost'` | Wrong `DB_PASSWORD` in `.env` |
| `Communications link failure` | MySQL is not running, or it uses a different port (`DB_PORT`) |
| `JWT_SECRET must be at least 64 characters long` | Make the secret in `.env` longer |
| `Port 8080 was already in use` | Stop the other program, or set `SERVER_PORT=8081` in `.env` and change the proxy in `vite.config.js` |
| Frontend says *Cannot reach the server* | The backend is not running; start it first |
| Want fresh demo data | `DROP DATABASE eldercare_db;` in MySQL, then restart the backend |

---

## 4. User roles and what they can do

| Feature | Admin | Caregiver | Doctor | Management |
|---|:-:|:-:|:-:|:-:|
| Dashboard | ✔ | ✔ (own) | ✔ (own) | ✔ read-only |
| Residents – view | all | assigned | assigned | all |
| Residents – add/edit/delete | ✔ | | | |
| Medical history | ✔ | assigned | assigned | ✘ (restricted) |
| Medicines & prescriptions – create/change | ✔ | | ✔ (own residents) | |
| Daily checklist – mark given / skip / snooze | ✔ | ✔ | | |
| Medication alarms (pop-up + sound) | | ✔ | | |
| Report emergency | ✔ | ✔ | ✔ | |
| Update emergency status | ✔ | | ✔ | |
| Consultation notes | | | ✔ | |
| Doctor availability | ✔ (any) | | ✔ (own) | |
| Caregiver management | ✔ | | | view |
| Inventory | ✔ edit | view | | view |
| Reports (CSV/PDF/print) | ✔ | | ✔ | ✔ |
| Settings, user accounts, audit log | ✔ | | | |

The rules are enforced **twice**: the React router hides pages the role can't use, and the **Spring backend checks again** with `@PreAuthorize` plus per-resident checks in `AccessService`. A caregiver who types another resident's URL gets **403 Forbidden**.

---

## 5. Frontend pages

Login · Forgot password · Admin Dashboard · Management Dashboard · Caregiver Dashboard · Doctor Dashboard · Resident Management · Resident Profile · Medicine Management · **My Daily Medication Checklist** · Medication Schedule · Medication Tracking · On-Board Doctors · **Emergency Support** · Caregiver Management · Medical History · Medicine Inventory · Reports & Analytics · Notifications · User Profile · Settings.

---

## 6. Database tables (MySQL)

All tables have an `id BIGINT AUTO_INCREMENT` primary key. Arrows show foreign keys.

| # | Table | Purpose / key columns |
|---|---|---|
| 1 | `users` | login accounts: username (unique), BCrypt `password`, `role_id → roles` |
| 2 | `roles` | ADMIN, CAREGIVER, DOCTOR, MANAGEMENT |
| 3 | `residents` | personal + medical details, `doctor_id → doctors`, `caregiver_id → caregivers` |
| 4 | `caregivers` | `user_id → users` (unique), shift, employment status |
| 5 | `doctors` | `user_id → users`, phones, availability, working hours |
| 6 | `medicines` | medicine catalogue (name unique) |
| 7 | `prescriptions` | `resident_id`, `medicine_id`, dosage, frequency, `schedule_times` ("08:00,20:00"), dates, food instruction, `prescribed_by_id → doctors`, status |
| 8 | `medication_schedules` | one row per dose: `prescription_id`, `resident_id`, `scheduled_at`, time slot, status, `snoozed_until`, reminder flags, `version` (optimistic lock). **Unique (prescription_id, scheduled_at)** |
| 9 | `medication_administrations` | what happened to a dose: **`schedule_id` UNIQUE** (no duplicates), `caregiver_id → users`, scheduled/actual time, status, remarks, skip reason |
| 10 | `medicine_inventory` | `medicine_id`, batch, quantity, minimum level, expiry, supplier |
| 11 | `notifications` | `recipient_id → users`, type, title, message, read flag |
| 12 | `emergency_contacts` | `resident_id`, name, relationship, phones, primary flag |
| 13 | `emergency_reports` | `resident_id`, `reported_by_id`, type, description, status, `handled_by_id`, resolution notes |
| 14 | `doctor_consultations` | `resident_id`, `doctor_id`, date, reason, notes, follow-up |
| 15 | `audit_logs` | username, action, record type/id, details, time |
| 16 | `system_settings` | key/value settings (reminder minutes, emergency numbers) |

`database/schema.sql` and the Java `@Entity` classes were generated from **one specification**, so their column names always match.

---

## 7. REST API endpoints

Base URL: `http://localhost:8080/api`. Every endpoint except login, forgot-password and health needs the header `Authorization: Bearer <token>`.

**Auth & profile**
| Method | Path | Who |
|---|---|---|
| POST | `/auth/login` | public: returns `{token, user}` |
| POST | `/auth/forgot-password` | public: notifies admins |
| POST | `/auth/logout` · GET `/auth/me` | logged-in |
| PUT | `/users/me` · `/users/me/password` | logged-in |
| GET/POST | `/users` · PUT `/users/{id}/active` · PUT `/users/{id}/reset-password` · GET `/audit-logs` | admin |

**Residents & contacts**
| Method | Path | Who |
|---|---|---|
| GET | `/residents`, `/residents/{id}` | all (filtered by assignment) |
| POST / PUT / DELETE | `/residents`, `/residents/{id}` | admin (delete = mark inactive, history kept) |
| GET | `/residents/{id}/history` | admin, doctor, caregiver |
| GET / POST | `/residents/{id}/contacts` | view all / add admin |
| PUT / DELETE | `/emergency-contacts/{id}` | admin |

**Staff**
| Method | Path | Who |
|---|---|---|
| GET / POST / PUT / DELETE | `/caregivers`, `/caregivers/{id}` | admin (view: management) |
| GET / PUT | `/caregivers/{id}/residents` (assign) | admin |
| GET | `/caregivers/{id}/activity` | admin, management |
| GET | `/doctors`, `/doctors/{id}` | all |
| POST / PUT / DELETE | `/doctors`, `/doctors/{id}` | admin |
| PUT | `/doctors/{id}/availability` | admin, doctor (own) |
| GET / PUT | `/doctors/me` | doctor |

**Medicines & prescriptions**
| Method | Path | Who |
|---|---|---|
| GET | `/medicines` | all |
| POST / PUT / DELETE | `/medicines`, `/medicines/{id}` | admin |
| GET | `/medicines/{id}/history` | admin, doctor, management |
| GET | `/prescriptions?residentId=` | all (filtered) |
| POST / PUT | `/prescriptions`, `/prescriptions/{id}` | admin, doctor |
| PUT | `/prescriptions/{id}/discontinue` | admin, doctor |
| DELETE | `/prescriptions/{id}` | admin (only if no dose was ever recorded) |

**Checklist, reminders, tracking**
| Method | Path | Who |
|---|---|---|
| GET | `/checklist?date=` (same as `/schedules?date=`) | all (filtered) |
| POST | `/schedules/generate?date=` | admin |
| POST | `/checklist/{scheduleId}/give` `{remarks}` | caregiver, admin |
| POST | `/checklist/{scheduleId}/skip` `{reason, remarks}` | caregiver, admin |
| POST | `/checklist/{scheduleId}/snooze` `{minutes}` | caregiver, admin |
| GET | `/reminders/active` | logged-in |
| GET | `/administrations?from=&to=&residentId=` | all (filtered) |

**Emergency, consultations**
| Method | Path | Who |
|---|---|---|
| GET | `/emergency-info/{residentId}` | all (filtered) |
| GET | `/emergencies?openOnly=` | all (filtered) |
| POST | `/emergencies` `{residentId, emergencyType, description}` | caregiver, admin, doctor |
| PUT | `/emergencies/{id}/status` `{status, notes}` | admin, doctor |
| GET | `/consultations?residentId=` | admin, doctor, caregiver |
| POST | `/consultations` | doctor |

**Inventory, dashboards, reports, notifications, settings**
| Method | Path | Who |
|---|---|---|
| GET | `/inventory`, `/inventory/alerts` | all |
| POST / PUT / DELETE | `/inventory`, `/inventory/{id}` | admin |
| GET | `/dashboard/admin` · `/dashboard/caregiver` · `/dashboard/doctor` | by role |
| GET | `/reports/medication?from&to&residentId&caregiverId&status` | admin, doctor, management |
| GET | `/reports/emergencies?from&to` · `/reports/inventory` | admin, management (+doctor for emergencies) |
| GET | `/notifications`, `/notifications/unread-count`, `/notifications/since?after=` | logged-in |
| PUT | `/notifications/{id}/read`, `/notifications/read-all` | logged-in |
| GET / PUT | `/settings` | read: all, change: admin |

To try these in **Postman**, import `postman/ElderCare.postman_collection.json`. Run a *Login* request first: it saves the token for all the other requests.

---

## 8. How the medication alarm works

```
Admin/doctor saves prescription ──► ScheduleService creates one row per dose
   "08:00,20:00", start/end dates      in medication_schedules (today + tomorrow)
                                        and again every night at 00:01
                    │
                    ▼
MedicationReminderScheduler  (@Scheduled every 60 s)  →  ReminderService.checkReminders()
   15 min before  → UPCOMING notification to the resident's caregiver
   at the time    → MEDICATION_DUE notification
   30 min late    → OVERDUE alert to caregiver + administrators
   120 min late   → status MISSED, a MISSED record is saved, admins are alerted
   (all minutes can be changed in Settings; each reminder is sent only once)
                    │
                    ▼
Browser (ReminderContext.jsx) polls /api/reminders/active and /api/notifications every 30 s
   → shows the "MEDICATION TIME!" pop-up (View checklist / Mark as given / Snooze / View resident)
   → plays an alarm sound (Web Audio API; the speaker icon turns it off)
   → shows a desktop notification (Browser Notifications API, after "Enable alerts")
```

**Safety rules in the code (`ScheduleService.java`):**
- A dose is saved as GIVEN only after the caregiver ticks *"I have given this medicine…"* and presses **Confirm**. Clicking the checkbox in the list just opens the dialog.
- **Duplicate protection on three levels:** status must be PENDING, the `@Version` optimistic lock, and the UNIQUE `schedule_id` on administrations. A second confirmation returns **409 Conflict**.
- A dose can be confirmed at most 60 minutes before its time.
- **Skip** needs a reason. Administrators and the doctor are notified.
- **Snooze** sets `snoozed_until` only. The scheduled time and status don't change, and the dose is never marked as given.
- The prescribed dosage is copied into the record exactly and is never changed automatically.
- Editing a prescription rebuilds only *future pending* doses. Past records are never touched.

**Limitations (honest):** the pop-up, sound and desktop notification work **while ElderCare is open in a browser tab**, including a background tab once notifications are allowed. If the browser is completely closed, nothing can ring. The reminders are still created in MySQL by the backend scheduler and show up as soon as the site is opened again. Real push alarms with the browser closed would need a separately configured push service (service worker + Web Push), which this project does not include.

---

## 9. Emergency support module

- **Emergency Support page:** pick a resident to see, on one screen, their **known allergies**, medical conditions, blood group, **current medication list**, the assigned doctor with a large **CALL DOCTOR** button (a `tel:` link to the registered number), the doctor's emergency line, other on-duty doctors, and family contacts with **EMERGENCY CONTACT** call buttons.
- **REPORT EMERGENCY** (also on every resident profile and in the top bar): the caregiver picks the emergency type and writes a short description. The **server records the date and time** and **notifies the resident's doctor, all administrators and management**. The alert shows at the top of the dashboards.
- **Status flow:** Reported → Acknowledged → Under review → Resolved (resolving needs notes). Only doctors and administrators can change it, and the reporter is notified.
- **Emergency history log** on the page, plus the *Emergency incident report* in Reports.
- A **visible disclaimer** on the emergency page, in the report dialog and on the doctors page says the system is not a replacement for emergency services. It has buttons to call **112** (emergency) and **108** (ambulance); both numbers can be changed in Settings.
- The system never gives a diagnosis or treatment advice; it only records and notifies people.

---

## 10. Important Java / Spring concepts used (for the viva)

| Concept | Where to show it |
|---|---|
| **Layered architecture** Controller → Service → Repository → Entity | `controller/`, `service/`, `repository/`, `model/` |
| **Dependency injection** (constructor injection) | every service constructor |
| **JPA entities & relationships** `@Entity`, `@ManyToOne`, `@OneToOne`, `@JoinColumn`, `@Enumerated` | `model/Prescription.java` |
| **Spring Data JPA derived queries** (method name becomes SQL) | `MedicationScheduleRepository.findByStatusAndScheduledAtBetween…` |
| **Transactions** `@Transactional` (all-or-nothing saves) | `ScheduleService.give()` |
| **Optimistic locking** `@Version` | `MedicationSchedule.version` |
| **Spring Security + JWT**: stateless login, filter, roles | `security/JwtUtil`, `JwtAuthFilter`, `SecurityConfig` |
| **BCrypt password hashing** | `SecurityConfig.passwordEncoder()`, `AuthService.login()` |
| **Method-level authorization** `@PreAuthorize("hasRole('ADMIN')")` | controllers |
| **Bean Validation** `@NotBlank`, `@Pattern`, `@Valid` | `dto/Requests.java` |
| **Global exception handling** `@RestControllerAdvice` | `exception/GlobalExceptionHandler` |
| **Scheduling** `@EnableScheduling`, `@Scheduled(cron / fixedDelay)` | `scheduler/MedicationReminderScheduler` |
| **Java records, enums, streams, lambdas, `Optional`, `java.time`** | `DoseDto`, `DoseStatus`, `ReportService` |
| **CommandLineRunner** (code at start-up) | `config/DataSeeder` |
| **Externalized configuration** (`${DB_PASSWORD}`, `.env`) | `application.properties` |
| **Audit logging** | `service/AuditService` |
| **Unit testing with JUnit 5** | `src/test/.../ScheduleServiceTest.java` (`mvn test`) |

On the frontend: React components, hooks (`useState`, `useEffect`, a custom `useFetch`), Context API (`AuthContext`, `ReminderContext`), React Router with protected routes, Axios interceptors (adding the JWT and handling 401), Chart.js charts, CSV/PDF export, and the Notifications and Web Audio APIs.

---

## 11. Testing

### 11.1 What was tested while building this project
The project was built in a cloud workspace where **Maven Central and a MySQL server were not available**, so the Spring Boot app itself could not be started there. Here is what was checked instead:

| Check | Result |
|---|---|
| All 78 backend Java files compiled with `javac` against stand-in versions of the Spring/JPA/JWT APIs (checks our own code: types, getters, imports, method calls) | ✅ compiles with no errors |
| Schedule rules run directly: time parsing "20:00, 8:00,13:30,08:00" → `[08:00, 13:30, 20:00]`, invalid "25:00" rejected, 20:00 → NIGHT, 13:00 → AFTERNOON | ✅ |
| `schema.sql` (18 statements) and `sample-data.sql` (15 statements) parsed as MySQL | ✅ |
| React frontend production build (`vite build`, 2,731 modules) | ✅ no errors |
| Every page opened in headless Chrome against a mock API with the same JSON shape (admin, caregiver, doctor, management; desktop and mobile) | ✅ no JavaScript errors |
| Caregiver flow in the browser: alarm pop-up → checklist → *Mark as given* → confirm box required → status changes to GIVEN | ✅ |

### 11.2 Please run these checks on your own computer
After `mvn spring-boot:run` and `npm run dev`:

1. `mvn test` → 3 tests pass.
2. Log in with each demo account → each lands on its own dashboard. A wrong password shows "Invalid username or password".
3. As **admin**: add a resident, edit, search, delete (confirmation) → check the `residents` table in MySQL Workbench.
4. As **admin**: Medicines → *Assign medicine to resident* with a time 10–15 minutes from now → Medication Schedule shows the new dose.
5. As **caregiver1** (that resident must be assigned to Priya Sharma): wait for the **MEDICATION TIME!** pop-up and sound → *Snooze* (pop-up disappears, dose still Pending) → *Mark as given* → tick → Confirm → status GIVEN with name and time. Check `medication_administrations` in MySQL.
6. Try *Mark as given* on the same dose again (Postman request 5.4) → **409 Conflict**.
7. Skip a dose without a reason → the button stays disabled; via Postman → **400**.
8. Leave a dose unconfirmed → after 30 min an OVERDUE alert appears, after 120 min it becomes MISSED (lower the minutes in Settings to test faster).
9. Resident profile → **REPORT EMERGENCY** → admin and doctor see it on their dashboards and notifications → doctor sets *Acknowledged* → *Resolved*.
10. **CALL DOCTOR** opens the phone/dialer app (on a laptop, the OS asks which app to use).
11. Reports → Weekly → CSV, PDF and Print.
12. Role checks: log in as caregiver, open `http://localhost:5173/settings` → redirected. Postman *No token* → **401**; caregiver calling `/dashboard/admin` → **403**.
13. Restart the backend → all data is still there (MySQL persistence).

If any step fails, copy the error from the backend terminal (or the browser console, F12) and fix it before your demo.

---

## 12. Security notes
- Passwords are stored only as **BCrypt hashes** and the API never returns them (`@JsonProperty(WRITE_ONLY)`).
- JWT tokens expire after 8 hours (`JWT_EXPIRATION_MINUTES`) and live in `sessionStorage`, so closing the tab logs you out. All application data lives in MySQL, not in the browser.
- Secrets come from environment variables / `.env`, which is git-ignored.
- Every change (login, dose given/skipped/missed, prescription, emergency, settings) is written to `audit_logs` (Settings → Audit log).
- Inputs are validated on the server (`@Valid`), not only in the browser.
- Medical history is not available to management staff, and caregivers and doctors see only their assigned residents.

## 13. Git & GitHub
```bash
cd ELDERCARE
git init
git add .
git commit -m "ElderCare medication management system"
git branch -M main
git remote add origin https://github.com/<your-username>/eldercare.git
git push -u origin main
```
`.gitignore` already leaves out `.env`, `node_modules`, `target` and `dist`.
