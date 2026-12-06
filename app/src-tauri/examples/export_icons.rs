use std::env;
use std::fs;
use std::path::PathBuf;

fn main() {
    let mut args = env::args().skip(1);
    let Some(out_dir) = args.next().map(PathBuf::from) else {
        eprintln!("Usage: export_icons <out_dir> <id>=<exe_path>...");
        std::process::exit(1);
    };

    if let Err(err) = fs::create_dir_all(&out_dir) {
        eprintln!("Failed to create {}: {err}", out_dir.display());
        std::process::exit(1);
    }

    for pair in args {
        let Some((id, exe_path)) = pair.split_once('=') else {
            eprintln!("Skipping invalid argument: {pair}");
            continue;
        };
        match drmfixer_lib::icons::extract_exe_icon_png(exe_path, 64) {
            Some(bytes) => {
                let dst = out_dir.join(format!("{id}.png"));
                if let Err(err) = fs::write(&dst, bytes) {
                    eprintln!("Failed to write {}: {err}", dst.display());
                } else {
                    println!("Exported {} -> {}", id, dst.display());
                }
            }
            None => {
                eprintln!("No icon extracted for {id} ({exe_path})");
            }
        }
    }
}
