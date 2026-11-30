
from flask import Flask, render_template, request, jsonify
import sqlite3
import re
from datetime import date

app = Flask(__name__)

DATABASE = "rozkahisab.db"


# ---------------- DATABASE ----------------

def get_db():
    conn = sqlite3.connect(DATABASE)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    conn = get_db()

    conn.execute("""
        CREATE TABLE IF NOT EXISTS records (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            work_date TEXT,
            language TEXT,
            hours REAL,
            earnings REAL,
            received REAL,
            advance REAL,
            pending REAL,
            transcript TEXT
        )
    """)

    conn.commit()
    conn.close()


# ---------------- NUMBER EXTRACTION ----------------

def extract_numbers(text):
    matches = re.findall(r'\d+(?:\.\d+)?', text)
    return [float(number) for number in matches]


# ---------------- SAVE VOICE RECORD ----------------

@app.route("/process_voice", methods=["POST"])
def process_voice():

    data = request.get_json()

    if not data:
        return jsonify({"error": "No voice data received"}), 400

    transcript = data.get("transcript", "").strip()
    language = data.get("language", "en-IN")

    if not transcript:
        return jsonify({"error": "Please speak something"}), 400

    numbers = extract_numbers(transcript)

    if len(numbers) < 2:
        return jsonify({
            "error": "Please mention your working hours and earnings using numbers."
        }), 400

    hours = numbers[0]
    earnings = numbers[1]
    received = numbers[2] if len(numbers) > 2 else 0
    advance = numbers[3] if len(numbers) > 3 else 0

    if hours < 0 or earnings < 0 or received < 0 or advance < 0:
        return jsonify({"error": "Values cannot be negative"}), 400

    if received + advance > earnings:
        return jsonify({
            "error": "Received payment and advance cannot exceed total earnings."
        }), 400

    pending = earnings - received - advance

    conn = get_db()

    conn.execute("""
        INSERT INTO records
        (work_date, language, hours, earnings,
         received, advance, pending, transcript)

        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    """, (
        str(date.today()),
        language,
        hours,
        earnings,
        received,
        advance,
        pending,
        transcript
    ))

    conn.commit()
    conn.close()

    return jsonify({
        "success": True,
        "hours": hours,
        "earnings": earnings,
        "received": received,
        "advance": advance,
        "pending": pending
    })


# ---------------- TODAY'S SUMMARY ----------------

@app.route("/summary")
def summary():

    conn = get_db()

    result = conn.execute("""
        SELECT
            COALESCE(SUM(hours), 0) AS hours,
            COALESCE(SUM(earnings), 0) AS earnings,
            COALESCE(SUM(received), 0) AS received,
            COALESCE(SUM(advance), 0) AS advance,
            COALESCE(SUM(pending), 0) AS pending
        FROM records
        WHERE work_date = ?
    """, (str(date.today()),)).fetchone()

    conn.close()

    return jsonify(dict(result))


# ---------------- ALL RECORDS ----------------

@app.route("/records")
def records():

    conn = get_db()

    rows = conn.execute("""
        SELECT * FROM records
        ORDER BY id DESC
    """).fetchall()

    conn.close()

    return jsonify([dict(row) for row in rows])


# ---------------- HOME PAGE ----------------

@app.route("/")
def home():
    return render_template("index.html")


# ---------------- RUN APPLICATION ----------------

if __name__ == "__main__":
    init_db()
    app.run(debug=True)
