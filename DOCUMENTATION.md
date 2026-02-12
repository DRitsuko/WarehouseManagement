# Система управления складом - Документация

## Содержание
1. [REST API](#rest-api)
2. [Минимально жизнеспособный продукт (MVP)](#минимально-жизнеспособный-продукт-mvp)
3. [Формат сдачи](#формат-сдачи)
4. [Установка и запуск](#установка-и-запуск)

---

## REST API

### Базовый URL
```
http://127.0.0.1:5044/api/
```

### Аутентификация
Все запросы требуют заголовок Authorization:
```
Authorization: Bearer <JWT_TOKEN>
```

### Получение токена
**POST** `/api/auth/login`
```json
Request:
{
  "username": "manager",
  "password": "password"
}

Response:
{
  "token": "eyJhbGciOiJIUzI1NiIs...",
  "role": "manager"
}
```

---

## Товары (Products)

### 1. Список товаров
**GET** `/api/products`

**Параметры запроса:**
- `search` - поиск по артикулу или названию
- `category` - фильтр по категории
- `lowStock` - только товары с низким остатком (true/false)
- `minPrice` - минимальная цена
- `maxPrice` - максимальная цена

**Пример запроса:**
```
GET /api/products?search=Резистор&category=Электроника&lowStock=false
```

**Пример ответа:**
```json
[
  {
    "id": 1,
    "article": "ELN-00123",
    "name": "Резистор 1кОм 0.25Вт",
    "category": "Электроника",
    "unit": "шт",
    "purchasePrice": 2.50,
    "retailPrice": 5.00,
    "minStock": 100,
    "currentStock": 47
  }
]
```

### 2. Карточка товара
**GET** `/api/products/{id}`

**Пример запроса:**
```
GET /api/products/1
```

**Пример ответа:**
```json
{
  "id": 1,
  "article": "ELN-00123",
  "name": "Резистор 1кОм 0.25Вт",
  "category": "Электроника",
  "unit": "шт",
  "purchasePrice": 2.50,
  "retailPrice": 5.00,
  "minStock": 100,
  "currentStock": 47
}
```

### 3. Создать товар (только администратор)
**POST** `/api/products`

**Требуемая роль:** admin

**Тело запроса:**
```json
{
  "article": "ELN-00153",
  "name": "Новый компонент",
  "category": "Электроника",
  "unit": "шт",
  "purchasePrice": 10.00,
  "retailPrice": 15.00,
  "minStock": 50
}
```

**Пример ответа:**
```json
{
  "id": 31,
  "article": "ELN-00153",
  "name": "Новый компонент",
  "category": "Электроника",
  "unit": "шт",
  "purchasePrice": 10.00,
  "retailPrice": 15.00,
  "minStock": 50
}
```

### 4. Обновить товар (только администратор)
**PUT** `/api/products/{id}`

**Требуемая роль:** admin

**Тело запроса:**
```json
{
  "id": 1,
  "article": "ELN-00123",
  "name": "Резистор 1кОм 0.25Вт (обновленное)",
  "category": "Электроника",
  "unit": "шт",
  "purchasePrice": 2.75,
  "retailPrice": 5.50,
  "minStock": 120
}
```

**Ответ:** 204 No Content

### 5. Удалить товар (только администратор)
**DELETE** `/api/products/{id}`

**Требуемая роль:** admin

**Пример запроса:**
```
DELETE /api/products/1
```

**Ответ:** 204 No Content

---

## Операции (Operations)

### 1. Создать операцию
**POST** `/api/operations`

**Типы операций:**
- `приход` - приход товара на склад
- `списание` - списание товара со склада
- `инвентаризация` - проверка остатков
- `перемещение` - перемещение между складами

**Пример запроса (Приход):**
```json
{
  "productId": 1,
  "warehouseId": 1,
  "operationType": "приход",
  "quantity": 100,
  "pricePerUnit": 2.50,
  "documentNumber": "WH-202602-001",
  "employee": "Иванов И.И.",
  "comment": "Приход от поставщика",
  "supplierId": 1,
  "reason": ""
}
```

**Пример запроса (Списание):**
```json
{
  "productId": 1,
  "warehouseId": 1,
  "operationType": "списание",
  "quantity": 10,
  "documentNumber": "SL-202602-001",
  "employee": "Петров П.П.",
  "comment": "Продажа",
  "reason": "продажа"
}
```

**Пример запроса (Перемещение):**
```json
{
  "productId": 1,
  "sourceWarehouseId": 1,
  "destinationWarehouseId": 2,
  "operationType": "перемещение",
  "quantity": 50,
  "employee": "Сидоров С.С.",
  "comment": "Перемещение в филиал"
}
```

**Пример ответа:**
```json
{
  "id": 16,
  "productId": 1,
  "warehouseId": 1,
  "operationType": "приход",
  "quantity": 100,
  "pricePerUnit": 2.50,
  "documentNumber": "WH-202602-001",
  "employee": "Иванов И.И.",
  "dateOperation": "2026-02-12T10:30:00",
  "comment": "Приход от поставщика"
}
```

### 2. История операций
**GET** `/api/operations`

**Пример запроса:**
```
GET /api/operations
```

**Пример ответа:**
```json
[
  {
    "id": 1,
    "product": {
      "id": 1,
      "article": "ELN-00123",
      "name": "Резистор 1кОм 0.25Вт"
    },
    "operationType": "приход",
    "quantity": 500,
    "pricePerUnit": 2.50,
    "documentNumber": "WH-202602-001",
    "employee": "Иванов И.И.",
    "dateOperation": "2026-02-12T10:30:00",
    "comment": "Приход от поставщика"
  }
]
```

---

## Склады (Warehouses)

### 1. Список складов
**GET** `/api/warehouses`

**Пример ответа:**
```json
[
  {
    "id": 1,
    "name": "Основной склад",
    "address": "Москва, ул. Складская, 1",
    "phone": "+7-999-111-1111",
    "isActive": true,
    "dateCreated": "2026-02-11T00:00:00"
  },
  {
    "id": 2,
    "name": "Филиал СПб",
    "address": "Санкт-Петербург, пр. Логистики, 5",
    "phone": "+7-999-222-2222",
    "isActive": true,
    "dateCreated": "2026-02-11T00:00:00"
  }
]
```

### 2. Информация о складе
**GET** `/api/warehouses/{id}`

**Пример ответа:**
```json
{
  "id": 1,
  "name": "Основной склад",
  "address": "Москва, ул. Складская, 1",
  "phone": "+7-999-111-1111",
  "isActive": true,
  "dateCreated": "2026-02-11T00:00:00"
}
```

### 3. Инвентарь склада
**GET** `/api/warehouses/{id}/inventory`

**Пример ответа:**
```json
[
  {
    "productId": 1,
    "article": "ELN-00123",
    "name": "Резистор 1кОм 0.25Вт",
    "quantity": 47,
    "reserved": 0,
    "available": 47,
    "lastUpdated": "2026-02-12T10:30:00"
  }
]
```

---

## Отчеты (Reports)

### 1. ABC-анализ товаров
**GET** `/api/reports/abc`

**Описание:** Анализ товаров по принципу ABC (где A - самые важные товары по стоимости, B - средние, C - менее важные)

**Пример ответа:**
```json
{
  "a_items": [
    {
      "id": 6,
      "article": "BLD-00128",
      "name": "Цемент 50кг",
      "category": "Стройматериалы",
      "quantity": 8,
      "totalValue": 2400.00,
      "percentageOfTotal": 45.5
    }
  ],
  "b_items": [
    {
      "id": 7,
      "article": "BLD-00129",
      "name": "Кирпич красный",
      "category": "Стройматериалы",
      "quantity": 500,
      "totalValue": 4000.00,
      "percentageOfTotal": 30.2
    }
  ],
  "c_items": [
    {
      "id": 1,
      "article": "ELN-00123",
      "name": "Резистор 1кОм 0.25Вт",
      "category": "Электроника",
      "quantity": 47,
      "totalValue": 235.00,
      "percentageOfTotal": 4.5
    }
  ]
}
```

### 2. Движение товаров
**GET** `/api/reports/movement`

**Параметры:**
- `from` - дата начала (formato: YYYY-MM-DD)
- `to` - дата конца (formato: YYYY-MM-DD)

**Пример запроса:**
```
GET /api/reports/movement?from=2026-02-01&to=2026-02-12
```

**Пример ответа:**
```json
[
  {
    "productId": 1,
    "article": "ELN-00123",
    "name": "Резистор 1кОм 0.25Вт",
    "openingBalance": 100,
    "inbound": 500,
    "outbound": 453,
    "closingBalance": 147,
    "moveCount": 2
  }
]
```

### 3. Остатки по складам
**GET** `/api/reports/inventory`

**Пример ответа:**
```json
{
  "warehouse": {
    "id": 1,
    "name": "Основной склад"
  },
  "items": [
    {
      "productId": 1,
      "article": "ELN-00123",
      "name": "Резистор 1кОм 0.25Вт",
      "quantity": 47,
      "reserved": 0,
      "minStock": 100,
      "status": "низкий остаток"
    }
  ],
  "totalItemsCount": 30,
  "lowStockCount": 5
}
```

---

## Минимально жизнеспособный продукт (MVP)

### Статус реализации

| Требование | Статус | Описание |
|-----------|--------|---------|
| ✅ Каталог товаров с остатками | Реализовано | Полный список товаров с фильтрацией и поиском |
| ✅ Приход/списание с автоматическим расчетом | Реализовано | Операции с автоматическим обновлением остатков |
| ✅ Фильтры и поиск по артикулу | Реализовано | Поиск по артикулу, названию, категории, цене |
| ✅ 3 вида отчетов | Реализовано | ABC-анализ, движение товаров, остатки по складам |
| ✅ Авторизация (2 роли) | Реализовано | Роли: manager и admin |
| ✅ Адаптивный веб-интерфейс | Реализовано | Поддержка мобильных и десктопных устройств |
| ✅ Документация | В процессе | Полная документация на русском языке |

### Функциональность

#### 1. Каталог товаров
- Отображение списка товаров с артикулом, названием, категорией, остатком
- Фильтрация по категории
- Поиск по артикулу или названию
- Фильтр по цене (закупочная цена)
- Фильтр товаров с низким остатком
- Всплывающие уведомления о товарах с критическим остатком

#### 2. Операции
- **Приход товара**: добавление товара на склад с указанием поставщика, цены, номера документа
- **Списание товара**: удаление товара со склада с указанием причины (порча, кража, продажа)
- **Инвентаризация**: проверка фактического остатка и корректировка в системе
- **Перемещение**: передача товаров между складами
- Автоматический расчет новых остатков после каждой операции

#### 3. Система складов
- Поддержка нескольких складов (основной + филиалы)
- Отдельные остатки для каждого склада
- Выбор склада при выполнении операции

#### 4. Отчеты
- **ABC-анализ**: классификация товаров по важности/стоимости
- **Движение товаров**: анализ поступлений и отпусков за период
- **Оборотно-сальдовая ведомость**: остатки по продуктам/складам с историей

#### 5. Авторизация и роли
- **Manager**: просмотр каталога, выполнение операций, просмотр отчетов
- **Admin**: все функции manager + управление товарами (создание, редактирование, удаление)

#### 6. Интерфейс
- Адаптивный дизайн (мобильная + десктоп версия)
- Темный интерфейс для удобства
- QR-коды для товаров (опционально)
- Печать этикеток (опционально)

---

## Технический стек

### Backend
- **Framework:** ASP.NET Core 8.0
- **Database:** SQLite 3
- **ORM:** Entity Framework Core 8.0
- **Authentication:** JWT Bearer
- **Language:** C# 12

### Frontend
- **HTML5, CSS3, JavaScript**
- **Libraries:**
  - Chart.js - графики и диаграммы
  - jsPDF - генерация PDF документов
  - QRCode.js - генерация QR-кодов
  - html5-qrcode - сканирование QR-кодов
- **Adaptive Design:** Mobile-first подход

### Database Schema
- Products (товары)
- Users (пользователи)
- Suppliers (поставщики)
- Warehouses (склады)
- WarehouseInventories (остатки по складам)
- WarehouseOperations (история операций)
- Reservations (резервирования)
- UserWarehouses (доступ пользователей к складам)

---

## Установка и запуск

### Требования
- .NET 8.0 SDK
- Node.js (опционально, для npm зависимостей)

### Шаги установки

1. **Клонировать репозиторий**
   ```bash
   git clone https://github.com/yourname/WarehouseManagement.git
   cd WarehouseManagement
   ```

2. **Восстановить зависимости**
   ```bash
   dotnet restore
   ```

3. **Применить миграции БД**
   ```bash
   dotnet ef database update
   ```

4. **Запустить приложение**
   ```bash
   dotnet run
   ```

5. **Открыть в браузере**
   ```
   http://127.0.0.1:5044
   ```

### Тестовые учетные данные
- **Manager:** login: manager, password: password
- **Admin:** login: admin, password: password

---

## Формат сдачи

### Компоненты проекта
1. ✅ **GitHub репозиторий**
   - Полный исходный код
   - README с инструкциями
   - История коммитов
   - .gitignore с исключением bin, obj, logs

2. ✅ **Демо приложение**
   - Работающий сервер с тестовыми данными
   - Возможность протестировать все операции
   - Примеры использования API

3. ✅ **SQL дамп**
   - `seed.sql` - инициализация БД с тестовыми данными
   - Схема БД с 8 таблицами
   - Примеры данных для тестирования (30 товаров, 3 склада, 5 поставщиков)

### Файлы проекта
```
WarehouseManagement/
├── Controllers/          # API контроллеры
├── Models/              # Модели данных
├── Data/                # DbContext, миграции
├── Migrations/          # EF Core миграции
├── wwwroot/             # Статичные файлы, HTML/CSS/JS
├── Program.cs           # Конфигурация приложения
├── seed.sql             # Инициализация БД
├── README.md            # Документация на русском
├── DOCUMENTATION.md     # Расширенная документация
├── WarehouseManagement.csproj
└── WarehouseManagement.sln
```

---

## Примеры использования API с curl

### Вход в систему
```bash
curl -X POST http://127.0.0.1:5044/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"manager","password":"password"}'
```

### Получение списка товаров
```bash
curl http://127.0.0.1:5044/api/products \
  -H "Authorization: Bearer <TOKEN>"
```

### Фильтрация товаров
```bash
curl 'http://127.0.0.1:5044/api/products?search=Резистор&lowStock=false' \
  -H "Authorization: Bearer <TOKEN>"
```

### Создание операции (приход)
```bash
curl -X POST http://127.0.0.1:5044/api/operations \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <TOKEN>" \
  -d '{
    "productId": 1,
    "warehouseId": 1,
    "operationType": "приход",
    "quantity": 100,
    "pricePerUnit": 2.50,
    "employee": "Иванов И.И.",
    "supplierId": 1
  }'
```

### Получение ABC-анализа
```bash
curl http://127.0.0.1:5044/api/reports/abc \
  -H "Authorization: Bearer <TOKEN>"
```
