"""Run the LMS quality checks manually or as a Codex command hook."""

import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile


ROOT = Path(__file__).resolve().parent.parent
CODE_EXTENSIONS = {'.js', '.jsx', '.mjs', '.cjs', '.ts', '.tsx', '.css', '.scss',
                   '.html', '.py', '.sql', '.sh', '.ps1', '.json', '.yaml', '.yml', '.toml'}
GENERATED = {'.git', '.venv', 'venv', 'node_modules', 'dist', 'build', 'coverage',
             '__pycache__', '.cache', '.pytest_cache', 'codequality.html', 'codereview.html'}


def source_files():
    for directory, folders, filenames in os.walk(ROOT):
        folders[:] = [name for name in folders if name.lower() not in GENERATED
                      and not (Path(directory) / name).is_symlink()]
        for name in filenames:
            path = Path(directory) / name
            if (name.lower() not in GENERATED and path.suffix.lower() in CODE_EXTENSIONS
                    and not name.startswith('.env') and not path.is_symlink()):
                yield path


def snapshot():
    return {path.relative_to(ROOT).as_posix(): hashlib.sha256(path.read_bytes()).hexdigest()
            for path in source_files()}


def node_environment():
    candidates = [shutil.which('node')]
    if os.name == 'nt':
        candidates.append(str(Path.home() / '.cache/codex-runtimes/codex-primary-runtime'
                              / 'dependencies/node/bin/node.exe'))
    for node in candidates:
        if node and Path(node).is_file():
            version = subprocess.check_output([node, '--version'], text=True).strip()
            match = re.match(r'v(\d+)\.(\d+)', version)
            if match and tuple(map(int, match.groups())) >= (22, 12):
                env = {**os.environ, 'PATH': str(Path(node).parent) + os.pathsep + os.environ['PATH']}
                npm = shutil.which('npm.cmd' if os.name == 'nt' else 'npm', path=env['PATH'])
                if npm:
                    return node, npm, env
    raise RuntimeError('Install Node.js 22.12+ and npm, and add them to PATH.')


def run_checks(output=sys.stdout):
    node, npm, env = node_environment()
    problems = []

    def run(directory, command, label, advice):
        print(f'[{directory.relative_to(ROOT)}] {label}', file=output, flush=True)
        try:
            result = subprocess.run(command, cwd=directory, env=env, timeout=90, stdout=output)
            if result.returncode == 0:
                print(f'PASS  {label}', file=output, flush=True)
                return
            detail = f'exit {result.returncode}'
        except subprocess.TimeoutExpired:
            detail = 'timed out after 90 seconds'
        except OSError as error:
            detail = str(error)
        message = f'FAIL  {label} ({detail}). {advice}'
        print(message, file=sys.stderr, flush=True)
        problems.append(message)

    for path in sorted(source_files()):
        if path.suffix == '.py':
            try:
                compile(path.read_bytes(), str(path), 'exec')
            except SyntaxError as error:
                message = f'FAIL  Python syntax: {path.relative_to(ROOT)}:{error.lineno}: {error.msg}. Fix the syntax and rerun.'
                print(message, file=sys.stderr, flush=True)
                problems.append(message)
    if not problems:
        print('PASS  Python syntax (compile without writing bytecode)', file=output, flush=True)

    frontend, backend = ROOT / 'frontend', ROOT / 'backend'
    run(frontend, [npm, 'run', 'lint'], 'npm run lint', 'Fix the ESLint errors. Run npm ci in frontend/ if dependencies are missing.')
    run(ROOT, [node, 'hooks/backend-lint.mjs'], 'node hooks/backend-lint.mjs', 'Fix the listed backend or hook lint errors. The checker uses frontend dependencies.')
    for directory in (frontend, backend):
        scripts = json.loads((directory / 'package.json').read_text(encoding='utf-8'))['scripts']
        for script in ('format:check', 'typecheck'):
            if script in scripts:
                run(directory, [npm, 'run', script], f'npm run {script}', 'Address the diagnostics and rerun.')
            else:
                print(f'SKIP  {directory.name}: no {script} script configured.', file=output, flush=True)

    for script in ('test', 'test:signin', 'test:chat'):
        command = 'npm test' if script == 'test' else f'npm run {script}'
        args = ['test'] if script == 'test' else ['run', script]
        advice = 'Fix the failing test. For spawn errors, check whether this environment allows child processes.'
        if script != 'test':
            advice += ' Check backend/.env and the local PostgreSQL migrations if database setup fails.'
        run(backend, [npm, *args], command, advice)

    with tempfile.TemporaryDirectory(prefix='lms-quality-build-') as build:
        run(frontend, [npm, 'run', 'build', '--', '--outDir', build],
            'npm run build -- --outDir <temporary-directory>',
            'Fix the Vite build error. For spawn errors, check whether esbuild can start.')
    return problems


def save_state(file, state):
    with tempfile.NamedTemporaryFile(mode='w', encoding='utf-8', dir=file.parent, delete=False) as temp:
        json.dump(state, temp)
    Path(temp.name).replace(file)


def lifecycle(mode):
    event = json.load(sys.stdin)
    session, turn = event.get('session_id'), event.get('turn_id')
    if not session or not turn:
        print(json.dumps({'systemMessage': 'Quality hook received no session or turn ID. Run python hooks/quality.py manually.'}))
        return 0
    key = hashlib.sha256(f'{ROOT}\0{session}'.encode()).hexdigest()
    folder = Path(tempfile.gettempdir()) / 'fieldwork-quality-hooks'
    folder.mkdir(exist_ok=True)
    file = folder / f'{key}.json'
    state = json.loads(file.read_text(encoding='utf-8')) if file.exists() else {}
    if mode == 'begin':
        if state.get('turn') != turn:
            save_state(file, {'turn': turn, 'baseline': snapshot()})
        return 0

    if state.get('turn') != turn:
        print(json.dumps({'systemMessage': 'Quality hook has no start-of-turn snapshot. Run python hooks/quality.py if code changed.'}))
        return 0
    current = snapshot()
    baseline = state['baseline']
    changed = sorted(path for path in baseline.keys() | current.keys()
                     if baseline.get(path) != current.get(path))
    if not changed:
        return 0
    if state.get('checked') == current:
        if state.get('failures'):
            print(json.dumps({'systemMessage': 'Required quality checks still fail. ' + ' '.join(state['failures'])}))
        return 0

    print(f'Quality checks for {len(changed)} changed code file(s): {", ".join(changed)}', file=sys.stderr, flush=True)
    try:
        failures = run_checks(output=sys.stderr)
    except (OSError, ValueError, RuntimeError, subprocess.SubprocessError) as error:
        failures = [f'Quality checks could not start: {error}']
    save_state(file, {**state, 'checked': current, 'failures': failures})
    if failures and not event.get('stop_hook_active'):
        print('Required quality checks failed. Fix the failures and rerun python hooks/quality.py. '
              + ' '.join(failures), file=sys.stderr, flush=True)
        return 2
    if failures:
        print('Required quality checks failed. ' + ' '.join(failures), file=sys.stderr)
        return 1
    print(json.dumps({'systemMessage': 'Required quality checks passed.'}))
    return 0


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('mode', nargs='?', choices=('begin', 'stop'))
    args = parser.parse_args()
    try:
        return lifecycle(args.mode) if args.mode else bool(run_checks())
    except (KeyError, OSError, ValueError, RuntimeError, subprocess.SubprocessError) as error:
        print(f'FAIL  python hooks/quality.py: {error}', file=sys.stderr)
        return 1


if __name__ == '__main__':
    sys.exit(main())
