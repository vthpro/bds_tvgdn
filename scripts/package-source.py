"""Package source, deployment output and the portable preview; exclude runtime data."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import sys

root = Path(__file__).resolve().parents[1]
output = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else root.parent / 'outputs' / 'WEB_BDS_V1_0.zip'
output.parent.mkdir(parents=True, exist_ok=True)
excluded = {'.git', 'node_modules', '.local', '.wrangler', '.sites-workflow', '__pycache__'}
with ZipFile(output, 'w', ZIP_DEFLATED, compresslevel=9) as archive:
    for source in sorted(root.rglob('*')):
        relative = source.relative_to(root)
        if not source.is_file() or any(part in excluded for part in relative.parts):
            continue
        if source.name in {'.env', '.dev.vars'} or source.suffix in {'.zip', '.gz', '.log'}:
            continue
        archive.write(source, Path('an-cu-bds') / relative)
with ZipFile(output) as archive:
    assert archive.testzip() is None
    assert 'an-cu-bds/PREVIEW.html' in archive.namelist()
    assert 'an-cu-bds/dist/server/index.js' in archive.namelist()
print(output)
print(f'{output.stat().st_size} bytes; archive verified')
