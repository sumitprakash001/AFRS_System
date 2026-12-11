import os
import googleapiclient.discovery
from datetime import datetime

YOUTUBE_API_KEY = os.getenv("YOUTUBE_API_KEY")

def _get_video_ids(youtube, query: str, max_results: int):
    """Finds the top video IDs for a given search query."""
    request = youtube.search().list(
        part="snippet",
        q=query,
        type="video",
        order="relevance",
        maxResults=max_results
    )
    response = request.execute()
    return [item['id']['videoId'] for item in response.get('items', [])]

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

def scrape_youtube(query: str, keywords: list, max_videos: int = 10):
    """Main function to scrape YouTube video comments."""
    if not YOUTUBE_API_KEY:
        print("YouTube API key not found. Skipping YouTube scraping.")
        return []

    youtube = googleapiclient.discovery.build(
        "youtube", "v3", developerKey=YOUTUBE_API_KEY
    )
    
    print(f" Finding top {max_videos} YouTube videos for query: '{query}'...")
    video_ids = _get_video_ids(youtube, query, max_videos)
    print(f"Found {len(video_ids)} videos. Now fetching comments...")
    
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
