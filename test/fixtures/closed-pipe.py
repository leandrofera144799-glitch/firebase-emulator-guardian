"""Run an executable with selected POSIX output pipes lacking a reader."""

import json
import os
import subprocess
import sys
from contextlib import ExitStack


def output_pipe(stack, closed):
    if not closed:
        return subprocess.PIPE
    reader, writer = os.pipe()
    os.close(reader)
    stack.callback(os.close, writer)
    return writer


def main():
    mode, *command = sys.argv[1:]
    with ExitStack() as stack:
        result = subprocess.run(
            command,
            stdout=output_pipe(stack, mode in {"stdout", "both"}),
            stderr=output_pipe(stack, mode in {"stderr", "both"}),
            timeout=5,
            check=False,
        )
    print(json.dumps({
        "code": result.returncode,
        "stdout": (result.stdout or b"").decode("utf-8"),
        "stderr": (result.stderr or b"").decode("utf-8"),
    }))


if __name__ == "__main__":
    main()
