"""Shared native memory release utility.

Python's ``gc.collect()`` frees unreachable objects, but the C-level memory
allocator (glibc on Linux) holds on to the underlying pages so it can reuse
them later.  ``malloc_trim(0)`` asks glibc to return **all** unused heap
pages to the operating system, which is what ``kubectl top pod`` measures.
Without this call, RSS grows monotonically even though Python itself has
freed the objects — this is the primary cause of observed OOM restarts.

This is most effective when ``PYTHONMALLOC=malloc`` is set in the environment,
which forces Python to route all allocations through glibc so that
``malloc_trim`` can reclaim them.  Without that env var, pymalloc arenas are
managed separately and are not released by ``malloc_trim``.
"""

import contextlib
import ctypes
import ctypes.util
import gc
import platform

_libc = None
if platform.system() == "Linux":
    _libc_name = ctypes.util.find_library("c")
    if _libc_name:
        try:
            _libc = ctypes.CDLL(_libc_name, use_errno=True)
        except OSError:
            _libc = None


def release_native_memory() -> None:
    """Run a full GC cycle **and** return freed pages to the OS (Linux).

    On non-Linux systems this still calls ``gc.collect()``, which is
    sufficient for freeing reference-cycle garbage — the OS typically
    reclaims pages more aggressively on macOS/Windows anyway.

    Call this after any long-running pipeline completes to prevent RSS
    from ratcheting upward between workflow executions.
    """
    gc.collect()
    if _libc is not None:
        with contextlib.suppress(Exception):
            _libc.malloc_trim(0)
