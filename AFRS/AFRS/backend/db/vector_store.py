import os
import time
import uuid
from typing import List, Dict, Optional
from qdrant_client import QdrantClient, models
from ..pipeline.embeddings import get_embedding, model as embedding_model

dimension = embedding_model.get_sentence_embedding_dimension()
if not isinstance(dimension, int):
    raise ValueError("Could not determine the embedding dimension from the model.")
VECTOR_DIMENSION: int = dimension


def create_deterministic_id(source: str, external_id: str, product_id=None) -> str:
    # Include the product so the same comment can belong to several products
    # (otherwise scraping product B would "steal" comments from product A).
    id_string = f"{product_id}-{source}-{external_id}" if product_id is not None else f"{source}-{external_id}"
    return str(uuid.uuid5(uuid.NAMESPACE_DNS, id_string))


def _is_network_error(e: Exception) -> bool:
    msg = str(e).lower()
    return isinstance(e, (ConnectionError, TimeoutError)) or any(k in msg for k in (
        "getaddrinfo", "connecterror", "connection reset", "connection aborted",
        "timed out", "timeout", "server disconnected", "remote end closed",
    ))


def with_retry(action, what: str, attempts: int = 4):
    """Run action(); if the network fails, wait and try again."""
    for attempt in range(1, attempts + 1):
        try:
            return action()
        except Exception as e:
            if attempt < attempts and _is_network_error(e):
                wait = 3 * attempt
                print(f"Network problem during {what} ({e}). Retrying in {wait}s...")
                time.sleep(wait)
                continue
            raise

class QdrantDB:
    def __init__(self, collection_name: str = "feedback_reviews"):
        self.collection_name = collection_name
        qdrant_url = os.getenv("QDRANT_URL")
        qdrant_api_key = os.getenv("QDRANT_API_KEY")

        if not qdrant_url or not qdrant_api_key:
            raise ValueError("Qdrant environment variables are not set!")

        self.client = QdrantClient(url=qdrant_url, api_key=qdrant_api_key, timeout=60)
        self._initialize_collection()

    def _initialize_collection(self):
        # Only create the collection if it really does not exist.
        # (Never delete it: a short network error must not wipe saved data.)
        # If Qdrant can't be reached, this raises and the task stops safely.
        if with_retry(lambda: self.client.collection_exists(collection_name=self.collection_name),
                      "Qdrant connection check"):
            return
        print(f"Creating Qdrant collection '{self.collection_name}'...")
        self.client.create_collection(
            collection_name=self.collection_name,
            vectors_config=models.VectorParams(
                size=VECTOR_DIMENSION,
                distance=models.Distance.COSINE
            ),
        )
        self.client.create_payload_index(
            collection_name=self.collection_name,
            field_name="product_id",
            field_schema=models.PayloadSchemaType.INTEGER
        )
        self.client.create_payload_index(
            collection_name=self.collection_name,
            field_name="source",
            field_schema=models.PayloadSchemaType.KEYWORD
        )

    def upsert_feedback(self, item: Dict) -> Optional[str]:
        content = item.get("content")
        if not content:
            print(f"Skipping feedback due to invalid content: ID {item.get('external_id')}")
            return None

        vector = get_embedding(content)
        if not vector:
            print(f"Skipping feedback due to embedding failure: ID {item.get('external_id')}")
            return None

        point_id = create_deterministic_id(item["source"], item["external_id"], item.get("product_id"))
        self.client.upsert(
            collection_name=self.collection_name,
            points=[
                models.PointStruct(id=point_id, vector=vector, payload=item)
            ],
            wait=True
        )
        return point_id

    def delete_product_data(self, product_id: int):
        """Remove all saved comments of one product (used before a fresh scrape)."""
        with_retry(lambda: self.client.delete(
            collection_name=self.collection_name,
            points_selector=models.FilterSelector(
                filter=models.Filter(must=[
                    models.FieldCondition(key="product_id", match=models.MatchValue(value=product_id))
                ])
            ),
            wait=True,
        ), "removing old comments")

    def upsert_many_feedbacks(self, items: List[Dict]):
        points_to_upsert = []
        
        # 1. Separate content from payloads
        contents_to_embed = []
        valid_items = []
        for item in items:
            content = item.get("content")
            # Check for valid, non-empty content
            if content and content.strip():
                contents_to_embed.append(content)
                valid_items.append(item)
            else:
                 print(f"Skipping feedback due to invalid content: ID {item.get('external_id')}")

        if not valid_items:
            return # No valid items to process
            
        # 2. Embed all contents in a single, fast batch
        print(f"Generating {len(contents_to_embed)} embeddings...")
        vectors = embedding_model.encode(contents_to_embed).tolist()
        
        # 3. Create PointStructs
        for item, vector in zip(valid_items, vectors):
            point_id = create_deterministic_id(item["source"], item["external_id"], item.get("product_id"))
            point = models.PointStruct(id=point_id, vector=vector, payload=item)
            points_to_upsert.append(point)
            
        # 4. Upsert the batch to Qdrant
        if points_to_upsert:
            with_retry(lambda: self.client.upsert(
                collection_name=self.collection_name,
                points=points_to_upsert,
                wait=True
            ), "saving comments to Qdrant")