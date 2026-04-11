from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, EmailStr
import sqlite3
from datetime import datetime

app = FastAPI(title="CRM Clientes API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount("/static", StaticFiles(directory="../frontend"), name="static")

DB = "crm.db"


def get_conn():
    conn = sqlite3.connect(DB)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    conn = get_conn()

    conn.execute("""
    CREATE TABLE IF NOT EXISTS clients(
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        phone TEXT NOT NULL,
        segment TEXT NOT NULL DEFAULT 'General'
    )
    """)

    conn.execute("""
    CREATE TABLE IF NOT EXISTS users(
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        password TEXT NOT NULL
    )
    """)
    
    conn.execute("""
    CREATE TABLE IF NOT EXISTS purchases(
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        client_id INTEGER,
        amount REAL,
        date TEXT,
        FOREIGN KEY(client_id) REFERENCES clients(id)
    )
    """)

    conn.commit()
    conn.close()


init_db()

class Client(BaseModel):
    name: str | None = None
    email: EmailStr | None = None
    phone: str | None = None
    segment: str = "General"


class UserRegister(BaseModel):
    name: str
    email: EmailStr
    password: str


class UserLogin(BaseModel):
    email: EmailStr
    password: str

class Purchase(BaseModel):
    client_id: int
    amount: float

@app.get("/")
def home():
    return FileResponse("../frontend/index.html")


@app.get("/test")
def test():
    return {"message": "Backend funcionando correctamente"}


@app.post("/register")
def register(user: UserRegister):
    name = user.name.strip()
    email = str(user.email).strip().lower()
    password = user.password.strip()

    if not name or not email or not password:
        raise HTTPException(status_code=400, detail="Todos los campos son obligatorios")

    conn = get_conn()

    try:
        existing = conn.execute(
            "SELECT id FROM users WHERE email = ?",
            (email,)
        ).fetchone()

        if existing:
            raise HTTPException(status_code=400, detail="El usuario ya está registrado")

        cur = conn.execute(
            "INSERT INTO users(name, email, password) VALUES(?, ?, ?)",
            (name, email, password)
        )
        conn.commit()

        return {
            "message": "Usuario registrado correctamente",
            "id": cur.lastrowid
        }

    finally:
        conn.close()


@app.post("/login")
def login(user: UserLogin):
    email = str(user.email).strip().lower()
    password = user.password.strip()

    if not email or not password:
        raise HTTPException(status_code=400, detail="Ingrese correo y contraseña")

    conn = get_conn()

    try:
        existing = conn.execute(
            "SELECT id, name, email FROM users WHERE email = ? AND password = ?",
            (email, password)
        ).fetchone()

        if not existing:
            raise HTTPException(status_code=401, detail="Credenciales incorrectas")

        return {
            "message": "Inicio de sesión exitoso",
            "user": {
                "id": existing["id"],
                "name": existing["name"],
                "email": existing["email"]
            }
        }

    finally:
        conn.close()


@app.post("/clients")
def create_client(client: Client):
    name = client.name.strip() if client.name else ""
    email = str(client.email).strip().lower() if client.email else ""
    phone = client.phone.strip() if client.phone else ""
    segment = client.segment.strip() if client.segment else "General"

    if not name or not email or not phone:
        raise HTTPException(status_code=400, detail="Datos incompletos")

    conn = get_conn()

    try:
        cur = conn.execute(
            "INSERT INTO clients(name, email, phone, segment) VALUES(?, ?, ?, ?)",
            (name, email, phone, segment)
        )
        conn.commit()

        return {
            "message": "Cliente registrado correctamente",
            "id": cur.lastrowid
        }

    except sqlite3.IntegrityError:
        raise HTTPException(status_code=400, detail="Ya existe un cliente con ese correo")

    finally:
        conn.close()



@app.post("/purchases")
def add_purchase(p: Purchase):
    conn = get_conn()

    try:
        conn.execute(
            "INSERT INTO purchases(client_id, amount, date) VALUES(?, ?, ?)",
            (p.client_id, p.amount, datetime.now().isoformat())
        )
        conn.commit()

        classify_client(p.client_id)

        return {"message": "Compra registrada y cliente actualizado"}

    finally:
        conn.close()





@app.get("/clients")
def list_clients(search: str = "", segment: str = ""):
    conn = get_conn()

    try:
        query = "SELECT * FROM clients WHERE 1=1"
        params = []

        if search.strip():
            query += " AND name LIKE ?"
            params.append(f"%{search.strip()}%")

        if segment.strip():
            query += " AND segment = ?"
            params.append(segment.strip())

        query += " ORDER BY id DESC"

        rows = conn.execute(query, params).fetchall()
        return [dict(row) for row in rows]

    finally:
        conn.close()


@app.get("/purchases/{client_id}")
def get_purchases(client_id: int):
    conn = get_conn()

    try:
        rows = conn.execute(
            "SELECT * FROM purchases WHERE client_id = ? ORDER BY date DESC",
            (client_id,)
        ).fetchall()

        return [dict(row) for row in rows]

    finally:
        conn.close()







@app.put("/clients/{client_id}")
def update_client(client_id: int, client: Client):
    conn = get_conn()

    try:
        existing = conn.execute(
            "SELECT * FROM clients WHERE id = ?",
            (client_id,)
        ).fetchone()

        if not existing:
            raise HTTPException(status_code=404, detail="Cliente no encontrado")

        name = client.name.strip() if client.name else existing["name"]
        email = str(client.email).strip().lower() if client.email else existing["email"]
        phone = client.phone.strip() if client.phone else existing["phone"]
        segment = client.segment.strip() if client.segment else existing["segment"]

        if not name or not email or not phone:
            raise HTTPException(status_code=400, detail="Datos inválidos para actualizar")

        conn.execute(
            "UPDATE clients SET name = ?, email = ?, phone = ?, segment = ? WHERE id = ?",
            (name, email, phone, segment, client_id)
        )
        conn.commit()

        return {"message": "Cliente actualizado correctamente"}

    except sqlite3.IntegrityError:
        raise HTTPException(status_code=400, detail="Ya existe un cliente con ese correo")

    finally:
        conn.close()


@app.delete("/clients/{client_id}")
def delete_client(client_id: int):
    conn = get_conn()

    try:
        existing = conn.execute(
            "SELECT id FROM clients WHERE id = ?",
            (client_id,)
        ).fetchone()

        if not existing:
            raise HTTPException(status_code=404, detail="Cliente no encontrado")

        conn.execute(
            "DELETE FROM clients WHERE id = ?",
            (client_id,)
        )
        conn.commit()

        return {"message": "Cliente eliminado correctamente"}

    finally:
        conn.close()
        


# Función de clasificación
def classify_client(client_id):
    conn = get_conn()

    try:
        total = conn.execute("""
            SELECT COUNT(*) as total 
            FROM purchases 
            WHERE client_id = ?
            AND date >= datetime('now', '-30 days')
        """, (client_id,)).fetchone()["total"]

        if total >= 10:
            segment = "VIP"
        elif total >= 5:
            segment = "Frecuente"
        else:
            segment = "General"

        conn.execute(
            "UPDATE clients SET segment = ? WHERE id = ?",
            (segment, client_id)
        )
        conn.commit()

    finally:
        conn.close()
        