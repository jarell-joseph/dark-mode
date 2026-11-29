
import os
import re
import math
from collections import Counter

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(title="Dark Mode API")

# Allow the frontend to communicate with the backend.
allowed_origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173"
]

# Add the hosted frontend address when deployed.
frontend_url = os.getenv("FRONTEND_URL")

if frontend_url:
    allowed_origins.append(frontend_url.rstrip("/"))

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Temporary report storage.
# Reports are cleared when the backend restarts.
reports = []


class StatusUpdate(BaseModel):
    status: str


# Example descriptions used for report classification.
training_data = {
    "Water": "water taps drinking supply pipes dry",
    "Power": "electricity blackout power outage lights",
    "Road": "blocked road bridge debris tree",
    "Medical": "injured hospital doctor medical patients",
    "Food": "food hungry meals supplies families",
    "Communication": "phone network internet signal calls",
    "Flooding": "flood rain rising water houses streets",
    "Infrastructure": "damaged building roof wall collapsed",
    "Other": "other problem community unusual issue"
}


# Analyse a report and suggest a category.
def analyse_report(description):
    words = re.findall(r"[a-z]+", description.lower())
    scores = {}

    for category, text in training_data.items():
        known_words = Counter(text.split())
        vocabulary_size = len(set(text.split()))

        score = math.log(1 / len(training_data))

        for word in words:
            probability = (
                known_words[word] + 1
            ) / (
                len(text.split()) + vocabulary_size
            )

            score += math.log(probability)

        scores[category] = score

    return max(scores, key=scores.get)


@app.get("/")
def home():
    return {"message": "Dark Mode backend is running"}


@app.get("/api/status")
def status():
    return {"status": "Dark Mode connected to Python"}


# Submit a new community report.
@app.post("/api/reports")
def create_report(report: dict):
    report["status"] = "Submitted"
    reports.append(report)

    return {
        "message": "Report submitted successfully",
        "report": report
    }


# Retrieve all submitted reports.
@app.get("/api/reports")
def get_reports():
    return reports


# Update the status of a report.
@app.patch("/api/reports/{report_index}/status")
def update_report_status(
    report_index: int,
    status_update: StatusUpdate
):
    if report_index < 0 or report_index >= len(reports):
        raise HTTPException(
            status_code=404,
            detail="Report not found"
        )

    allowed_statuses = [
        "Submitted",
        "Under Review",
        "Help Dispatched",
        "In Progress",
        "Resolved"
    ]

    if status_update.status not in allowed_statuses:
        raise HTTPException(
            status_code=400,
            detail="Invalid report status"
        )

    reports[report_index]["status"] = status_update.status

    return {
        "message": "Report status updated successfully",
        "report": reports[report_index]
    }


# Analyse a report and suggest its category.
@app.post("/api/analyze")
def analyze(report: dict):
    description = report.get("description", "")

    if not isinstance(description, str) or not description.strip():
        raise HTTPException(
            status_code=400,
            detail="Description required"
        )

    suggestion = analyse_report(description)

    return {
        "suggested_type": suggestion,
        "matches_submitted_type": (
            suggestion == report.get("submitted_type")
        )
    }
