import math
import re


TOKEN_RE = re.compile(r"[\u4e00-\u9fff]|[a-zA-Z0-9]+")


def tokenize(text: str) -> list[str]:
    raw_tokens = TOKEN_RE.findall(text.lower())
    return [t for t in raw_tokens if t.strip()]


def text_to_vector(text: str, dim: int = 128) -> list[float]:
    vec = [0.0] * dim
    tokens = tokenize(text)
    if not tokens:
        return vec
    for token in tokens:
        vec[hash(token) % dim] += 1.0
    norm = math.sqrt(sum(v * v for v in vec))
    if norm <= 0:
        return vec
    return [v / norm for v in vec]


def cosine_similarity(v1: list[float], v2: list[float]) -> float:
    if not v1 or not v2:
        return 0.0
    return sum(a * b for a, b in zip(v1, v2))


def split_text_to_chunks(text: str, chunk_size: int, overlap: int) -> list[str]:
    content = text.strip()
    if not content:
        return []
    if chunk_size <= 0:
        return [content]
    if overlap >= chunk_size:
        overlap = max(0, chunk_size // 4)

    chunks: list[str] = []
    start = 0
    step = chunk_size - overlap
    while start < len(content):
        end = min(len(content), start + chunk_size)
        piece = content[start:end].strip()
        if piece:
            chunks.append(piece)
        if end >= len(content):
            break
        start += step
    return chunks

