import os
import re
import traceback
from datetime import datetime
from fpdf import FPDF

from backend.llm.engine import InsightEngine
from backend.reports.email_sender import send_email
from backend.celery_app import celery
from backend.db.database import SessionLocal
from backend.db.models import Report


def clean_markdown(text: str) -> str:
    """Turn the AI's Markdown into text the PDF can show nicely.
    Keeps **bold** (rendered by fpdf2's markdown mode), removes the rest."""
    lines = []
    for line in text.splitlines():
        line = re.sub(r"^\s*#{1,6}\s*", "", line)          # headings -> plain text
        line = re.sub(r"^(\s*)[-*]\s+", r"\1• ", line)     # "- item" -> "• item"
        line = line.replace("__", "").replace("`", "")      # underline/code marks
        line = re.sub(r"(?<!\*)\*(?!\*)", "", line)         # single * (italics)
        if line.count("**") % 2:                            # unmatched ** would break bold
            line = line.replace("**", "")
        lines.append(line.rstrip())
    return "\n".join(lines).strip()


def _update_report(report_id, **fields):
    """Save report progress to the database so the website can show it."""
    if not report_id:
        return
    db = SessionLocal()
    try:
        report = db.get(Report, report_id)
        if report:
            for key, value in fields.items():
                setattr(report, key, value)
            db.commit()
    except Exception as e:
        print(f"Could not update report {report_id}: {e}")
    finally:
        db.close()


def report_content_saved(report_id):
    """True if the report already has its content saved (e.g. only email/PDF failed)."""
    if not report_id:
        return None
    db = SessionLocal()
    try:
        report = db.get(Report, report_id)
        return bool(report and report.status == "ready")
    finally:
        db.close()


# 📄 Custom PDF class
class PDF(FPDF):
    def header(self):
        self.set_font('DejaVu', 'B', 12)
        self.cell(0, 10, 'AFRS_System Summary Report', 0, 1, 'C')
        self.ln(5)


@celery.task
def generate_and_email_report_task(product_id: int, recipient_email: str, product_name: str, report_id: int = None):
    print(f"Starting PDF report generation for product: {product_name} (ID: {product_id})...")
    pdf_file = None

    try:
        engine = InsightEngine()

        report_sections = {
            "Overall Summary": "Provide a brief, high-level summary of the overall customer sentiment.",
            "Positive Themes (Pros)": "What are the most common positive themes or pros mentioned in the feedback? Use bullet points.",
            "Negative Themes (Cons & Criticisms)": "What are the most common negative themes, criticisms, or cons? Use bullet points.",
            "Feature Requests & Suggestions": "Are there any specific feature requests or suggestions for improvement? If none, say 'No specific feature requests found'."
        }

        report_content = {}

        # 🔹 Generate AI content
        for i, (title, question) in enumerate(report_sections.items()):
            print(f"\n--- Generating Section ({i+1}/{len(report_sections)}): {title} ---")

            try:
                response = "".join(engine.answer_question(question, product_id, product_name))

                if not response or not response.strip():
                    print(f"WARNING: Empty response for {title}")
                    response = "No significant insights found."

                report_content[title] = response

            except Exception as e:
                print(f"ERROR in section {title}")
                traceback.print_exc()
                report_content[title] = f"Error generating this section: {e}"

        # 🔹 Save to database -> visible on the website straight away
        _update_report(report_id, status="ready", sections=report_content)

        # 🔹 PDF setup
        pdf = PDF()

        # ✅ Load Unicode fonts (LOCAL FILES)
        pdf.add_font("DejaVu", "", "backend/fonts/DejaVuSans.ttf", uni=True)
        pdf.add_font("DejaVu", "B", "backend/fonts/DejaVuSans-Bold.ttf", uni=True)

        pdf.add_page()

        # 🔹 Title
        pdf.set_font('DejaVu', 'B', 22)
        pdf.cell(0, 15, product_name, 0, 1, 'C')

        # 🔹 Date
        pdf.set_font('DejaVu', '', 11)
        pdf.cell(0, 10, f"Generated on: {datetime.now().strftime('%Y-%m-%d')}", 0, 1, 'C')

        pdf.ln(8)

        # 🔹 Content sections
        for title, content in report_content.items():
            pdf.set_font('DejaVu', 'B', 14)
            pdf.cell(0, 10, title, 0, 1)

            pdf.set_font('DejaVu', '', 11)
            pdf.multi_cell(0, 7, clean_markdown(content), markdown=True)

            pdf.ln(4)

        # 🔹 Save PDF
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        pdf_file = f"AFRS_System_Report_{product_id}_{timestamp}.pdf"

        pdf.output(pdf_file)
        print(f"PDF generated: {pdf_file}")

        # 🔹 Send email
        subject = f"AFRS_System Report for {product_name}"
        body = f"""
        <html>
            <body>
                <h2>Your Report is Ready</h2>
                <p>Attached is your AI-generated report for <b>{product_name}</b>.</p>
            </body>
        </html>
        """

        send_email(subject, body, recipient_email, pdf_file)

    except Exception as e:
        print(f"FATAL ERROR: {e}")
        if report_content_saved(report_id) is False:
            _update_report(report_id, status="failed", error=str(e)[:1000])

    finally:
        # 🔹 Cleanup
        if pdf_file and os.path.exists(pdf_file):
            os.remove(pdf_file)
            print(f"Deleted temp file: {pdf_file}")