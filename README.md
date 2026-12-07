# Fleet Management System

Інформаційна система управління автопарком підприємства. Курсова робота з дисципліни «Документування програмного забезпечення та шаблони проєктування», варіант 7.

Система веде облік автомобілів і водіїв, планує поїздки з перевіркою допуску, прогнозує технічне обслуговування, обліковує витрати, нагадує про строки документів і будує звіти щодо використання та утримання автопарку.

## Можливості

- **Автомобілі.** Реєстрація за типом (легковий, фургон, вантажівка, автобус) з автоматичним заповненням параметрів, життєвий цикл стану (доступний → у рейсі → на обслуговуванні → списаний), строки страховки й техогляду.
- **Водії.** Посвідчення та його категорії, стаж, медогляд, статус (працює, у відпустці, звільнений).
- **Поїздки.** Планування, початок і завершення з фіксацією пробігу. Перед призначенням перевіряється, чи вільне авто, чи водій працює, чи чинні посвідчення, категорія, медогляд, страховка й техогляд.
- **Технічне обслуговування.** Прогноз за політикою авто (за пробігом, за часом, комбінована), планування й облік ТО та ремонтів.
- **Витрати.** Пальне, ремонт, страхування, ТО та інше. Вартість завершеного ТО автоматично потрапляє у витрати.
- **Сповіщення.** Прострочене або близьке ТО, страховка, техогляд, посвідчення, медогляд. Планувальник сервера перевіряє строки періодично.
- **Звіти** з графіками й експортом у CSV: завантаженість автомобілів, витрати на утримання, аналітика використання за період.
- **Ролі.**
  - Адміністратор: усе, плюс користувачі й налаштування.
  - Диспетчер: автопарк, поїздки, ТО, витрати, звіти.
  - Водій: власні поїздки, чеки за пальне, сповіщення.

## Технології

| Шар | Стек |
|---|---|
| Backend | Node.js 20+, NestJS 10, TypeScript, Mongoose 8, Passport JWT, class-validator, @nestjs/event-emitter, Swagger |
| База даних | MongoDB 7 |
| Frontend | React 18, TypeScript, Vite 5, React Router 6, власні SVG-графіки |
| Тести | Jest, ts-jest |

## Структура репозиторію

```
backend/                 REST API (NestJS)
  src/
    config/              AppConfig (Singleton)
    common/              ролі, guards, помилки, фільтр, доменні події
    auth/  users/        JWT-автентифікація, облікові записи
    vehicles/            авто, factory/ (Factory Method), state/ (State)
    drivers/             водії
    trips/               поїздки, validation/ (Chain of Responsibility)
    maintenance/         ТО, policies/ (Strategy), listeners/ (Observer)
    expenses/            витрати, listeners/ (Observer)
    notifications/       сповіщення, слухачі подій, сканер строків
    reports/             builder/ (Builder), core/ + impl/ (Template Method)
    dashboard/           DashboardFacade (Facade)
    settings/            налаштування, що змінюються під час роботи
    seed/                наповнення демонстраційними даними
frontend/                веб-інтерфейс (React + Vite)
docs/                    UML-діаграми (PNG) і їхні вихідні файли (Mermaid)
docker-compose.yml       MongoDB для локального запуску
```

## Шаблони проєктування

Кольори відповідають [діаграмі класів](docs/class-diagram.png).

| Шаблон | Де в коді | Що робить |
|---|---|---|
| **Singleton** | [config/app-config.ts](backend/src/config/app-config.ts) | `AppConfig.getInstance()` повертає єдиний екземпляр конфігурації: параметри з `.env` та налаштування, які адміністратор змінює під час роботи. |
| **Factory Method** | [vehicles/factory/](backend/src/vehicles/factory) | Абстрактний `VehicleCreator.createProfile()` реалізують `CarCreator`, `VanCreator`, `TruckCreator`, `BusCreator`. Кожен підставляє категорію посвідчення, норму пального та інтервали ТО свого типу. `VehicleFactory` обирає творця за типом. |
| **State** | [vehicles/state/](backend/src/vehicles/state) | `AvailableState`, `InUseState`, `MaintenanceState`, `DecommissionedState` визначають, які дії дозволені авто. `VehicleStateMachine` делегує переходи поточному стану, а недопустимий перехід дає помилку 409. |
| **Chain of Responsibility** | [trips/validation/](backend/src/trips/validation) | Ланцюжок `AssignmentHandler`: авто доступне → водій працює → посвідчення чинне → категорія підходить → медогляд → страховка → техогляд. `TripAssignmentValidator` будує ланцюжок і повертає результат кожної перевірки, щоб показати його в UI. |
| **Strategy** | [maintenance/policies/](backend/src/maintenance/policies) | `MaintenancePolicy` з реалізаціями `MileageBasedPolicy`, `TimeBasedPolicy`, `CombinedPolicy` прогнозує наступне ТО. `MaintenancePolicyResolver` обирає стратегію за полем авто `maintenancePolicy`. |
| **Observer** | [common/events/domain-events.ts](backend/src/common/events/domain-events.ts), `*/listeners/` | Сервіси публікують доменні події (`trip.completed`, `maintenance.completed`, `maintenance.due`, `document.expiring`) через `EventEmitter2`. Слухачі на них реагують: перевіряють потребу в ТО, створюють витрату на ТО, надсилають сповіщення. |
| **Template Method** | [reports/core/fleet-report.ts](backend/src/reports/core/fleet-report.ts), [reports/impl/](backend/src/reports/impl) | `FleetReport.generate()` задає кроки collect → compute → summarize/charts → format. Три звіти перевизначають лише свої кроки. |
| **Builder** | [reports/builder/report-query.builder.ts](backend/src/reports/builder/report-query.builder.ts) | `ReportQueryBuilder` поступово збирає параметри звіту (період, авто, водій, категорії, групування) і в `build()` повертає незмінний `ReportQuery`. Групування за днями, тижнями чи місяцями обирається автоматично за довжиною періоду. |
| **Facade** | [dashboard/dashboard.facade.ts](backend/src/dashboard/dashboard.facade.ts) | `DashboardFacade.overview()` за один виклик збирає дашборд з шести сервісів: авто, водії, поїздки, ТО, звіти, сповіщення. Для водія повертає окремий вид. |

## Діаграми

- [Діаграма варіантів використання](docs/use-case.png): вихідний файл [docs/diagrams/use-case.mmd](docs/diagrams/use-case.mmd).
- [Діаграма класів із шаблонами](docs/class-diagram.png): вихідний файл [docs/diagrams/class-diagram.mmd](docs/diagrams/class-diagram.mmd).

Вихідні файли написані на Mermaid, і GitHub показує їх прямо в браузері. PNG можна перегенерувати, наприклад, командою `npx @mermaid-js/mermaid-cli -i docs/diagrams/class-diagram.mmd -o docs/class-diagram.png`.

## Запуск

Потрібні Node.js 20+ і MongoDB. Найпростіше підняти MongoDB через Docker.

```bash
# 1. MongoDB
docker compose up -d

# 2. Backend (http://localhost:3000/api, Swagger — http://localhost:3000/api/docs)
cd backend
npm install
cp .env.example .env
npm run seed          # демонстраційні дані: 10 авто, 8 водіїв, півроку поїздок і витрат
npm run start:dev

# 3. Frontend (http://localhost:5173), в окремому терміналі
cd frontend
npm install
npm run dev
```

Vite проксює `/api` на `http://localhost:3000`. Інший адрес бекенду задається змінною `VITE_API_TARGET`.

Якщо MongoDB уже встановлена локально, Docker не потрібен: достатньо вказати `MONGO_URI` у `backend/.env`.

### Змінні оточення (`backend/.env`)

| Змінна | Призначення | За замовчуванням |
|---|---|---|
| `PORT` | порт API | `3000` |
| `MONGO_URI` | рядок підключення до MongoDB | `mongodb://localhost:27017/fleet` |
| `JWT_SECRET`, `JWT_EXPIRES_IN` | підпис і час життя токена | `dev-secret` / `8h` |
| `EXPIRY_WARNING_DAYS` | за скільки днів попереджати про строки документів | `30` |
| `NOTIFICATION_SCAN_MINUTES` | як часто перевіряти строки | `60` |
| `MAINTENANCE_SOON_KM`, `MAINTENANCE_SOON_DAYS` | межа «скоро ТО» | `1000` / `14` |
| `COMPANY_NAME` | назва підприємства | `ТОВ «Автопарк»` |

Частину з них адміністратор може змінити в інтерфейсі («Налаштування»). Нові значення застосовуються без перезапуску.

### Тестові облікові записи

Записи створює `npm run seed`. На сторінці входу є кнопки швидкого входу.

| Роль | Email | Пароль |
|---|---|---|
| Адміністратор | admin@fleet.ua | admin123 |
| Диспетчер | manager@fleet.ua | manager123 |
| Водій | driver@fleet.ua | driver123 |

## Тести

```bash
cd backend
npm test
```

Юніт-тести покривають:
- **State:** допустимі й заборонені переходи стану авто;
- **Chain of Responsibility:** кожне правило допуску, порядок перевірок і зупинку на першій помилці;
- **Strategy:** прогноз ТО для кожної політики;
- **Factory Method:** профілі кожного типу авто;
- **Builder:** групування за періодом і незмінність запиту.

## REST API

Повний опис з моделями є в Swagger: `/api/docs`. Основні ресурси:

| Ресурс | Ендпоінти |
|---|---|
| Автентифікація | `POST /auth/login`, `GET /auth/me` |
| Автомобілі | `GET/POST /vehicles`, `GET /vehicles/types`, `GET/PATCH/DELETE /vehicles/:id`, `PATCH /vehicles/:id/status` |
| Водії | `GET/POST /drivers`, `GET /drivers/me`, `GET/PATCH/DELETE /drivers/:id` |
| Поїздки | `GET/POST /trips`, `POST /trips/check`, `POST /trips/:id/start`, `/complete`, `/cancel` |
| ТО | `GET /maintenance/forecast`, `GET /maintenance/policies`, `POST /maintenance/plan/:vehicleId`, `GET/POST /maintenance`, `POST /maintenance/:id/start`, `/complete`, `/cancel` |
| Витрати | `GET/POST /expenses`, `GET /expenses/summary`, `GET /expenses/categories`, `PATCH/DELETE /expenses/:id` |
| Сповіщення | `GET /notifications`, `GET /notifications/unread-count`, `PATCH /notifications/:id/read`, `POST /notifications/read-all`, `POST /notifications/scan` |
| Звіти | `GET /reports`, `GET /reports/:key`, `GET /reports/:key/csv` (`utilization`, `costs`, `usage`) |
| Дашборд | `GET /dashboard` |
| Користувачі | `GET/POST /users`, `PATCH/DELETE /users/:id` |
| Налаштування | `GET /settings`, `PATCH /settings` |

## Автор

Гриньків Максим, група ІР-43, Національний університет «Львівська політехніка», 2026.
