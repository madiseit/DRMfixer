use serde::Serialize;
use std::collections::hash_map::RandomState;
use std::hash::{BuildHasher, Hasher};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Emitter};
use tiny_http::{Header, Method, Response, StatusCode};

const TEST_PAGE_HTML: &str = include_str!("../../../packages/testpage/index.html");
const SERVER_TIMEOUT: Duration = Duration::from_secs(40);

#[derive(Serialize)]
pub struct TestServerInfo {
    pub port: u16,
    pub token: String,
}

fn generate_token() -> String {
    let mut h1 = RandomState::new().build_hasher();
    let mut h2 = RandomState::new().build_hasher();
    let nanos = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(0);
    h1.write_u128(nanos);
    h2.write_u128(nanos.wrapping_mul(6364136223846793005));
    format!("{:016x}{:016x}", h1.finish(), h2.finish())
}

fn extract_query_param(url: &str, key: &str) -> Option<String> {
    let query = url.split_once('?')?.1;
    for pair in query.split('&') {
        if let Some((k, v)) = pair.split_once('=') {
            if k == key {
                return Some(v.to_string());
            }
        }
    }
    None
}

#[tauri::command]
pub fn start_test_server(app: AppHandle) -> Result<TestServerInfo, String> {
    let server = tiny_http::Server::http("127.0.0.1:0").map_err(|e| e.to_string())?;
    let port = server
        .server_addr()
        .to_ip()
        .map(|addr| addr.port())
        .ok_or_else(|| "Failed to resolve test server port".to_string())?;
    let token = generate_token();
    let expected_token = token.clone();

    std::thread::spawn(move || {
        let deadline = Instant::now() + SERVER_TIMEOUT;
        loop {
            if Instant::now() >= deadline {
                let _ = app.emit(
                    "eme-result",
                    serde_json::json!({ "ok": false, "error": "timeout" }),
                );
                break;
            }

            match server.recv_timeout(Duration::from_millis(250)) {
                Ok(Some(mut request)) => {
                    let method = request.method().clone();
                    let url = request.url().to_string();
                    let path = url.split('?').next().unwrap_or("/");

                    if method == Method::Get && path == "/" {
                        let mut response = Response::from_string(TEST_PAGE_HTML);
                        if let Ok(header) = Header::from_bytes(
                            &b"Content-Type"[..],
                            &b"text/html; charset=utf-8"[..],
                        ) {
                            response.add_header(header);
                        }
                        let _ = request.respond(response);
                    } else if method == Method::Post && path == "/result" {
                        let req_token = extract_query_param(&url, "token").unwrap_or_default();
                        if req_token != expected_token {
                            let _ = request.respond(
                                Response::from_string("Forbidden")
                                    .with_status_code(StatusCode(403)),
                            );
                            continue;
                        }

                        let mut body = String::new();
                        let _ = request.as_reader().read_to_string(&mut body);
                        let payload: serde_json::Value = serde_json::from_str(&body)
                            .unwrap_or_else(|_| {
                                serde_json::json!({ "ok": false, "error": "invalid-json" })
                            });

                        let _ = request.respond(Response::from_string("{\"ok\":true}"));
                        let _ = app.emit("eme-result", payload);
                        break;
                    } else {
                        let _ = request.respond(
                            Response::from_string("Not Found").with_status_code(StatusCode(404)),
                        );
                    }
                }
                Ok(None) => continue,
                Err(_) => break,
            }
        }
    });

    Ok(TestServerInfo { port, token })
}
