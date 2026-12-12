import os
import threading

# Uses fastembed (ONNX) instead of sentence-transformers/PyTorch:
# same model (all-MiniLM-L6-v2, 384 numbers per text), same results,
# but ~5x less memory, so it fits on free hosting.
# The model is loaded the first time it is needed, not at startup.

MODEL_NAME = "sentence-transformers/all-MiniLM-L6-v2"
EMBEDDING_DIMENSION = 384

_model = None
_lock = threading.Lock()


def _get_model():
    global _model
    if _model is None:
        with _lock:
            if _model is None:
                from fastembed import TextEmbedding
                print(f"Loading embedding model {MODEL_NAME}...")
                _model = TextEmbedding(model_name=MODEL_NAME)
    return _model


def embed_many(texts: list) -> list:
    """Vectors for a list of texts (one list of 384 floats per text)."""
    if not texts:
        return []
    return [vector.tolist() for vector in _get_model().embed(texts)]


def get_embedding(text: str):
    """Generate a vector embedding for the given text."""
    if not text or not isinstance(text, str) or not text.strip():
        return None
    try:
        return embed_many([text])[0]
    except Exception as e:
        print(f"Embedding generation failed: {e}")
        return None
