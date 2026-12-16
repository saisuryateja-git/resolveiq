"""Run live Tier B wild-input benchmark against configured Gemini LLM & Embedding APIs."""

from __future__ import annotations

import json
import statistics
import sys
import time
from collections import Counter
from pathlib import Path

AI_ENGINE_ROOT = Path(__file__).resolve().parents[1]
if str(AI_ENGINE_ROOT) not in sys.path:
    sys.path.insert(0, str(AI_ENGINE_ROOT))

from fastapi.testclient import TestClient

from app.main import create_app

OUT_PATH = AI_ENGINE_ROOT / "validation" / "wild_benchmark_results.json"

ALLOWED_CATEGORIES = {
    "maintenance",
    "safety",
    "cleanliness",
    "academics",
    "administration",
    "hostel",
    "infrastructure",
    "welfare",
    "other",
}
ALLOWED_DEPARTMENTS = {
    "facilities",
    "hostel_administration",
    "academic_office",
    "security",
    "administration",
    "sanitation",
    "it_support",
    "other",
}
ALLOWED_PRIORITIES = {"low", "medium", "high", "critical"}

# 15 realistic messy campus complaints (typos, Hinglish, multi-issue, vague, low-priority, safety, etc.)
WILD_ANALYZE_CASES: list[dict] = [
    {
        "id": "w01_water_block_b",
        "title": "No water in Hostel Block B",
        "description": "Water supply has stopped in Hostel Block B. Around 20 students are affected and it has been two days.",
        "location": "Hostel Block B",
        "expected_categories": {"maintenance", "hostel"},
        "expected_departments": {"facilities", "hostel_administration"},
    },
    {
        "id": "w02_hinglish_paani",
        "title": "paani nahi aa raha 3rd floor pe",
        "description": "bhai subah se block C 3rd floor washroom aur drinking cooler me paani bilkul nahi hai, 40 log pareshan hai.",
        "location": "Block C 3rd Floor",
        "expected_categories": {"maintenance", "hostel"},
        "expected_departments": {"facilities", "hostel_administration"},
    },
    {
        "id": "w03_sparking_hazard",
        "title": "Electric sparks near corridor switchboard",
        "description": "Main electrical panel outside Lab 4 is sparking and smells like burning plastic. Students are walking right next to it!",
        "location": "Academic Block Lab 4",
        "expected_categories": {"safety", "maintenance", "infrastructure"},
        "expected_departments": {"facilities", "security"},
    },
    {
        "id": "w04_wifi_typos",
        "title": "wifi nt wrking in libry",
        "description": "eduroam keeps droping evry 5 mins on 2nd flr study area, cnt submit quiz b4 deadline.",
        "location": "Central Library 2nd Floor",
        "expected_categories": {"infrastructure", "academics"},
        "expected_departments": {"it_support"},
    },
    {
        "id": "w05_washroom_sanitation",
        "title": "Blocked toilets and foul smell",
        "description": "Ground floor men's washroom near canteen has overflowed since yesterday evening, nobody has cleaned it.",
        "location": "Main Canteen Ground Floor",
        "expected_categories": {"cleanliness", "maintenance"},
        "expected_departments": {"sanitation", "facilities"},
    },
    {
        "id": "w06_mess_food_hygiene",
        "title": "Insects found in hostel dinner",
        "description": "Three students found bugs in sambar served at Mess Hall 1 tonight; two feel nauseous.",
        "location": "Mess Hall 1",
        "expected_categories": {"hostel", "cleanliness", "welfare", "safety"},
        "expected_departments": {"hostel_administration", "sanitation"},
    },
    {
        "id": "w07_exam_clash",
        "title": "Mid-sem exam timetable conflict",
        "description": "CS302 and MA204 exams are scheduled at the exact same 10:00 AM slot on Dec 22 for 18 dual-minor students.",
        "location": "Exam Cell",
        "expected_categories": {"academics", "administration"},
        "expected_departments": {"academic_office"},
    },
    {
        "id": "w08_fee_refund_delay",
        "title": "Double hostel fee debited",
        "description": "My semester hostel deposit of Rs 25,000 was deducted twice on UPI 10 days ago and accounts hasn't refunded it yet.",
        "location": "Accounts Office",
        "expected_categories": {"administration"},
        "expected_departments": {"administration"},
    },
    {
        "id": "w09_gate_tailgating",
        "title": "Broken turnstile at North Gate",
        "description": "North Gate ID scanner has been offline for 3 nights and outsiders are walking in without any guard check.",
        "location": "North Campus Gate",
        "expected_categories": {"safety", "infrastructure"},
        "expected_departments": {"security"},
    },
    {
        "id": "w10_minor_paint_peel",
        "title": "Squeaky door hinge in Room 214",
        "description": "My hostel room door hinge squeaks slightly when opened at night. Just needs oiling whenever convenient.",
        "location": "Hostel A Room 214",
        "expected_categories": {"maintenance", "hostel"},
        "expected_departments": {"facilities", "hostel_administration"},
    },
    {
        "id": "w11_vague_ambiguous",
        "title": "Issue please check",
        "description": "Things are not working properly since yesterday, please look into it asap.",
        "location": None,
        "expected_categories": {"other"},
        "expected_departments": {"other"},
    },
    {
        "id": "w12_shuttle_overcrowded",
        "title": "8:30 AM campus shuttle skipped stop",
        "description": "Morning shuttle bus drove past Gate 2 without stopping, leaving 25 students stranded before 9 AM lecture.",
        "location": "Gate 2 Bus Stop",
        "expected_categories": {"administration", "infrastructure", "welfare"},
        "expected_departments": {"facilities", "administration"},
    },
    {
        "id": "w13_ac_leak_projector",
        "title": "AC leaking onto classroom projector",
        "description": "Water is dripping from AC vent directly onto Lecture Hall 102 ceiling projector during class.",
        "location": "Lecture Hall 102",
        "expected_categories": {"maintenance", "infrastructure", "academics"},
        "expected_departments": {"facilities", "it_support"},
    },
    {
        "id": "w14_stray_dog_bite_risk",
        "title": "Aggressive stray pack near girls hostel",
        "description": "A pack of 5 stray dogs chased two students near Girls Hostel Block D gate late evening.",
        "location": "Girls Hostel Block D",
        "expected_categories": {"safety", "welfare"},
        "expected_departments": {"security", "hostel_administration"},
    },
    {
        "id": "w15_counseling_ramp",
        "title": "Wheelchair ramp blocked by construction debris",
        "description": "Rubble has been dumped across the main library wheelchair ramp making it unusable for mobility-aid users.",
        "location": "Central Library Entrance",
        "expected_categories": {"welfare", "safety", "infrastructure", "cleanliness"},
        "expected_departments": {"facilities", "administration", "security"},
    },
]

# 6 duplicate pairs (3 genuine paraphrases, 3 hard non-duplicates sharing campus keywords)
WILD_DUPLICATE_PAIRS: list[dict] = [
    {
        "id": "dup_1_water_paraphrase",
        "expected_duplicate": True,
        "complaint": {
            "id": "10000000-0000-0000-0000-000000000001",
            "title": "Water is not coming in Hostel Block B",
            "description": "Taps are completely dry in Block B since yesterday morning.",
            "location": "Hostel Block B",
        },
        "candidate": {
            "id": "20000000-0000-0000-0000-000000000001",
            "title": "Block B water supply stopped",
            "description": "No water supply in Hostel Block B for the last 24 hours.",
            "location": "Hostel Block B",
        },
    },
    {
        "id": "dup_2_wifi_paraphrase",
        "expected_duplicate": True,
        "complaint": {
            "id": "10000000-0000-0000-0000-000000000002",
            "title": "Central Library Wi-Fi keeps dropping",
            "description": "Students on the second floor cannot stay connected to campus Wi-Fi.",
            "location": "Central Library",
        },
        "candidate": {
            "id": "20000000-0000-0000-0000-000000000002",
            "title": "No internet access in library reading room",
            "description": "Wireless network disconnects constantly on library 2nd floor.",
            "location": "Central Library 2nd Floor",
        },
    },
    {
        "id": "dup_3_sparking_paraphrase",
        "expected_duplicate": True,
        "complaint": {
            "id": "10000000-0000-0000-0000-000000000003",
            "title": "Electrical panel sparking near Lab 4",
            "description": "Burning smell and sparks coming out of corridor switchboard outside Lab 4.",
            "location": "Lab 4 Corridor",
        },
        "candidate": {
            "id": "20000000-0000-0000-0000-000000000003",
            "title": "Short circuit risk outside Lab 4",
            "description": "Corridor power box near Lab 4 is throwing sparks.",
            "location": "Academic Block Lab 4",
        },
    },
    {
        "id": "non_dup_1_same_block_diff_issue",
        "expected_duplicate": False,
        "complaint": {
            "id": "10000000-0000-0000-0000-000000000004",
            "title": "Water supply stopped in Hostel Block B",
            "description": "No drinking or washroom water in Hostel Block B.",
            "location": "Hostel Block B",
        },
        "candidate": {
            "id": "20000000-0000-0000-0000-000000000004",
            "title": "Broken window latch in Hostel Block B",
            "description": "Room 308 window latch snapped and does not close.",
            "location": "Hostel Block B",
        },
    },
    {
        "id": "non_dup_2_same_library_diff_issue",
        "expected_duplicate": False,
        "complaint": {
            "id": "10000000-0000-0000-0000-000000000005",
            "title": "Wi-Fi down in Central Library",
            "description": "Eduroam network unavailable on the second floor.",
            "location": "Central Library",
        },
        "candidate": {
            "id": "20000000-0000-0000-0000-000000000005",
            "title": "Library wheelchair ramp blocked",
            "description": "Construction rubble is blocking wheelchair access at the library entrance.",
            "location": "Central Library",
        },
    },
    {
        "id": "non_dup_3_hostel_fee_vs_mess",
        "expected_duplicate": False,
        "complaint": {
            "id": "10000000-0000-0000-0000-000000000006",
            "title": "Double hostel fee debited",
            "description": "Hostel deposit deducted twice via UPI, refund pending.",
            "location": "Accounts Office",
        },
        "candidate": {
            "id": "20000000-0000-0000-0000-000000000006",
            "title": "Insects found in hostel mess dinner",
            "description": "Students found bugs in hostel dining hall food tonight.",
            "location": "Mess Hall 1",
        },
    },
]


def main() -> None:
    client = TestClient(create_app())
    health = client.get("/health").json()
    if not health.get("llm_configured") or not health.get("embedding_configured"):
        raise RuntimeError("Configure LLM_API_KEY in ai-engine/.env before running live Tier B benchmark.")

    analyze_records: list[dict] = []
    latencies_ms: list[float] = []
    priority_counts: Counter[str] = Counter()
    triage_counts: Counter[str] = Counter()
    http_200_count = 0
    contract_valid_count = 0
    category_matches = 0
    department_matches = 0

    for case in WILD_ANALYZE_CASES:
        t0 = time.perf_counter()
        resp = client.post(
            "/analyze",
            json={
                "title": case["title"],
                "description": case["description"],
                "location": case["location"],
            },
        )
        elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 1)
        latencies_ms.append(elapsed_ms)

        record = {
            "id": case["id"],
            "status_code": resp.status_code,
            "latency_ms": elapsed_ms,
        }
        if resp.status_code == 200:
            http_200_count += 1
            body = resp.json()
            valid = (
                body.get("category") in ALLOWED_CATEGORIES
                and body.get("department") in ALLOWED_DEPARTMENTS
                and body.get("priority") in ALLOWED_PRIORITIES
                and 1 <= len(body.get("subcategory", "")) <= 64
                and (body.get("duration") is None or len(body["duration"]) <= 64)
                and 1 <= len(body.get("summary", "")) <= 1000
                and 0.0 <= float(body.get("confidence", -1)) <= 1.0
            )
            if valid:
                contract_valid_count += 1
            cat_ok = body["category"] in case["expected_categories"]
            dept_ok = body["department"] in case["expected_departments"]
            if cat_ok:
                category_matches += 1
            if dept_ok:
                department_matches += 1

            priority_counts[body["priority"]] += 1
            triage_counts[body["triage_mode"]] += 1

            record.update(
                {
                    "contract_valid": valid,
                    "category": body["category"],
                    "category_match": cat_ok,
                    "subcategory": body["subcategory"],
                    "priority": body["priority"],
                    "department": body["department"],
                    "department_match": dept_ok,
                    "confidence": body["confidence"],
                    "triage_mode": body["triage_mode"],
                    "auto_dispatch_eligible": body["auto_dispatch_eligible"],
                }
            )
        else:
            record["error"] = resp.json()
        analyze_records.append(record)

    dup_records: list[dict] = []
    dup_latencies_ms: list[float] = []
    for pair in WILD_DUPLICATE_PAIRS:
        t0 = time.perf_counter()
        resp = client.post(
            "/detect-duplicates",
            json={
                "complaint": pair["complaint"],
                "existing_complaints": [pair["candidate"]],
            },
        )
        elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 1)
        dup_latencies_ms.append(elapsed_ms)
        if resp.status_code == 200 and resp.json()["matches"]:
            m = resp.json()["matches"][0]
            dup_records.append(
                {
                    "id": pair["id"],
                    "expected_duplicate": pair["expected_duplicate"],
                    "similarity": m["similarity"],
                    "is_potential_duplicate": m["is_potential_duplicate"],
                    "correct_at_0_80": m["is_potential_duplicate"] == pair["expected_duplicate"],
                    "latency_ms": elapsed_ms,
                }
            )
        else:
            dup_records.append(
                {
                    "id": pair["id"],
                    "expected_duplicate": pair["expected_duplicate"],
                    "status_code": resp.status_code,
                    "error": resp.json(),
                    "correct_at_0_80": False,
                    "latency_ms": elapsed_ms,
                }
            )

    true_sims = [r["similarity"] for r in dup_records if r["expected_duplicate"] and "similarity" in r]
    non_sims = [r["similarity"] for r in dup_records if not r["expected_duplicate"] and "similarity" in r]
    dup_correct = sum(1 for r in dup_records if r.get("correct_at_0_80"))

    sorted_lat = sorted(latencies_ms)
    p95_idx = min(len(sorted_lat) - 1, int(0.95 * (len(sorted_lat) - 1)))

    summary = {
        "llm_provider": health["llm_provider"],
        "llm_model": health["llm_model"],
        "embedding_provider": health["embedding_provider"],
        "embedding_model": health["embedding_model"],
        "threshold": health["duplicate_similarity_threshold"],
        "analyze_total": len(WILD_ANALYZE_CASES),
        "analyze_http_200": http_200_count,
        "analyze_contract_valid": contract_valid_count,
        "category_match_count": category_matches,
        "category_match_rate": round(category_matches / len(WILD_ANALYZE_CASES), 4),
        "department_match_count": department_matches,
        "department_match_rate": round(department_matches / len(WILD_ANALYZE_CASES), 4),
        "priority_distribution": dict(priority_counts),
        "triage_mode_distribution": dict(triage_counts),
        "analyze_latency_ms": {
            "median": round(statistics.median(latencies_ms), 1),
            "mean": round(statistics.mean(latencies_ms), 1),
            "p95": sorted_lat[p95_idx],
            "max": max(latencies_ms),
        },
        "duplicate_pairs_total": len(WILD_DUPLICATE_PAIRS),
        "duplicate_accuracy_at_0_80": round(dup_correct / len(WILD_DUPLICATE_PAIRS), 4),
        "duplicate_correct_count": dup_correct,
        "true_duplicate_mean_similarity": round(statistics.mean(true_sims), 4) if true_sims else None,
        "non_duplicate_mean_similarity": round(statistics.mean(non_sims), 4) if non_sims else None,
        "duplicate_latency_median_ms": round(statistics.median(dup_latencies_ms), 1),
        "analyze_cases": analyze_records,
        "duplicate_pairs": dup_records,
    }

    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUT_PATH.write_text(json.dumps(summary, indent=2), encoding="utf-8")
    print(f"BENCHMARK_SAVED: {OUT_PATH}")
    print(
        f"ANALYZE: 200={http_200_count}/{len(WILD_ANALYZE_CASES)}, "
        f"contract_valid={contract_valid_count}/{len(WILD_ANALYZE_CASES)}, "
        f"cat={category_matches}/{len(WILD_ANALYZE_CASES)}, "
        f"dept={department_matches}/{len(WILD_ANALYZE_CASES)}, "
        f"median_ms={summary['analyze_latency_ms']['median']}"
    )
    print(f"PRIORITIES: {dict(priority_counts)} | TRIAGE_MODES: {dict(triage_counts)}")
    print(
        f"DUPLICATES: acc@0.80={dup_correct}/{len(WILD_DUPLICATE_PAIRS)}, "
        f"true_mean={summary['true_duplicate_mean_similarity']}, "
        f"non_mean={summary['non_duplicate_mean_similarity']}"
    )


if __name__ == "__main__":
    main()
