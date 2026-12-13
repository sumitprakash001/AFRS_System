import os
import re
import googleapiclient.discovery
from datetime import datetime

YOUTUBE_API_KEY = os.getenv("YOUTUBE_API_KEY")

STOP_WORDS = {"the", "and", "for", "with", "new", "best", "review", "reviews", "unboxing", "vs"}


def _name_tokens(name: str) -> list:
    """Important words of a product name, e.g. 'Oppo Enco Buds3 Pro' -> ['oppo','enco','buds3','pro']."""
    words = re.findall(r"[a-z0-9]+", name.lower())
    return [w for w in words if len(w) > 1 and w not in STOP_WORDS]


def _relevance(text: str, tokens: list) -> float:
    """Share of the product-name words that appear in the text (0.0 - 1.0).
    Also matches joined words, e.g. 'bold fit' matches 'Boldfit'."""
    if not tokens:
        return 1.0
    low = text.lower()
    joined = re.sub(r"[^a-z0-9]", "", low)
    hits = sum(1 for t in tokens if t in low or t in joined)
    return hits / len(tokens)


def _get_video_ids(youtube, query: str, max_results: int, product_name: str = None):
    """Finds videos about the product. Only keeps videos whose title or
    description mentions enough of the product name."""
    search_q = query if "review" in query.lower() else f"{query} review"
    request = youtube.search().list(
        part="snippet",
        q=search_q,
        type="video",
        order="relevance",
        maxResults=min(50, max_results * 3)  # fetch extra, then keep the relevant ones
    )
    response = request.execute()
    items = response.get('items', [])

    tokens = _name_tokens(product_name or query)
    # Need at least half of the product-name words (and at least 2 if the name has 2+ words)
    needed = max(0.5, min(1.0, 2 / len(tokens))) if len(tokens) >= 2 else 1.0

    relevant = []
    for item in items:
        snippet = item.get('snippet', {})
        text = f"{snippet.get('title', '')} {snippet.get('description', '')}"
        score = _relevance(text, tokens)
        if score >= needed:
            relevant.append(item['id']['videoId'])
        else:
            print(f"  Skipping unrelated video: {snippet.get('title', '')[:70]}")

    print(f" {len(relevant)} of {len(items)} videos are about '{product_name or query}'.")
    return relevant[:max_results]


def _get_comments(youtube, video_id: str, keywords: list, max_comments: int = 300):
    """Fetches up to max_comments comments for a video.
    Returns (matching, others): comments that contain a keyword, and the rest."""
    matching, others = [], []
    fetched = 0
    try:
        request = youtube.commentThreads().list(
            part="snippet",
            videoId=video_id,
            maxResults=100,
            textFormat="plainText"
        )
        response = request.execute()

        while response:
            for item in response['items']:
                comment = item['snippet']['topLevelComment']['snippet']
                comment_text = comment['textDisplay']
                entry = {
                    "source": "YouTube Comment",
                    "source_id": f"yt_comment_{item['id']}",
                    "content": comment_text,
                    "created_at": comment['publishedAt']
                }
                if not keywords or any(k.lower() in comment_text.lower() for k in keywords):
                    matching.append(entry)
                else:
                    others.append(entry)
            fetched += len(response['items'])

            if 'nextPageToken' in response and fetched < max_comments:
                request = youtube.commentThreads().list_next(request, response)
                response = request.execute()
            else:
                break
    except Exception as e:
        print(f"Could not retrieve comments for video {video_id}: {e}")

    return matching, others

def scrape_youtube(query: str, keywords: list, max_videos: int = 10, product_name: str = None):
    """Main function to scrape YouTube video comments."""
    if not YOUTUBE_API_KEY:
        print("YouTube API key not found. Skipping YouTube scraping.")
        return []

    youtube = googleapiclient.discovery.build(
        "youtube", "v3", developerKey=YOUTUBE_API_KEY
    )
    
    print(f" Finding top {max_videos} YouTube videos for query: '{query}'...")
    video_ids = _get_video_ids(youtube, query, max_videos, product_name)
    # If a custom search query found nothing about the product (e.g. it held
    # keywords instead of a product name), search for the product name instead.
    if not video_ids and product_name and query.strip().lower() != product_name.strip().lower():
        print(f" Nothing found for '{query}'. Searching for the product name '{product_name}' instead...")
        video_ids = _get_video_ids(youtube, product_name, max_videos, product_name)
    print(f"Found {len(video_ids)} videos. Now fetching comments...")
    if not video_ids:
        print(" No YouTube videos about this product were found. Try a shorter or more common product name.")
        return []
    
    matching, others = [], []
    for video_id in video_ids:
        m, o = _get_comments(youtube, video_id, keywords)
        matching.extend(m)
        others.extend(o)

    print(f" {len(matching)} comments contain your keywords {keywords}; {len(others)} other comments found.")

    # Keywords should focus the data, not leave it almost empty.
    # If few comments match, also keep the other comments from these videos.
    MIN_COMMENTS = 50
    if len(matching) >= MIN_COMMENTS:
        all_feedback = matching
    else:
        print(f" Fewer than {MIN_COMMENTS} keyword matches, so all comments from these videos are kept.")
        all_feedback = matching + others

    print(f" YouTube scraping complete. Keeping {len(all_feedback)} comments.")
    return all_feedback
