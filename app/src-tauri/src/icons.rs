use base64::Engine as _;
use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::{Arc, Mutex};
use std::time::UNIX_EPOCH;

#[derive(Clone, Default)]
pub struct IconCache {
    mem: Arc<Mutex<HashMap<String, Option<String>>>>,
}

fn sha1_hex(data: &[u8]) -> String {
    let mut h: [u32; 5] = [0x67452301, 0xEFCDAB89, 0x98BADCFE, 0x10325476, 0xC3D2E1F0];
    let bit_len = (data.len() as u64).wrapping_mul(8);

    let mut msg = data.to_vec();
    msg.push(0x80);
    while (msg.len() % 64) != 56 {
        msg.push(0);
    }
    msg.extend_from_slice(&bit_len.to_be_bytes());

    for chunk in msg.chunks_exact(64) {
        let mut w = [0u32; 80];
        for i in 0..16 {
            w[i] = u32::from_be_bytes([
                chunk[i * 4],
                chunk[i * 4 + 1],
                chunk[i * 4 + 2],
                chunk[i * 4 + 3],
            ]);
        }
        for i in 16..80 {
            w[i] = (w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16]).rotate_left(1);
        }

        let [mut a, mut b, mut c, mut d, mut e] = h;
        for (i, &wi) in w.iter().enumerate() {
            let (f, k) = match i {
                0..=19 => ((b & c) | ((!b) & d), 0x5A827999u32),
                20..=39 => (b ^ c ^ d, 0x6ED9EBA1u32),
                40..=59 => ((b & c) | (b & d) | (c & d), 0x8F1BBCDCu32),
                _ => (b ^ c ^ d, 0xCA62C1D6u32),
            };
            let temp = a
                .rotate_left(5)
                .wrapping_add(f)
                .wrapping_add(e)
                .wrapping_add(k)
                .wrapping_add(wi);
            e = d;
            d = c;
            c = b.rotate_left(30);
            b = a;
            a = temp;
        }

        h[0] = h[0].wrapping_add(a);
        h[1] = h[1].wrapping_add(b);
        h[2] = h[2].wrapping_add(c);
        h[3] = h[3].wrapping_add(d);
        h[4] = h[4].wrapping_add(e);
    }

    format!("{:08x}{:08x}{:08x}{:08x}{:08x}", h[0], h[1], h[2], h[3], h[4])
}

fn disk_cache_dir() -> Option<PathBuf> {
    std::env::var_os("LOCALAPPDATA")
        .map(PathBuf::from)
        .map(|base| base.join("DRMfixer").join("icons"))
}

fn cache_key(path: &str, size: u32) -> Option<String> {
    let meta = std::fs::metadata(path).ok()?;
    let mtime_nanos = meta
        .modified()
        .ok()
        .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
        .map(|d| d.as_nanos())
        .unwrap_or(0);
    let hash = sha1_hex(format!("{path}|{mtime_nanos}").as_bytes());
    Some(format!("{hash}-{size}"))
}

fn to_data_url(png_bytes: &[u8]) -> String {
    let b64 = base64::engine::general_purpose::STANDARD.encode(png_bytes);
    format!("data:image/png;base64,{b64}")
}

pub fn get_exe_icon_cached(cache: &IconCache, path: &str, size: u32) -> Option<String> {
    let key = cache_key(path, size)?;

    if let Ok(guard) = cache.mem.lock()
        && let Some(hit) = guard.get(&key)
    {
        return hit.clone();
    }

    let disk_path = disk_cache_dir().map(|dir| dir.join(format!("{key}.png")));
    if let Some(ref dp) = disk_path
        && let Ok(bytes) = std::fs::read(dp)
        && bytes.starts_with(&[0x89, 0x50, 0x4E, 0x47])
    {
        let url = Some(to_data_url(&bytes));
        if let Ok(mut guard) = cache.mem.lock() {
            guard.insert(key, url.clone());
        }
        return url;
    }

    let extracted = extract_exe_icon_png(path, size);
    let result = extracted.map(|bytes| {
        if let Some(ref dp) = disk_path {
            if let Some(parent) = dp.parent() {
                let _ = std::fs::create_dir_all(parent);
            }
            let _ = std::fs::write(dp, &bytes);
        }
        to_data_url(&bytes)
    });

    if let Ok(mut guard) = cache.mem.lock() {
        guard.insert(key, result.clone());
    }

    result
}

#[cfg(target_os = "windows")]
pub fn extract_exe_icon_png(path: &str, size: u32) -> Option<Vec<u8>> {
    use std::ffi::OsStr;
    use std::os::windows::ffi::OsStrExt;
    use windows::Win32::Foundation::{RPC_E_CHANGED_MODE, SIZE};
    use windows::Win32::Graphics::Gdi::{
        BI_RGB, BITMAP, BITMAPINFO, BITMAPINFOHEADER, CreateCompatibleDC, DIB_RGB_COLORS, DeleteDC,
        DeleteObject, GetDIBits, GetObjectW, HBITMAP, HDC, HGDIOBJ,
    };
    use windows::Win32::System::Com::{COINIT_APARTMENTTHREADED, CoInitializeEx, CoUninitialize};
    use windows::Win32::UI::Shell::{
        IShellItemImageFactory, SHCreateItemFromParsingName, SIIGBF_BIGGERSIZEOK, SIIGBF_ICONONLY,
    };
    use windows::core::PCWSTR;

    struct ComGuard(bool);
    impl Drop for ComGuard {
        fn drop(&mut self) {
            if self.0 {
                unsafe { CoUninitialize() };
            }
        }
    }

    struct BitmapGuard(HBITMAP);
    impl Drop for BitmapGuard {
        fn drop(&mut self) {
            if !self.0.is_invalid() {
                unsafe {
                    let _ = DeleteObject(HGDIOBJ(self.0.0));
                }
            }
        }
    }

    struct DcGuard(HDC);
    impl Drop for DcGuard {
        fn drop(&mut self) {
            if !self.0.is_invalid() {
                unsafe {
                    let _ = DeleteDC(self.0);
                }
            }
        }
    }

    if !std::path::Path::new(path).exists() {
        return None;
    }

    let size = size.clamp(16, 256);
    let hr = unsafe { CoInitializeEx(None, COINIT_APARTMENTTHREADED) };
    let should_uninit = if hr.is_ok() {
        true
    } else if hr == RPC_E_CHANGED_MODE {
        false
    } else {
        return None;
    };
    let _com = ComGuard(should_uninit);

    let wide: Vec<u16> = OsStr::new(path).encode_wide().chain(Some(0)).collect();
    let factory: IShellItemImageFactory =
        unsafe { SHCreateItemFromParsingName(PCWSTR(wide.as_ptr()), None) }.ok()?;

    let hbmp = unsafe {
        factory.GetImage(
            SIZE {
                cx: size as i32,
                cy: size as i32,
            },
            SIIGBF_ICONONLY | SIIGBF_BIGGERSIZEOK,
        )
    }
    .ok()?;
    let _bmp_guard = BitmapGuard(hbmp);

    let mut bm = BITMAP::default();
    let got_obj = unsafe {
        GetObjectW(
            HGDIOBJ(hbmp.0),
            std::mem::size_of::<BITMAP>() as i32,
            Some((&mut bm as *mut BITMAP).cast()),
        )
    };
    if got_obj == 0 || bm.bmWidth <= 0 || bm.bmHeight <= 0 {
        return None;
    }

    let w = bm.bmWidth as u32;
    let h = bm.bmHeight as u32;

    let hdc = unsafe { CreateCompatibleDC(None) };
    if hdc.is_invalid() {
        return None;
    }
    let _dc_guard = DcGuard(hdc);

    let mut bmi = BITMAPINFO {
        bmiHeader: BITMAPINFOHEADER {
            biSize: std::mem::size_of::<BITMAPINFOHEADER>() as u32,
            biWidth: w as i32,
            biHeight: -(h as i32), // top-down DIB
            biPlanes: 1,
            biBitCount: 32,
            biCompression: BI_RGB.0,
            ..Default::default()
        },
        ..Default::default()
    };

    let mut pixels = vec![0u8; (w as usize) * (h as usize) * 4];
    let lines = unsafe {
        GetDIBits(
            hdc,
            hbmp,
            0,
            h,
            Some(pixels.as_mut_ptr().cast()),
            &mut bmi,
            DIB_RGB_COLORS,
        )
    };
    if lines == 0 {
        return None;
    }

    let has_alpha = pixels.chunks_exact(4).any(|px| px[3] != 0);
    for px in pixels.chunks_exact_mut(4) {
        let b = px[0];
        let g = px[1];
        let r = px[2];
        let a = px[3];
        if !has_alpha {
            px[0] = r;
            px[1] = g;
            px[2] = b;
            px[3] = if r != 0 || g != 0 || b != 0 { 255 } else { 0 };
        } else if a == 0 {
            px[0] = 0;
            px[1] = 0;
            px[2] = 0;
            px[3] = 0;
        } else if a < 255 {
            // Un-premultiply premultiplied BGRA -> straight RGBA
            let a16 = a as u16;
            px[0] = (((r as u16) * 255 + a16 / 2) / a16).min(255) as u8;
            px[1] = (((g as u16) * 255 + a16 / 2) / a16).min(255) as u8;
            px[2] = (((b as u16) * 255 + a16 / 2) / a16).min(255) as u8;
            px[3] = a;
        } else {
            px[0] = r;
            px[1] = g;
            px[2] = b;
            px[3] = 255;
        }
    }

    let mut png_out = Vec::new();
    {
        let mut encoder = png::Encoder::new(&mut png_out, w, h);
        encoder.set_color(png::ColorType::Rgba);
        encoder.set_depth(png::BitDepth::Eight);
        let mut writer = encoder.write_header().ok()?;
        writer.write_image_data(&pixels).ok()?;
    }

    Some(png_out)
}

#[cfg(not(target_os = "windows"))]
pub fn extract_exe_icon_png(_path: &str, _size: u32) -> Option<Vec<u8>> {
    None
}

#[tauri::command]
pub async fn get_exe_icon(
    window: tauri::WebviewWindow,
    cache: tauri::State<'_, IconCache>,
    path: String,
    size: Option<u32>,
) -> Result<Option<String>, ()> {
    if window.label() != "main" {
        return Ok(None);
    }
    let cache_cloned = cache.inner().clone();
    let target_size = size.unwrap_or(64).clamp(16, 256);
    let res = tauri::async_runtime::spawn_blocking(move || {
        get_exe_icon_cached(&cache_cloned, &path, target_size)
    })
    .await
    .ok()
    .flatten();
    Ok(res)
}
