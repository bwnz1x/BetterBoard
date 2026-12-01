use reqwest::header::{CONTENT_TYPE, IF_MODIFIED_SINCE, LAST_MODIFIED, REFERER, USER_AGENT};
use reqwest::{Client, StatusCode as HttpStatus};
use serde::Serialize;
use serde_json::Value;
use std::collections::HashMap;
use std::sync::Arc;
use tauri::http::{Response, StatusCode};
use tauri::State;
use tokio::sync::RwLock;

const API: &str = "https://a.4cdn.org";
const MEDIA: &str = "https://i.4cdn.org";
const UA: &str = "BetterBoard/0.1 (Linux; Tauri)";

#[derive(Serialize)]
struct ThreadFetchResult {
    board: String,
    thread_id: u64,
    posts: Vec<Value>,
    not_modified: bool,
    archived_or_missing: bool,
}

#[derive(Clone)]
struct CachedMedia { content_type: String, bytes: Vec<u8> }

struct ChanClient {
    http: Client,
    json_cache: RwLock<HashMap<String, (Option<String>, Vec<u8>)>>,
    media_cache: RwLock<HashMap<String, CachedMedia>>,
}

impl ChanClient {
    fn new() -> Self {
        let http = Client::builder().timeout(std::time::Duration::from_secs(20)).build().expect("HTTP client init failed");
        Self { http, json_cache: Default::default(), media_cache: Default::default() }
    }

    async fn get_json(&self, url: &str) -> Result<(Vec<u8>, bool), String> {
        let cached_lm = self.json_cache.read().await.get(url).and_then(|(lm, _)| lm.clone());
        let mut req = self.http.get(url).header(USER_AGENT, UA);
        if let Some(lm) = cached_lm { req = req.header(IF_MODIFIED_SINCE, lm); }

        let resp = req.send().await.map_err(|e| format!("network error fetching {url}: {e}"))?;
        if resp.status() == HttpStatus::NOT_MODIFIED {
            if let Some((_, body)) = self.json_cache.read().await.get(url) { return Ok((body.clone(), true)); }
        }
        if resp.status() == HttpStatus::NOT_FOUND { return Err("404".into()); }
        if !resp.status().is_success() { return Err(format!("HTTP {} for {url}", resp.status())); }

        let lm = resp.headers().get(LAST_MODIFIED).and_then(|v| v.to_str().ok()).map(str::to_string);
        let body = resp.bytes().await.map_err(|e| format!("body error for {url}: {e}"))?.to_vec();
        let mut cache = self.json_cache.write().await;
        if cache.len() > 200 { cache.clear(); }
        cache.insert(url.into(), (lm, body.clone()));
        Ok((body, false))
    }

    async fn fetch_media(&self, board: &str, file: &str) -> Result<CachedMedia, String> {
        valid_board(board)?;
        valid_file(file)?;
        let key = format!("{board}/{file}");
        if let Some(hit) = self.media_cache.read().await.get(&key) { return Ok(hit.clone()); }

        let resp = self.http.get(format!("{MEDIA}/{key}"))
            .header(USER_AGENT, UA).header(REFERER, "https://boards.4chan.org/")
            .send().await.map_err(|e| format!("media fetch error: {e}"))?;
        if !resp.status().is_success() { return Err(format!("HTTP {} for media {key}", resp.status())); }

        let content_type = resp.headers().get(CONTENT_TYPE).and_then(|v| v.to_str().ok())
            .unwrap_or_else(|| match file.rsplit('.').next().map(str::to_ascii_lowercase).as_deref() {
                Some("jpg" | "jpeg") => "image/jpeg",
                Some("png") => "image/png",
                Some("gif") => "image/gif",
                Some("webp") => "image/webp",
                Some("webm") => "video/webm",
                Some("mp4") => "video/mp4",
                _ => "application/octet-stream",
            }).to_string();
        let bytes = resp.bytes().await.map_err(|e| format!("media body error: {e}"))?.to_vec();
        let entry = CachedMedia { content_type, bytes };
        if entry.bytes.len() <= 2 * 1024 * 1024 {
            let mut cache = self.media_cache.write().await;
            if cache.len() > 250 { cache.clear(); }
            cache.insert(key, entry.clone());
        }
        Ok(entry)
    }
}

fn valid_board(b: &str) -> Result<(), String> {
    if !b.is_empty() && b.len() <= 12 && b.chars().all(|c| c.is_ascii_alphanumeric()) { Ok(()) }
    else { Err(format!("invalid board code: {b}")) }
}

fn valid_file(f: &str) -> Result<(), String> {
    if !f.is_empty() && f.len() <= 64 && !f.contains("..") && f.chars().all(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '_' | '-')) { Ok(()) }
    else { Err(format!("invalid media filename: {f}")) }
}

fn parse_arr(body: &[u8], key: &str) -> Result<Vec<Value>, String> {
    let mut v: Value = serde_json::from_slice(body).map_err(|e| format!("invalid json: {e}"))?;
    match v.get_mut(key).map(Value::take) {
        Some(Value::Array(a)) => Ok(a),
        _ => Err(format!("missing {key} array")),
    }
}

#[tauri::command]
async fn fetch_boards(chan: State<'_, Arc<ChanClient>>) -> Result<Vec<Value>, String> {
    let (body, _) = chan.get_json(&format!("{API}/boards.json")).await?;
    parse_arr(&body, "boards")
}

#[tauri::command]
async fn fetch_catalog(chan: State<'_, Arc<ChanClient>>, board: String) -> Result<Vec<Value>, String> {
    valid_board(&board)?;
    let (body, _) = chan.get_json(&format!("{API}/{board}/catalog.json")).await?;
    let pages: Vec<Value> = serde_json::from_slice(&body).map_err(|e| format!("invalid catalog.json: {e}"))?;
    Ok(pages.into_iter().filter_map(|mut p| match p.get_mut("threads").map(Value::take) {
        Some(Value::Array(t)) => Some(t),
        _ => None,
    }).flatten().collect())
}

#[tauri::command]
async fn fetch_thread(chan: State<'_, Arc<ChanClient>>, board: String, thread_id: u64) -> Result<ThreadFetchResult, String> {
    valid_board(&board)?;
    match chan.get_json(&format!("{API}/{board}/thread/{thread_id}.json")).await {
        Ok((body, not_modified)) => Ok(ThreadFetchResult { board, thread_id, posts: parse_arr(&body, "posts")?, not_modified, archived_or_missing: false }),
        Err(e) if e == "404" => Ok(ThreadFetchResult { board, thread_id, posts: vec![], not_modified: false, archived_or_missing: true }),
        Err(e) => Err(e),
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let client = Arc::new(ChanClient::new());
    let media_client = Arc::clone(&client);
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .manage(client)
        .register_asynchronous_uri_scheme_protocol("chanmedia", move |_ctx, req, responder| {
            let client = Arc::clone(&media_client);
            let uri = req.uri().to_string();
            tauri::async_runtime::spawn(async move {
                let path = uri.strip_prefix("chanmedia://localhost/").or_else(|| uri.strip_prefix("chanmedia://")).unwrap_or("").split('?').next().unwrap_or("");
                let resp = match path.split_once('/') {
                    Some((b, f)) if !b.is_empty() && !f.is_empty() => match client.fetch_media(b, f).await {
                        Ok(m) => Response::builder().status(StatusCode::OK).header("Content-Type", m.content_type).header("Cache-Control", "public, max-age=3600").body(m.bytes).unwrap(),
                        Err(e) => Response::builder().status(StatusCode::BAD_GATEWAY).body(e.into_bytes()).unwrap(),
                    },
                    _ => Response::builder().status(StatusCode::BAD_REQUEST).body(b"invalid media path".to_vec()).unwrap(),
                };
                responder.respond(resp);
            });
        })
        .invoke_handler(tauri::generate_handler![fetch_boards, fetch_catalog, fetch_thread])
        .run(tauri::generate_context!())
        .expect("error while running BetterBoard");
}
