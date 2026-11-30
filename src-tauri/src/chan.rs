use reqwest::header::{IF_MODIFIED_SINCE, LAST_MODIFIED, REFERER, USER_AGENT};
use reqwest::{Client, StatusCode};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::sync::Arc;
use tokio::sync::RwLock;

const API_BASE: &str = "https://a.4cdn.org";
const MEDIA_BASE: &str = "https://i.4cdn.org";
const APP_UA: &str = "BetterBoard/0.1 (Linux; Tauri)";

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BoardSummary {
    pub board: String,
    pub title: String,
    #[serde(default)]
    pub ws_board: u8,
    #[serde(default)]
    pub meta_description: String,
    #[serde(default)]
    pub pages: u32,
}

#[derive(Debug, Deserialize)]
struct BoardsEnvelope {
    boards: Vec<BoardSummary>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RawPost {
    pub no: u64,
    #[serde(default)]
    pub resto: u64,
    #[serde(default)]
    pub sticky: Option<u8>,
    #[serde(default)]
    pub closed: Option<u8>,
    #[serde(default)]
    pub now: Option<String>,
    #[serde(default)]
    pub time: u64,
    #[serde(default)]
    pub name: Option<String>,
    #[serde(default)]
    pub trip: Option<String>,
    #[serde(default)]
    pub id: Option<String>,
    #[serde(default)]
    pub capcode: Option<String>,
    #[serde(default)]
    pub country: Option<String>,
    #[serde(default)]
    pub country_name: Option<String>,
    #[serde(default)]
    pub sub: Option<String>,
    #[serde(default)]
    pub com: Option<String>,
    #[serde(default)]
    pub tim: Option<u64>,
    #[serde(default)]
    pub filename: Option<String>,
    #[serde(default)]
    pub ext: Option<String>,
    #[serde(default)]
    pub fsize: Option<u64>,
    #[serde(default)]
    pub w: Option<u32>,
    #[serde(default)]
    pub h: Option<u32>,
    #[serde(default)]
    pub tn_w: Option<u32>,
    #[serde(default)]
    pub tn_h: Option<u32>,
    #[serde(default)]
    pub replies: Option<u32>,
    #[serde(default)]
    pub images: Option<u32>,
    #[serde(default)]
    pub bumplimit: Option<u8>,
    #[serde(default)]
    pub imagelimit: Option<u8>,
    #[serde(default)]
    pub last_modified: Option<u64>,
    #[serde(default)]
    pub filedeleted: Option<u8>,
    #[serde(default)]
    pub spoiler: Option<u8>,
}

#[derive(Debug, Deserialize)]
struct CatalogPage {
    threads: Vec<RawPost>,
}

#[derive(Debug, Deserialize)]
struct ThreadEnvelope {
    posts: Vec<RawPost>,
}

#[derive(Debug, Clone, Serialize)]
pub struct ThreadFetchResult {
    pub board: String,
    pub thread_id: u64,
    pub posts: Vec<RawPost>,
    pub not_modified: bool,
    pub archived_or_missing: bool,
}

#[derive(Clone)]
struct CachedJson {
    last_modified: Option<String>,
    body: Vec<u8>,
}

#[derive(Clone)]
pub struct CachedMedia {
    pub content_type: String,
    pub bytes: Vec<u8>,
}

pub struct ChanClient {
    http: Client,
    json_cache: Arc<RwLock<HashMap<String, CachedJson>>>,
    media_cache: Arc<RwLock<HashMap<String, CachedMedia>>>,
}

impl ChanClient {
    pub fn new() -> Result<Self, String> {
        let http = Client::builder()
            .timeout(std::time::Duration::from_secs(20))
            .build()
            .map_err(|e| format!("failed to build HTTP client: {e}"))?;

        Ok(Self {
            http,
            json_cache: Arc::new(RwLock::new(HashMap::new())),
            media_cache: Arc::new(RwLock::new(HashMap::new())),
        })
    }

    async fn get_cached_json(&self, url: &str) -> Result<(Vec<u8>, bool), String> {
        let cached_lm = {
            let guard = self.json_cache.read().await;
            guard.get(url).and_then(|c| c.last_modified.clone())
        };

        let mut req = self.http.get(url).header(USER_AGENT, APP_UA);
        if let Some(lm) = cached_lm {
            req = req.header(IF_MODIFIED_SINCE, lm);
        }

        let resp = req
            .send()
            .await
            .map_err(|e| format!("network error fetching {url}: {e}"))?;

        if resp.status() == StatusCode::NOT_MODIFIED {
            let guard = self.json_cache.read().await;
            if let Some(entry) = guard.get(url) {
                return Ok((entry.body.clone(), true));
            }
        }

        if resp.status() == StatusCode::NOT_FOUND {
            return Err("404".to_string());
        }

        if !resp.status().is_success() {
            return Err(format!("HTTP {} for {url}", resp.status()));
        }

        let last_modified = resp
            .headers()
            .get(LAST_MODIFIED)
            .and_then(|v| v.to_str().ok())
            .map(|s| s.to_string());

        let body = resp
            .bytes()
            .await
            .map_err(|e| format!("failed reading body for {url}: {e}"))?
            .to_vec();

        {
            let mut guard = self.json_cache.write().await;
            if guard.len() > 200 {
                guard.clear();
            }
            guard.insert(
                url.to_string(),
                CachedJson {
                    last_modified,
                    body: body.clone(),
                },
            );
        }

        Ok((body, false))
    }

    pub async fn fetch_boards(&self) -> Result<Vec<BoardSummary>, String> {
        let url = format!("{API_BASE}/boards.json");
        let (body, _) = self.get_cached_json(&url).await?;
        let env: BoardsEnvelope =
            serde_json::from_slice(&body).map_err(|e| format!("invalid boards.json: {e}"))?;
        Ok(env.boards)
    }

    pub async fn fetch_catalog(&self, board: &str) -> Result<Vec<RawPost>, String> {
        validate_board_code(board)?;
        let url = format!("{API_BASE}/{board}/catalog.json");
        let (body, _) = self.get_cached_json(&url).await?;
        let pages: Vec<CatalogPage> =
            serde_json::from_slice(&body).map_err(|e| format!("invalid catalog.json: {e}"))?;
        let mut threads = Vec::new();
        for page in pages {
            threads.extend(page.threads);
        }
        Ok(threads)
    }

    pub async fn fetch_thread(
        &self,
        board: &str,
        thread_id: u64,
    ) -> Result<ThreadFetchResult, String> {
        validate_board_code(board)?;
        let url = format!("{API_BASE}/{board}/thread/{thread_id}.json");
        match self.get_cached_json(&url).await {
            Ok((body, not_modified)) => {
                let env: ThreadEnvelope = serde_json::from_slice(&body)
                    .map_err(|e| format!("invalid thread json: {e}"))?;
                Ok(ThreadFetchResult {
                    board: board.to_string(),
                    thread_id,
                    posts: env.posts,
                    not_modified,
                    archived_or_missing: false,
                })
            }
            Err(e) if e == "404" => Ok(ThreadFetchResult {
                board: board.to_string(),
                thread_id,
                posts: Vec::new(),
                not_modified: false,
                archived_or_missing: true,
            }),
            Err(e) => Err(e),
        }
    }

    pub async fn fetch_media(&self, board: &str, file: &str) -> Result<CachedMedia, String> {
        validate_board_code(board)?;
        validate_media_filename(file)?;

        let key = format!("{board}/{file}");
        {
            let guard = self.media_cache.read().await;
            if let Some(hit) = guard.get(&key) {
                return Ok(hit.clone());
            }
        }

        let url = format!("{MEDIA_BASE}/{board}/{file}");
        let resp = self
            .http
            .get(&url)
            .header(USER_AGENT, APP_UA)
            .header(REFERER, "https://boards.4chan.org/")
            .send()
            .await
            .map_err(|e| format!("media fetch error: {e}"))?;

        if !resp.status().is_success() {
            return Err(format!("HTTP {} for media {key}", resp.status()));
        }

        let content_type = resp
            .headers()
            .get(reqwest::header::CONTENT_TYPE)
            .and_then(|v| v.to_str().ok())
            .unwrap_or_else(|| guess_mime(file))
            .to_string();

        let bytes = resp
            .bytes()
            .await
            .map_err(|e| format!("media body error: {e}"))?
            .to_vec();

        let entry = CachedMedia {
            content_type,
            bytes,
        };

        // Cache thumbnails and smaller images (< 2 MB) in memory.
        if entry.bytes.len() <= 2 * 1024 * 1024 {
            let mut guard = self.media_cache.write().await;
            if guard.len() > 250 {
                guard.clear();
            }
            guard.insert(key, entry.clone());
        }

        Ok(entry)
    }
}

fn validate_board_code(board: &str) -> Result<(), String> {
    if board.is_empty()
        || board.len() > 12
        || !board.chars().all(|c| c.is_ascii_alphanumeric())
    {
        return Err(format!("invalid board code: {board}"));
    }
    Ok(())
}

fn validate_media_filename(file: &str) -> Result<(), String> {
    if file.is_empty()
        || file.len() > 64
        || file.contains("..")
        || file.contains('/')
        || !file
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '.' || c == '_' || c == '-')
    {
        return Err(format!("invalid media filename: {file}"));
    }
    Ok(())
}

fn guess_mime(file: &str) -> &'static str {
    let lower = file.to_ascii_lowercase();
    if lower.ends_with(".jpg") || lower.ends_with(".jpeg") {
        "image/jpeg"
    } else if lower.ends_with(".png") {
        "image/png"
    } else if lower.ends_with(".gif") {
        "image/gif"
    } else if lower.ends_with(".webp") {
        "image/webp"
    } else if lower.ends_with(".webm") {
        "video/webm"
    } else if lower.ends_with(".mp4") {
        "video/mp4"
    } else {
        "application/octet-stream"
    }
}
