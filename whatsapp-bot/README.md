# ResolveIQ WhatsApp Dispatch Bot (`whatsapp-bot/`)

Automates complaint intake and technician resolution directly over **Meta WhatsApp Cloud API**:

1. **Customer sends WhatsApp message** (`POST /api/whatsapp/webhook` or UI console)
2. **AI Triage & Queue Sort:** Calls `ai-engine` (`/analyze`) with deterministic fallback, calculates `relevancy_score`, and orders active tickets cleanly
3. **Department Directory Email + DB Log:** Records ticket in SQLAlchemy (`complaints`, `email_logs`, `whatsapp_message_logs`) and sends/logs department email (`plumbing-facilities@woxsen.edu.in`, etc.)
4. **Availability Dispatch:** Finds an available technician matching `(department_id, specialty)` and dispatches on WhatsApp via Meta Graph API
5. **Plumber `"dn"` Reply → Close & Confirm:** When the technician replies `dn` / `done`, marks the ticket `resolved` with UTC `resolved_at`, restores availability, and sends WhatsApp confirmation to the customer

## Running

```powershell
cd whatsapp-bot
pip install -r requirements.txt
copy .env.example .env
# Run on 8002 alongside main backend (8000), or 8000 standalone:
uvicorn app.main:app --host 0.0.0.0 --port 8002
```
