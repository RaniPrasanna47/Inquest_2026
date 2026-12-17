# Inquest full-stack Django app

## Run on macOS
```bash
cd Inquest
python3 -m venv .venv
source .venv/bin/activate
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
python manage.py makemigrations inqapp
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver
```
Open http://127.0.0.1:8000/ and http://127.0.0.1:8000/admin/.

In Admin, create an Event Config and set the start/end time (Asia/Kolkata), then add sequential Questions with prompt, accepted answer, hint, points and optional clue media. User accounts, password hashes, profiles, attempts and solved progress are stored in SQLite (`db.sqlite3`).

This is a new backend built to fit the supplied UI; the original private backend/database was not present in the archive. Configure a strong secret key, HTTPS, production settings and SMTP before deployment.
