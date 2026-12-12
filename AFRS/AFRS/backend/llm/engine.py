import os
import time
import traceback
from collections import Counter
from huggingface_hub import InferenceClient
from qdrant_client import QdrantClient, models
from backend.pipeline.sentiment import analyze_sentiment
from backend.pipeline.embeddings import get_embedding

def _is_connection_error(e: Exception) -> bool:
    """True for short network problems that are worth retrying."""
    msg = str(e).lower()
    return any(k in msg for k in (
        "getaddrinfo", "name or service not known", "temporary failure in name resolution",
        "connection reset", "connection aborted", "connecterror", "connection error",
        "timed out", "timeout", "remote end closed", "server disconnected",
    )) or isinstance(e, (ConnectionError, TimeoutError))


def _with_retry(action, what: str, attempts: int = 3):
    """Run action(); on a network error wait a little and try again."""
    for attempt in range(1, attempts + 1):
        try:
            return action()
        except Exception as e:
            if attempt < attempts and _is_connection_error(e):
                wait = 3 * attempt
                print(f"Network problem during {what} ({e}). Retrying in {wait}s...")
                time.sleep(wait)
                continue
            raise


class InsightEngine:
    def __init__(self):
        qdrant_url = os.getenv("QDRANT_URL")
        qdrant_api_key = os.getenv("QDRANT_API_KEY")
        self.collection_name = "feedback_reviews"

        if qdrant_url and qdrant_api_key:
            self.qdrant_client = QdrantClient(
                url=qdrant_url,
                api_key=qdrant_api_key,
                timeout=60
            )
            print(f"Connected to Qdrant Cloud at {qdrant_url}")
        else:
            raise ValueError("Qdrant Cloud env vars missing!")

        # --- LLM provider ---
        # GROQ_API_KEY set  -> use Groq (free tier, OpenAI-compatible API)
        # otherwise         -> use Hugging Face Inference Providers (needs HF credits)
        self.model = os.getenv("LLM_MODEL", "openai/gpt-oss-120b")
        self.extra_args = {}
        groq_key = os.getenv("GROQ_API_KEY")
        hf_token = os.getenv("HF_TOKEN")
        if groq_key:
            from openai import OpenAI
            self.llm_client = OpenAI(api_key=groq_key, base_url="https://api.groq.com/openai/v1")
            self.provider_name = "Groq"
            # gpt-oss is a reasoning model: keep reasoning short so the answer fits
            if "gpt-oss" in self.model:
                self.extra_args = {"reasoning_effort": "low"}
        elif hf_token:
            self.llm_client = InferenceClient(provider="auto", api_key=hf_token)
            self.provider_name = "Hugging Face"
        else:
            raise ValueError("Set GROQ_API_KEY (recommended, free) or HF_TOKEN in backend/.env")
        print(f"Using LLM model via {self.provider_name}: {self.model}")

    def _calculate_sentiment_stats(self, reviews):
        """Calculate sentiment distribution statistics"""
        sentiment_counts = Counter()
        rating_counts = Counter()
        
        for review in reviews:
            payload = getattr(review, "payload", None) or {}
            
            # Count sentiment labels
            sentiment = payload.get("sentiment_label", "neutral")
            sentiment_counts[sentiment] += 1
            
            # Count ratings if available
            rating = payload.get("rating")
            if rating:
                rating_counts[rating] += 1
        
        total = len(reviews)
        
        # Calculate percentages
        sentiment_breakdown = {
            label: round((count / total) * 100, 1) if total > 0 else 0
            for label, count in sentiment_counts.items()
        }
        
        rating_breakdown = {
            f"{rating}-star": round((count / total) * 100, 1) if total > 0 else 0
            for rating, count in rating_counts.items()
        }
        
        return sentiment_breakdown, rating_breakdown

    def answer_question(self, question: str, product_id: int, product_name: str | None = None):
        """
        Generate insights based on user question and product reviews
        
        Args:
            question: User's query about the product
            product_id: ID of the product to analyze
            product_name: Name of the product (optional, for better formatting)
        """
        try:
            print("--- Insight Engine Started ---")
            if not self.llm_client:
                yield "Error: HF_TOKEN is not configured."
                return

            print(f"STEP 1: Processing query: '{question}'")
            query_vector = get_embedding(question)
            if not query_vector:
                yield "Error: Could not process the query into an embedding."
                return
            print("STEP 1: Query processed successfully.")

            print(f"STEP 2: Searching Qdrant for product_id {product_id}...")
            search_results = _with_retry(lambda: self.qdrant_client.query_points(
                collection_name=self.collection_name,
                query=query_vector,
                query_filter=models.Filter(
                    must=[
                        models.FieldCondition(
                            key="product_id",
                            match=models.MatchValue(value=product_id)
                        )
                    ]
                ),
                limit=100,
                with_payload=True
            ).points, "Qdrant search")
            print("STEP 2: Qdrant search complete.")

            if not search_results:
                yield "## Analysis Result\n\n No relevant user feedback was found for this product in the database.\n\nPlease ensure reviews have been scraped and indexed for this product."
                return

            print(f"Found {len(search_results)} relevant comments.")
            
            # Calculate sentiment statistics
            sentiment_breakdown, rating_breakdown = self._calculate_sentiment_stats(search_results)
            
            # Enrich context with sentiment labels
            # Keep the prompt small: free LLM tiers (e.g. Groq: 8K tokens/minute)
            # reject very large requests. Results are sorted by relevance.
            max_reviews = int(os.getenv("LLM_MAX_REVIEWS", "30"))
            max_chars = int(os.getenv("LLM_MAX_REVIEW_CHARS", "350"))
            enriched_context = []
            for result in search_results[:max_reviews]:
                payload = getattr(result, "payload", None) or {}
                text = payload.get("content", "")
                rating = payload.get("rating")
                source = payload.get("source", "")
                label = payload.get("sentiment_label", "neutral")
                if text:
                    sentiment = analyze_sentiment(text) or {}
                    label = sentiment.get("label", "neutral")
                    
                    # Format: [sentiment] (rating★) "review text" - source
                    rating_str = f"({rating}★)" if rating else ""
                    source_str = f" - {source}" if source else ""
                    short_text = " ".join(text.split())
                    if len(short_text) > max_chars:
                        short_text = short_text[:max_chars].rsplit(" ", 1)[0] + "..."
                    enriched_context.append(f"[{label.upper()}] {rating_str} {short_text}{source_str}")
            
            context_text = "\n".join(enriched_context)
            
            # Enhanced system prompt with STRICT product-only focus
            system_prompt = """You are a helpful product analyst assistant for AFRS_System. 
Your task is to analyze customer feedback context provided and answer the user's specific question accurately and concisely based ONLY on that context.

**CRITICAL RULES:**
1.  **Focus ONLY on the PRODUCT:** Ignore any comments about videos, reviews, reviewers, channels, or production quality. Analyze only feedback related to the product itself (features, performance, quality, user experience).
2.  **Use the Provided Context:** Base your answer strictly on the customer feedback provided in the 'Context' section of the user prompt. Do not add outside information or opinions.
3.  **Answer the Specific Question:** Directly address the user's question. If the question asks for Pros, list only pros. If it asks for Cons, list only cons. If it asks for an overall summary, provide only that.
4.  **Be Clear and Concise:** Use clear language. Use bullet points for lists where appropriate (like for Pros, Cons, or Feature Requests).
5.  **Be Honest About Weak Data:** The sentiment percentages count ALL comments, including ones not about the product. If most comments are not about the product itself, do NOT present those percentages as the product's sentiment. Instead say clearly that there is not enough real customer feedback about this product, and summarise only what the product-related comments say."""

            user_prompt = f"""
**User's Question:**
{question}

**Product Name:**
{product_name if product_name else f"Product ID: {product_id}"}

**Customer Feedback Context ({len(enriched_context)} most relevant of {len(search_results)} reviews):**
---
{context_text}
---

**Pre-calculated Statistics:**
- Sentiment Breakdown: {sentiment_breakdown}
- Rating Distribution: {rating_breakdown if rating_breakdown else "Not available"}

**Reminder:** Analyze ONLY the product itself based on the context provided. Answer only the specific question asked above.

Your Answer:"""

            print(f"\n--- CONTEXT FOR '{question}' ---")
            print(context_text)
            print("--- END CONTEXT ---\n")
            print(f"STEP 3: Generating analysis with {self.model} via {self.provider_name}...")
            stream = None
            for attempt in range(4):
                try:
                    stream = self.llm_client.chat.completions.create(
                        model=self.model,
                        messages=[
                            {"role": "system", "content": system_prompt},
                            {"role": "user", "content": user_prompt}
                        ],
                        max_tokens=1500,
                        temperature=0.3, # Lower temp for more factual answers
                        stream=True,
                        **self.extra_args
                    )
                    break
                except Exception as e:
                    msg = str(e).lower()
                    if attempt < 3 and ("429" in msg or "rate limit" in msg or "rate_limit" in msg):
                        wait = 30 * (attempt + 1)
                        print(f"Rate limit reached, waiting {wait}s before retrying (attempt {attempt + 2}/4)...")
                        time.sleep(wait)
                        continue
                    if attempt < 3 and _is_connection_error(e):
                        wait = 3 * (attempt + 1)
                        print(f"Network problem calling the AI ({e}). Retrying in {wait}s...")
                        time.sleep(wait)
                        continue
                    raise
            print("STEP 3: Stream from LLM received. Yielding content...")

            for chunk in stream:
                try:
                    if chunk.choices and len(chunk.choices) > 0:
                        delta = chunk.choices[0].delta
                        content = getattr(delta, "content", None)
                        if content:
                            yield content
                except Exception:
                    continue

            print("\n--- Insight Engine Finished ---")

        except Exception as e:
            print(f"An error occurred while generating the analysis: {e}")
            traceback.print_exc()
            yield f"\n\n** An error occurred:** {e}\n\nPlease check your configuration and try again."

    def generate_report(self, product_id: int, product_name: str, time_period: str = "weekly"):
       
        question = f"Provide a comprehensive analysis of all customer feedback for {product_name}, focusing exclusively on the product itself - its features, performance, quality, and user experience. Ignore all comments about videos or reviews."
        
        yield f"# AFRS_System Summary Report\n"
        yield f"## {product_name}\n"
        
        import datetime
        current_time = datetime.datetime.now().strftime("%Y-%m-%d")
        yield f"**Generated on:** {current_time}\n\n"
        
        # Stream the main analysis
        for chunk in self.answer_question(question, product_id, product_name):
            yield chunk