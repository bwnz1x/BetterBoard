mod chan;

use chan::{BoardSummary, ChanClient, RawPost, ThreadFetchResult};
use std::sync::Arc;
use tauri::http::{Response, StatusCode};
use tauri::State;

struct AppState {
    chan: Arc<ChanClient>,
}

#[tauri::command]
async fn fetch_boards(state: State<'_, AppState>) -> Result<Vec<BoardSummary>, String> {
    state.chan.fetch_boards().await
}

#[tauri::command]
async fn fetch_catalog(
    state: State<'_, AppState>,
    board: String,
) -> Result<Vec<RawPost>, String> {
    state.chan.fetch_catalog(&board).await
}

#[tauri::command]
async fn fetch_thread(
    state: State<'_, AppState>,
    board: String,
    thread_id: u64,
) -> Result<ThreadFetchResult, String> {
    state.chan.fetch_thread(&board, thread_id).await
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let client = Arc::new(ChanClient::new().expect("failed to initialize 4chan HTTP client"));
    let media_client = Arc::clone(&client);

    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .manage(AppState { chan: client })
        .register_asynchronous_uri_scheme_protocol("chanmedia", move |_ctx, request, responder| {
            let client = Arc::clone(&media_client);
            let uri = request.uri().to_string();
            tauri::async_runtime::spawn(async move {
                // Expected format: chanmedia://localhost/{board}/{filename}
                let trimmed = uri
                    .strip_prefix("chanmedia://localhost/")
                    .or_else(|| uri.strip_prefix("chanmedia://"))
                    .unwrap_or("");
                let path_only = trimmed.split('?').next().unwrap_or("");
                let mut parts = path_only.splitn(2, '/');
                let board = parts.next().unwrap_or("");
                let file = parts.next().unwrap_or("");

                if board.is_empty() || file.is_empty() {
                    let resp = Response::builder()
                        .status(StatusCode::BAD_REQUEST)
                        .body(b"invalid media path".to_vec())
                        .unwrap();
                    responder.respond(resp);
                    return;
                }

                match client.fetch_media(board, file).await {
                    Ok(media) => {
                        let resp = Response::builder()
                            .status(StatusCode::OK)
                            .header("Content-Type", media.content_type)
                            .header("Cache-Control", "public, max-age=3600")
                            .body(media.bytes)
                            .unwrap();
                        responder.respond(resp);
                    }
                    Err(err) => {
                        let resp = Response::builder()
                            .status(StatusCode::BAD_GATEWAY)
                            .body(err.into_bytes())
                            .unwrap();
                        responder.respond(resp);
                    }
                }
            });
        })
        .invoke_handler(tauri::generate_handler![
            fetch_boards,
            fetch_catalog,
            fetch_thread
        ])
        .run(tauri::generate_context!())
        .expect("error while running BetterBoard");
}
