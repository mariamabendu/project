# DLVS Backend — Setup Instructions

## 1. Install Python dependencies

```bash
cd backend
pip install -r requirements.txt
```

## 2. Run migrations

```bash
cd backend/landapp
python manage.py makemigrations registry
python manage.py migrate
```

## 3. (Optional) Seed sample data

```bash
python seed_data.py
```

## 4. Create a superuser (for /admin panel)

```bash
python manage.py createsuperuser
```

## 5. Start the development server

```bash
python manage.py runserver
```

API will be live at: http://localhost:8000/api/

| Endpoint                      | Description                    |
|-------------------------------|--------------------------------|
| GET /api/parcels/             | List all land parcels          |
| GET /api/parcels/stats/       | KPI stats for dashboard        |
| GET /api/verifications/       | List verifications             |
| GET /api/disputes/            | List disputes                  |
| GET /api/contracts/           | List smart contract events     |
| POST /api/verify/             | Public certificate hash check  |
| GET /admin/                   | Django admin panel             |
