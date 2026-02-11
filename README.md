# Warehouse Pro — Система управления складом 
Ключевые возможности
--------------------
- Авторизация ролями (admin, manager)
- CRUD по товарам, поставщикам, операциям (приход, списание, инвентаризация)
- Автоматическая нумерация документов операций формата `WH-{YYYYMM}-{NNN}` (при пустом поле заполнения документа)
- Отчёты: ABC-анализ, Движение товаров, Оборотно-сальдовая ведомость
- Экспорт отчётов в CSV
- Графики (Chart.js) — дашборд и отчёты (приход/расход по товарам, тренд по товару)
- Генерация и сканирование QR для товаров (клиентские скрипты с безопасными fallback)

Структура проекта
-----------------
- `Controllers/` — API контроллеры (Auth, Products, Operations, Reports и т.д.)
- `Data/` — EF Core DbContext
- `Models/` — EF-сущности (Product, WarehouseOperation, Supplier, User)
- `wwwroot/` — статические файлы: `index.html`, `app.js`, `styles.css` и зависимости (Chart.js и пр.)

Запуск локально
----------------
1. Требования: .NET SDK 8/10 (установлен), PowerShell (Windows).
2. В корне репозитория выполните:
   - dotnet restore
   - dotnet build
   - dotnet run
3. Откройте браузер: http://localhost:5044

Учётные данные для быстрых тестов (seed):
- admin / (seeded) — роль `admin`
- manager / (seeded) — роль `manager`

Роли и ограничения
------------------
- `admin` — может создавать, редактировать и удалять товары
- `manager` — просматривать товары и операции, выполнять операции (приход/списание/инвентаризация), но не может управлять товарами (создание/удаление/редактирование)

API (важные точки)
-------------------
- POST `/api/auth/login` — логин
- GET `/api/products` — список товаров (фильтры: lowStock, category, minPrice, maxPrice, search)
- POST `/api/products` — добавить товар (только admin)
- PUT `/api/products/{id}` — обновить товар (только admin)
- DELETE `/api/products/{id}` — удалить товар (только admin)
- POST `/api/operations` — создать операцию склада
- GET `/api/reports/movement?from={YYYY-MM-DD}&to={YYYY-MM-DD}` — движение товаров
- GET `/api/reports/movement/product/{productId}?from={YYYY-MM-DD}&to={YYYY-MM-DD}` — тренд по товару

Как вносить правки
------------------
- Правьте контроллеры в `Controllers/`, модели в `Models/`, миграции/контекст в `Data/`.
- После изменения C# кода: `dotnet build` → `dotnet run`.

