"""Tests for app.utils.memory.release_native_memory."""

from unittest.mock import MagicMock, patch

from app.utils.memory import release_native_memory


class TestReleaseNativeMemory:
    """Tests for release_native_memory()."""

    def test_always_calls_gc_collect(self):
        """gc.collect() must run on every platform, not just Linux."""
        with patch("app.utils.memory.gc") as mock_gc:
            release_native_memory()
            mock_gc.collect.assert_called_once()

    def test_calls_malloc_trim_when_libc_available(self):
        """malloc_trim(0) is called when a libc handle is present."""
        mock_libc = MagicMock()
        with patch("app.utils.memory._libc", mock_libc):
            release_native_memory()
            mock_libc.malloc_trim.assert_called_once_with(0)

    def test_skips_malloc_trim_when_libc_unavailable(self):
        """No malloc_trim call and no error when _libc is None (non-Linux/load fail)."""
        with patch("app.utils.memory._libc", None):
            # Must not raise
            release_native_memory()

    def test_malloc_trim_exception_does_not_propagate(self):
        """If malloc_trim raises for any reason, release_native_memory() must not crash.

        This guards against unexpected libc behaviour in unusual environments.
        """
        mock_libc = MagicMock()
        mock_libc.malloc_trim.side_effect = OSError("libc error")
        with patch("app.utils.memory._libc", mock_libc):
            # Must not raise despite malloc_trim failing
            release_native_memory()

    def test_gc_collect_still_runs_even_if_malloc_trim_raises(self):
        """gc.collect() executes before malloc_trim, so it must run regardless."""
        mock_libc = MagicMock()
        mock_libc.malloc_trim.side_effect = OSError("libc error")
        with (
            patch("app.utils.memory._libc", mock_libc),
            patch("app.utils.memory.gc") as mock_gc,
        ):
            release_native_memory()
            mock_gc.collect.assert_called_once()

    def test_actual_gc_collects_reference_cycles(self):
        """Validates that gc.collect() actually reclaims cyclic garbage.

        Creates a reference cycle that only gc (not refcounting) can collect,
        then confirms release_native_memory() reclaims both objects by checking
        that their weak references are dead afterwards.
        """
        import weakref

        class _Cyclic:
            pass

        a = _Cyclic()
        b = _Cyclic()
        a.ref = b
        b.ref = a
        ref_a = weakref.ref(a)
        ref_b = weakref.ref(b)
        del a, b

        release_native_memory()

        # Both objects must have been collected — weak refs must be dead.
        assert ref_a() is None
        assert ref_b() is None
