"""Unit tests for @interruptible decorator."""

from typing import Any
from unittest.mock import MagicMock, patch

import pytest

from app.execution.decorators.interruptible import interruptible
from app.execution.interrupt_controller import InterruptException


class TestInterruptibleDecorator:
    """Test suite for @interruptible decorator."""

    def test_decorator_requires_run_method(self) -> None:
        """Test decorator raises error if class lacks run method."""
        mock_controller = MagicMock()

        with pytest.raises(
            AttributeError,
            match="must have a 'run' method to be interruptible",
        ):

            @interruptible(mock_controller)
            class ComponentWithoutRun:
                pass

    def test_decorator_wraps_run_method(self) -> None:
        """Test decorator successfully wraps a run method."""
        mock_controller = MagicMock()
        mock_controller.should_stop.return_value = False

        @interruptible(mock_controller)
        class TestComponent:
            def run(self, data: str, execution_id: str) -> dict[str, str]:
                return {"result": f"Processed: {data}"}

        component = TestComponent()
        result = component.run(data="test", execution_id="exec-123")

        assert result == {"result": "Processed: test"}
        mock_controller.should_stop.assert_called_once_with("exec-123")

    def test_interrupt_raised_when_signal_detected(self) -> None:
        """Test InterruptException raised when interrupt signal detected."""
        mock_controller = MagicMock()
        mock_controller.should_stop.return_value = True

        @interruptible(mock_controller)
        class TestComponent:
            def run(self, data: str, execution_id: str) -> dict[str, str]:
                return {"result": "Should not execute"}

        component = TestComponent()

        with pytest.raises(
            InterruptException,
            match="Execution exec-456 interrupted in TestComponent",
        ):
            component.run(data="test", execution_id="exec-456")

        mock_controller.should_stop.assert_called_once_with("exec-456")

    def test_no_interrupt_when_signal_absent(self) -> None:
        """Test normal execution when no interrupt signal."""
        mock_controller = MagicMock()
        mock_controller.should_stop.return_value = False

        @interruptible(mock_controller)
        class TestComponent:
            def run(self, value: int, execution_id: str) -> dict[str, int]:
                return {"doubled": value * 2}

        component = TestComponent()
        result = component.run(value=5, execution_id="exec-789")

        assert result == {"doubled": 10}
        mock_controller.should_stop.assert_called_once_with("exec-789")

    def test_no_check_when_execution_id_missing(self) -> None:
        """Test component runs without check when execution_id missing."""
        mock_controller = MagicMock()

        @interruptible(mock_controller)
        class TestComponent:
            def run(self, data: str) -> dict[str, str]:
                return {"result": data}

        component = TestComponent()

        with patch("app.execution.decorators.interruptible.logger") as mock_logger:
            result = component.run(data="test")

            assert result == {"result": "test"}
            mock_controller.should_stop.assert_not_called()
            mock_logger.warning.assert_called_once()
            assert "No execution_id provided" in str(
                mock_logger.warning.call_args,
            )

    def test_preserves_method_signature(self) -> None:
        """Test decorator preserves original method name and docstring."""
        mock_controller = MagicMock()
        mock_controller.should_stop.return_value = False

        @interruptible(mock_controller)
        class TestComponent:
            def run(self, data: str, execution_id: str) -> dict[str, str]:
                """Process the data."""
                return {"result": data}

        assert TestComponent.run.__name__ == "run"
        assert TestComponent.run.__doc__ == "Process the data."

    def test_works_with_multiple_components(self) -> None:
        """Test decorator works independently on multiple components."""
        mock_controller = MagicMock()
        mock_controller.should_stop.return_value = False

        @interruptible(mock_controller)
        class ComponentA:
            def run(self, x: int, execution_id: str) -> dict[str, int]:
                return {"result": x + 1}

        @interruptible(mock_controller)
        class ComponentB:
            def run(self, x: int, execution_id: str) -> dict[str, int]:
                return {"result": x * 2}

        comp_a = ComponentA()
        comp_b = ComponentB()

        result_a = comp_a.run(x=5, execution_id="exec-a")
        result_b = comp_b.run(x=5, execution_id="exec-b")

        assert result_a == {"result": 6}
        assert result_b == {"result": 10}
        assert mock_controller.should_stop.call_count == 2

    def test_handles_component_exceptions(self) -> None:
        """Test decorator doesn't interfere with component exceptions."""
        mock_controller = MagicMock()
        mock_controller.should_stop.return_value = False

        @interruptible(mock_controller)
        class TestComponent:
            def run(self, fail: bool, execution_id: str) -> dict[str, str]:
                if fail:
                    raise ValueError("Component error")
                return {"result": "success"}

        component = TestComponent()

        # Normal execution works
        result = component.run(fail=False, execution_id="exec-ok")
        assert result == {"result": "success"}

        # Component exceptions propagate normally
        with pytest.raises(ValueError, match="Component error"):
            component.run(fail=True, execution_id="exec-fail")

    def test_supports_kwargs_only_execution_id(self) -> None:
        """Test decorator works when execution_id passed as kwarg only."""
        mock_controller = MagicMock()
        mock_controller.should_stop.return_value = False

        @interruptible(mock_controller)
        class TestComponent:
            def run(self, **kwargs: Any) -> dict[str, Any]:
                return {"execution_id": kwargs.get("execution_id")}

        component = TestComponent()
        result = component.run(execution_id="exec-kwargs", other="data")

        assert result == {"execution_id": "exec-kwargs"}
        mock_controller.should_stop.assert_called_once_with("exec-kwargs")

    def test_interrupt_check_before_execution(self) -> None:
        """Test interrupt is checked before component logic runs."""
        mock_controller = MagicMock()
        mock_controller.should_stop.return_value = True
        execution_tracker = []

        @interruptible(mock_controller)
        class TestComponent:
            def run(self, execution_id: str) -> dict[str, str]:
                execution_tracker.append("executed")
                return {"result": "done"}

        component = TestComponent()

        with pytest.raises(InterruptException):
            component.run(execution_id="exec-early")

        # Component logic should not have run
        assert len(execution_tracker) == 0
        mock_controller.should_stop.assert_called_once_with("exec-early")
