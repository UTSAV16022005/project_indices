"""Package an already-built MarketAtlas for Namecheap's Setup Node.js App."""
import json
from pathlib import Path
import shutil
import subprocess
from tempfile import TemporaryDirectory
from zipfile import ZipFile, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "output" / "marketatlas-cpanel.zip"
START = """// cPanel's Passenger loader expects a CommonJS startup file.
process.chdir(__dirname);
process.env.NODE_ENV = 'production';
process.env.MOCK_MODE = 'false';
import('./server/dist/server/src/index.js').catch(error => {
  console.error(error);
  process.exit(1);
});
"""


def read(path):
    return json.loads((ROOT / path).read_text(encoding="utf-8"))


def manifest():
    packages = read("package-lock.json")["packages"]
    deps = {}
    for name in read("server/package.json")["dependencies"]:
        path = "node_modules/" + name
        deps[name] = (packages.get("server/" + path) or packages[path])["version"]
    # The existing storage adapter falls back to Node's built-in SQLite.
    return {
        "name": "marketatlas", "private": True, "version": read("package.json")["version"],
        "type": "commonjs", "scripts": {"start": "node app.js"},
        "engines": read("package.json")["engines"], "dependencies": deps,
    }


def package():
    dist = ROOT / "client/dist"
    if "https://marketatlas.site/" not in (dist / "sitemap.xml").read_text(encoding="utf-8"):
        raise RuntimeError("Build the client with PUBLIC_ORIGIN=https://marketatlas.site first")
    OUT.parent.mkdir(exist_ok=True)
    with TemporaryDirectory() as temp:
        staging = Path(temp)
        (staging / "package.json").write_text(json.dumps(manifest(), indent=2), encoding="utf-8")
        subprocess.run([shutil.which("npm"), "install", "--package-lock-only", "--ignore-scripts",
                        "--no-audit", "--no-fund", "--prefer-offline"], cwd=staging, check=True)
        with ZipFile(staging / OUT.name, "w", ZIP_DEFLATED) as archive:
            archive.writestr("app.js", START)
            archive.writestr("server/package.json", '{"type":"module","private":true}')
            for name in ["package.json", "package-lock.json"]:
                archive.write(staging / name, name)
            for name in ["server/data/bootstrap.json", "LICENSE"]:
                archive.write(ROOT / name, name)
            # Ignore old build outputs and test files. Never package a runtime database or .env.
            for folder in ["server/src", "shared"]:
                for src in sorted((ROOT / folder).rglob("*")):
                    if src.suffix not in [".ts", ".json"] or src.name.endswith((".test.ts", ".d.ts")) or src.name == "check-symbols.ts":
                        continue
                    path = Path("server/dist") / src.relative_to(ROOT)
                    if src.suffix == ".ts":
                        path = path.with_suffix(".js")
                    archive.write(ROOT / path, path.as_posix())
            for file in sorted(dist.rglob("*")):
                if not file.is_file():
                    continue
                if file.is_symlink() or file.name.startswith(".") or file.suffix in [".sqlite", ".pem", ".map"]:
                    raise RuntimeError("Unexpected public file " + str(file))
                data = file.read_bytes()
                if file.suffix == ".html":
                    data = data.replace(b'<html lang="en">', b'<html lang="en" data-transport="poll">', 1)
                archive.writestr(file.relative_to(ROOT).as_posix(), data)
        with ZipFile(staging / OUT.name) as archive:
            assert archive.testzip() is None
            assert b'data-transport="poll"' in archive.read("client/dist/index.html")
            assert "server/dist/server/src/index.js" in archive.namelist()
        shutil.copyfile(staging / OUT.name, OUT)
    print(OUT)


if __name__ == "__main__":
    package()
