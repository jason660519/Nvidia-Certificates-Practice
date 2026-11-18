#!/usr/bin/env python3
"""uv run --with openpyxl python tools/serve.py --port 8765"""
import argparse
import functools
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import subprocess
import sys
import threading


def synchronize(stop, interval):
    script = Path(__file__).with_name('build-data.py')
    while not stop.is_set():
        result = subprocess.run([sys.executable, str(script)], check=False)
        if result.returncode:
            print('同步失敗，網站繼續使用上一版資料。', flush=True)
        stop.wait(interval)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--port', type=int, default=8765)
    parser.add_argument('--sync-interval', type=int, default=300)
    parser.add_argument('--no-sync', action='store_true')
    args = parser.parse_args()
    if args.sync_interval < 30:
        parser.error('--sync-interval 不得少於 30 秒')
    root = Path(__file__).resolve().parent.parent
    stop = threading.Event()
    if not args.no_sync:
        threading.Thread(target=synchronize, args=(stop, args.sync_interval), daemon=True).start()
    handler = functools.partial(SimpleHTTPRequestHandler, directory=str(root))
    server = ThreadingHTTPServer(('127.0.0.1', args.port), handler)
    print(f'http://127.0.0.1:{args.port} · Google Sheet 同步間隔 {args.sync_interval} 秒', flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        stop.set()
        server.server_close()


if __name__ == '__main__':
    main()
